import { useEffect, useState, type FormEvent } from 'react'
import {
  addAdminTransaction,
  dateTime,
  fetchAdminUsers,
  freezeAdminUser,
  holdAdminUser,
  isAdminEmail,
  logoutAdminUser,
  money,
  resetAdminUserPin,
  unfreezeAdminUser,
  unholdAdminUser,
  updateAdminUser,
  type AdminTransaction,
  type AdminUser,
} from '../../lib/admin'

const PLANS = ['Test Plan', 'Starter', 'Growth', 'Professional', 'Elite', 'Platinum']

interface TxDraft {
  userId: number
  userName: string
  type: 'Deposit' | 'Withdrawal' | 'Profit'
  amount: string
  status: string
  description: string
  coin: string
  network: string
  narration: string
}

interface ManageDraft {
  user: AdminUser
  balance: string
  profit: string
  minutes: string
}

function holdLabel(user: AdminUser): string {
  if (!user.hold_until || !user.is_on_hold) return ''
  return new Date(user.hold_until).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function AdminMembers() {
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [txDraft, setTxDraft] = useState<TxDraft | null>(null)
  const [txSaving, setTxSaving] = useState(false)
  const [manage, setManage] = useState<ManageDraft | null>(null)
  const [manageSaving, setManageSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function loadUsers(q?: string) {
    try {
      setUsers(await fetchAdminUsers(q))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load members.')
      setUsers(null)
    }
  }

  useEffect(() => {
    void loadUsers(search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  async function patch(user: AdminUser, next: Partial<Pick<AdminUser, 'plan' | 'is_confirmed' | 'is_admin'>>) {
    setBusyId(user.id)
    try {
      await updateAdminUser(user.id, next)
      await loadUsers(search)
      setNotice(`Saved changes for ${user.email}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.')
    } finally {
      setBusyId(null)
    }
  }

  function openTx(user: AdminUser) {
    setTxDraft({
      userId: user.id,
      userName: user.full_name || user.email,
      type: 'Deposit',
      amount: '',
      status: 'Completed',
      description: '',
      coin: '',
      network: '',
      narration: '',
    })
  }

  function openManage(user: AdminUser) {
    setManage({
      user,
      balance: String(user.balance ?? 0),
      profit: String(user.profit ?? 0),
      minutes: '15',
    })
  }

  async function saveManage(e: FormEvent) {
    e.preventDefault()
    if (!manage) return
    const balance = Number(manage.balance)
    const profit = Number(manage.profit)
    if (!Number.isFinite(balance) || !Number.isFinite(profit)) {
      setError('Balance and profit must be valid numbers.')
      return
    }
    setManageSaving(true)
    try {
      const updated = await updateAdminUser(manage.user.id, {
        balance,
        profit,
      })
      setNotice(`Updated balance/profit for ${updated.email}.`)
      setManage({ ...manage, user: updated, balance: String(updated.balance ?? 0), profit: String(updated.profit ?? 0) })
      await loadUsers(search)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.')
    } finally {
      setManageSaving(false)
    }
  }

  async function applyHold() {
    if (!manage) return
    const minutes = Number(manage.minutes)
    if (!Number.isFinite(minutes) || minutes <= 0) {
      setError('Enter a positive number of minutes.')
      return
    }
    setManageSaving(true)
    try {
      const updated = await holdAdminUser(manage.user.id, Math.round(minutes))
      setNotice(`Held ${updated.email} until ${new Date(updated.hold_until!).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`)
      setManage({ ...manage, user: updated })
      await loadUsers(search)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hold failed.')
    } finally {
      setManageSaving(false)
    }
  }

  async function liftHold() {
    if (!manage) return
    setManageSaving(true)
    try {
      const updated = await unholdAdminUser(manage.user.id)
      setNotice(`Hold lifted for ${updated.email}.`)
      setManage({ ...manage, user: updated })
      await loadUsers(search)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not lift hold.')
    } finally {
      setManageSaving(false)
    }
  }

  async function forceLogout() {
    if (!manage) return
    setManageSaving(true)
    try {
      const res = await logoutAdminUser(manage.user.id)
      setNotice(res.message)
      await loadUsers(search)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log the user out.')
    } finally {
      setManageSaving(false)
    }
  }

  async function toggleFreeze() {
    if (!manage) return
    const frozen = Boolean(manage.user.is_frozen)
    const reason = frozen ? '' : window.prompt('Reason for freezing this account (optional):', 'Failed withdrawal PIN attempts') || undefined
    setManageSaving(true)
    try {
      const res = frozen ? await unfreezeAdminUser(manage.user.id) : await freezeAdminUser(manage.user.id, reason)
      setNotice(res.message ?? (frozen ? 'Account unfrozen.' : 'Account frozen.'))
      await loadUsers(search)
      setManage((prev) => prev ? { ...prev, user: { ...prev.user, is_frozen: !frozen, frozen_reason: frozen ? null : (reason ?? 'Frozen by administrator') } } : prev)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update freeze state.')
    } finally {
      setManageSaving(false)
    }
  }

  async function resetPin() {
    if (!manage) return
    if (!window.confirm(`Reset withdrawal PIN for ${manage.user.email}?`)) return
    setManageSaving(true)
    try {
      const res = await resetAdminUserPin(manage.user.id)
      setNotice(res.message ?? 'Withdrawal PIN reset.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset PIN.')
    } finally {
      setManageSaving(false)
    }
  }

  async function submitTx(e: FormEvent) {
    e.preventDefault()
    if (!txDraft) return
    const amount = Number(txDraft.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a positive amount.')
      return
    }
    setTxSaving(true)
    try {
      const tx: AdminTransaction = await addAdminTransaction(txDraft.userId, {
        type: txDraft.type,
        amount,
        status: txDraft.status,
        description: txDraft.description.trim(),
        coin: txDraft.coin.trim() || null,
        network: txDraft.network.trim() || null,
        narration: txDraft.narration.trim() || null,
      })
      setNotice(`Added ${tx.type.toLowerCase()} ${money(tx.amount)} for ${tx.user_email}.`)
      setTxDraft(null)
      await loadUsers(search)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaction failed.')
    } finally {
      setTxSaving(false)
    }
  }

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">Members</h1>
            <p className="section-sub">Manage plans, funds, verification, holds and sessions for every account.</p>
          </div>
          <form
            className="admin-search"
            onSubmit={(e) => {
              e.preventDefault()
              setSearch(query.trim())
            }}
          >
            <input
              type="search"
              placeholder="Search by email or name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search members"
            />
            <button type="submit" className="btn btn--green">
              Search
            </button>
          </form>
        </div>

        {notice && (
          <p className="subscribe__status" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="subscribe__status is-error" role="alert">
            {error}
          </p>
        )}

        {users === null ? (
          <p className="section-sub">Loading members...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--members">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Plan</th>
                  <th>Balance</th>
                  <th>Profit</th>
                  <th>Verified</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.is_on_hold ? 'admin-row--held' : ''}>
                    <td>
                      <strong>{u.full_name || u.email.split('@')[0]}</strong>
                      <span className="admin-table__sub">{u.email}</span>
                      {(u.is_admin || isAdminEmail(u.email)) && <span className="admin-table__flag">Owner</span>}
                    </td>
                    <td>
                      <select
                        className="admin-select"
                        value={u.plan ?? ''}
                        disabled={busyId === u.id}
                        aria-label={`Plan for ${u.email}`}
                        onChange={(e) => void patch(u, { plan: e.target.value })}
                      >
                        <option value="">None</option>
                        {PLANS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{money(u.balance ?? 0)}</td>
                    <td>{money(u.profit ?? 0)}</td>
                    <td>
                      <button
                        type="button"
                        className={`admin-toggle${u.is_confirmed ? ' is-on' : ''}`}
                        disabled={busyId === u.id}
                        aria-pressed={u.is_confirmed}
                        onClick={() => void patch(u, { is_confirmed: !u.is_confirmed })}
                      >
                        {u.is_confirmed ? 'Verified' : 'Pending'}
                      </button>
                    </td>
                    <td>
                      {u.is_on_hold ? (
                        <span className="txn__status txn__status--failed" title={`Held until ${holdLabel(u)}`}>
                          On hold
                        </span>
                      ) : (
                        <span className="txn__status txn__status--completed">Active</span>
                      )}
                    </td>
                    <td>{u.created_at ? dateTime(u.created_at) : '—'}</td>
                    <td>
                      <div className="admin-actions">
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => openTx(u)}>
                          Transact
                        </button>
                        <button type="button" className="btn btn--green btn--sm" onClick={() => openManage(u)}>
                          Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && <p className="section-sub">No members match.</p>}
          </div>
        )}
      </div>

      {txDraft && (
        <div className="admin-modal" role="dialog" aria-modal="true" aria-label="Add transaction">
          <div className="admin-modal__dialog">
            <div className="admin-modal__head">
              <h2 className="display">Transaction for {txDraft.userName}</h2>
              <button
                type="button"
                className="admin-modal__close"
                aria-label="Close"
                onClick={() => setTxDraft(null)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <form className="admin-modal__form" onSubmit={submitTx}>
              <div className="admin-grid">
                <label>
                  Type
                  <select
                    className="admin-select"
                    value={txDraft.type}
                    onChange={(e) => setTxDraft({ ...txDraft, type: e.target.value as TxDraft['type'] })}
                  >
                    <option value="Deposit">Deposit</option>
                    <option value="Withdrawal">Withdrawal</option>
                    <option value="Profit">Profit</option>
                  </select>
                </label>
                <label>
                  Amount (USD)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="0.00"
                    value={txDraft.amount}
                    onChange={(e) => setTxDraft({ ...txDraft, amount: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Status
                  <select
                    className="admin-select"
                    value={txDraft.status}
                    onChange={(e) => setTxDraft({ ...txDraft, status: e.target.value })}
                  >
                    <option value="Completed">Completed</option>
                    <option value="Pending">Pending</option>
                    <option value="Failed">Failed</option>
                  </select>
                </label>
                <label>
                  Description
                  <input
                    type="text"
                    placeholder="e.g. Manual credit"
                    value={txDraft.description}
                    onChange={(e) => setTxDraft({ ...txDraft, description: e.target.value })}
                  />
                </label>
                <label>
                  Coin
                  <input
                    type="text"
                    placeholder="e.g. USDT"
                    value={txDraft.coin}
                    onChange={(e) => setTxDraft({ ...txDraft, coin: e.target.value })}
                  />
                </label>
                <label>
                  Network
                  <input
                    type="text"
                    placeholder="e.g. TRC20"
                    value={txDraft.network}
                    onChange={(e) => setTxDraft({ ...txDraft, network: e.target.value })}
                  />
                </label>
              </div>
              <label>
                Narration
                <textarea
                  rows={2}
                  placeholder="Optional note for the member"
                  value={txDraft.narration}
                  onChange={(e) => setTxDraft({ ...txDraft, narration: e.target.value })}
                />
              </label>
              <p className="subscribe__status">
                Completed deposits/additions update the member&rsquo;s balance; completed withdrawals deduct from it;
                profit entries update total profit.
              </p>
              <div className="admin-modal__actions">
                <button type="button" className="btn btn--ghost" onClick={() => setTxDraft(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--green" disabled={txSaving}>
                  {txSaving ? 'Adding...' : 'Add Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {manage && (
        <div className="admin-modal" role="dialog" aria-modal="true" aria-label="Manage account">
          <div className="admin-modal__dialog">
            <div className="admin-modal__head">
              <h2 className="display">Manage {manage.user.full_name || manage.user.email}</h2>
              <button
                type="button"
                className="admin-modal__close"
                aria-label="Close"
                onClick={() => setManage(null)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <p className="subscribe__status">{manage.user.email}</p>

            <form className="admin-modal__form" onSubmit={saveManage}>
              <div className="admin-grid">
                <label>
                  Balance (USD)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={manage.balance}
                    onChange={(e) => setManage({ ...manage, balance: e.target.value })}
                  />
                </label>
                <label>
                  Profit (USD)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={manage.profit}
                    onChange={(e) => setManage({ ...manage, profit: e.target.value })}
                  />
                </label>
              </div>
              <div className="admin-modal__actions">
                <button type="button" className="btn btn--ghost" onClick={() => setManage(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--green" disabled={manageSaving}>
                  {manageSaving ? 'Saving...' : 'Save Balance / Profit'}
                </button>
              </div>
            </form>

            <div className="manage__hold">
              <h3 className="manage__hold-title">
                {manage.user.is_on_hold ? `Account on hold — released ${holdLabel(manage.user) || 'soon'}` : 'Account Controls'}
              </h3>

              {manage.user.is_on_hold ? (
                <button type="button" className="btn btn--ghost" onClick={liftHold} disabled={manageSaving}>
                  Lift Hold
                </button>
              ) : (
                <div className="manage__hold-row">
                  <label>
                    Hold (minutes)
                    <input
                      type="number"
                      min="1"
                      max="10080"
                      value={manage.minutes}
                      onChange={(e) => setManage({ ...manage, minutes: e.target.value })}
                    />
                  </label>
                  <button type="button" className="btn btn--ghost" onClick={applyHold} disabled={manageSaving}>
                    Put on Hold
                  </button>
                </div>
              )}

              <div className="manage__logout">
                <button type="button" className="btn btn--ghost" onClick={toggleFreeze} disabled={manageSaving || isAdminEmail(manage.user.email)}>
                  {manage.user.is_frozen ? 'Unfreeze Account' : 'Freeze Account'}
                </button>
                <p className="subscribe__status">
                  {manage.user.is_frozen
                    ? `Frozen${manage.user.frozen_reason ? `: ${manage.user.frozen_reason}` : ''}. Unfreezing restores account access.`
                    : 'Freezing blocks trading/withdrawals and shows the frozen prompt to the user.'}
                </p>
              </div>

              <div className="manage__logout">
                <button type="button" className="btn btn--ghost" onClick={resetPin} disabled={manageSaving || isAdminEmail(manage.user.email)}>
                  Reset Withdrawal PIN
                </button>
                <p className="subscribe__status">
                  Clears the user&apos;s withdrawal PIN and attempt counter so they can set a new one.
                </p>
              </div>

              <div className="manage__logout">
                <button type="button" className="btn btn--ghost" onClick={forceLogout} disabled={manageSaving}>
                  Force Logout
                </button>
                <p className="subscribe__status">
                  Ends every active session for this member — they must sign in again.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}