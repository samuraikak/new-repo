import { useEffect, useState, type FormEvent } from 'react'
import { dateTime, fetchAdminInvestments, money, updateAdminInvestment, type AdminInvestment } from '../../lib/admin'

interface AmountDraft {
  id: number
  userName: string
  amount: string
}

export default function AdminInvestments() {
  const [investments, setInvestments] = useState<AdminInvestment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [edit, setEdit] = useState<AmountDraft | null>(null)
  const [saving, setSaving] = useState(false)

  async function load() {
    try {
      const data = await fetchAdminInvestments()
      setInvestments(data)
      setError(false)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function run() {
      try {
        const data = await fetchAdminInvestments()
        if (cancelled) return
        setInvestments(data)
        setError(false)
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [])

  async function setStatus(inv: AdminInvestment, status: string) {
    setBusyId(inv.id)
    setNotice(null)
    try {
      await updateAdminInvestment(inv.id, { status })
      setNotice(`Set ${inv.user_name || inv.user_email}'s ${inv.plan_name} investment to ${status}.`)
      await load()
    } catch {
      setNotice(null)
      setError(true)
    } finally {
      setBusyId(null)
    }
  }

  function openEdit(inv: AdminInvestment) {
    setEdit({ id: inv.id, userName: inv.user_name || inv.user_email, amount: String(inv.amount) })
  }

  async function submitEdit(e: FormEvent) {
    e.preventDefault()
    if (!edit) return
    const amount = Number(edit.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice('Enter a valid amount.')
      return
    }
    setSaving(true)
    try {
      await updateAdminInvestment(edit.id, { amount })
      setNotice(`Updated investment amount to ${money(amount)}.`)
      setEdit(null)
      await load()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Update failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">Investments</h1>
            <p className="section-sub">All investment positions across the platform.</p>
          </div>
        </div>

        {notice && (
          <p className="subscribe__status" role="status">
            {notice}
          </p>
        )}
        {error && !notice && (
          <p className="subscribe__status is-error" role="alert">
            Could not load investments. Check the API connection.
          </p>
        )}

        {loading && <p className="section-sub">Loading investments...</p>}

        {!loading && investments.length === 0 && <p className="section-sub">No investments found.</p>}

        {investments.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Target ROI</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {investments.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.user_name || '—'}</strong>
                      <span className="admin-table__sub">{inv.user_email}</span>
                    </td>
                    <td>{inv.plan_name}</td>
                    <td>{money(inv.amount)}</td>
                    <td>
                      +{inv.roi ?? 0}% · {(() => { const m = inv.duration_minutes ?? 0; return m >= 1440 ? `${Math.round(m / 1440)}d` : m >= 60 ? `${Math.round(m / 60)}h` : `${m}m` })()}
                    </td>
                    <td>
                      <select
                        className={`admin-select admin-select--status txn__status--${inv.status}`}
                        value={inv.status}
                        disabled={busyId === inv.id}
                        aria-label={`Status for ${inv.plan_name} investment`}
                        onChange={(e) => void setStatus(inv, e.target.value)}
                      >
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td>{dateTime(inv.created_at)}</td>
                    <td>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => openEdit(inv)}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {edit && (
        <div className="admin-modal" role="dialog" aria-modal="true" aria-label="Edit investment">
          <div className="admin-modal__dialog">
            <div className="admin-modal__head">
              <h2 className="display">Edit amount — {edit.userName}</h2>
              <button type="button" className="admin-modal__close" aria-label="Close" onClick={() => setEdit(null)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <form className="admin-modal__form" onSubmit={submitEdit}>
              <label>
                Amount (USD)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={edit.amount}
                  onChange={(e) => setEdit({ ...edit, amount: e.target.value })}
                  required
                />
              </label>
              <p className="subscribe__status">Amount changes only apply to completed or cancelled investments.</p>
              <div className="admin-modal__actions">
                <button type="button" className="btn btn--ghost" onClick={() => setEdit(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--green" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Amount'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}