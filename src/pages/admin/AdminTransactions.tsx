import { useEffect, useState } from 'react'
import { dateTime, fetchAdminTransactions, money, updateAdminTransaction, type AdminTransaction } from '../../lib/admin'

type PendingAction = { tx: AdminTransaction; status: 'Completed' | 'Rejected' } | null

export default function AdminTransactions() {
  const [txs, setTxs] = useState<AdminTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [acting, setActing] = useState(false)
  const [confirm, setConfirm] = useState<PendingAction>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await fetchAdminTransactions()
        if (cancelled) return
        setTxs(data)
        setError(false)
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  async function confirmAction() {
    if (!confirm) return
    const { tx, status } = confirm
    setActing(true)
    setActionError(null)
    try {
      const updated = await updateAdminTransaction(tx.id, status)
      setTxs((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      setConfirm(null)
    } catch {
      setActionError('Could not update the transaction. Check the API connection and try again.')
    } finally {
      setActing(false)
    }
  }

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">Transactions</h1>
            <p className="section-sub">Every deposit, withdrawal and profit across all members.</p>
          </div>
          <p className="admin-lead">
            Add a transaction from the{' '}
            <a href="/admin/members" style={{ color: 'var(--brand-green)' }}>
              Members
            </a>{' '}
            page.
          </p>
        </div>

        {loading && <p className="section-sub">Loading transactions...</p>}

        {error && (
          <p className="subscribe__status is-error" role="alert">
            Could not load transactions. Check the API connection.
          </p>
        )}

        {!loading && txs.length === 0 && <p className="section-sub">No transactions recorded yet.</p>}

        {txs.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.user_name || '—'}</strong>
                      <span className="admin-table__sub">{t.user_email}</span>
                    </td>
                    <td>{t.type}</td>
                    <td>{t.description || '—'}</td>
                    <td>
                      <span className={`txn__amount ${t.type === 'Withdrawal' ? 'txn__amount--negative' : 'txn__amount--positive'}`}>
                        {t.type === 'Withdrawal' ? '-' : '+'}{money(t.amount)}
                      </span>
                    </td>
                    <td>
                      <span className={`txn__status txn__status--${t.status.toLowerCase()}`}>{t.status}</span>
                    </td>
                    <td>{dateTime(t.created_at)}</td>
                    <td>
                      {t.status === 'Pending' && t.type === 'Withdrawal' && (
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            className="btn btn--sm btn--green"
                            disabled={acting}
                            onClick={() => setConfirm({ tx: t, status: 'Completed' })}
                          >
                            Approve
                          </button>
                          <button
                            className="btn btn--sm btn--red"
                            disabled={acting}
                            onClick={() => setConfirm({ tx: t, status: 'Rejected' })}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {actionError && (
          <p className="subscribe__status is-error" role="alert" style={{ marginTop: '18px' }}>
            {actionError}
          </p>
        )}
      </div>

      {confirm && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={confirm.status === 'Completed' ? 'Approve withdrawal' : 'Reject withdrawal'}
          onClick={() => {
            if (!acting) setConfirm(null)
          }}
        >
          <div className="modal confirm-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal__close"
              aria-label="Close"
              disabled={acting}
              onClick={() => setConfirm(null)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <h3 className="modal__title">
              {confirm.status === 'Completed' ? 'Approve this withdrawal?' : 'Reject this withdrawal?'}
            </h3>
            <p className="modal__hint">
              {confirm.status === 'Completed'
                ? `Approving ${confirm.tx.user_name || 'this member'}'s withdrawal will mark it paid out and deduct the amount from their balance.`
                : `Rejecting ${confirm.tx.user_name || 'this member'}'s withdrawal will deny it and the amount stays in their balance.`}
            </p>
            <div className="modal__summary">
              <div className="modal__summary-row">
                <span>Member</span>
                <strong>{confirm.tx.user_name || '—'}</strong>
              </div>
              <div className="modal__summary-row">
                <span>Amount</span>
                <strong>{money(confirm.tx.amount)}</strong>
              </div>
              <div className="modal__summary-row">
                <span>Method</span>
                <strong>{confirm.tx.method ?? (confirm.tx.cash_recipient ? 'Cash Mailing' : 'Crypto')}</strong>
              </div>
              {confirm.tx.cash_recipient && (
                <div className="modal__summary-row">
                  <span>Recipient</span>
                  <strong>{confirm.tx.cash_recipient}</strong>
                </div>
              )}
              {confirm.tx.cash_phone && (
                <div className="modal__summary-row">
                  <span>Phone</span>
                  <strong>{confirm.tx.cash_phone}</strong>
                </div>
              )}
              {confirm.tx.cash_country && (
                <div className="modal__summary-row">
                  <span>Country</span>
                  <strong>{confirm.tx.cash_country}</strong>
                </div>
              )}
              {confirm.tx.cash_address && (
                <div className="modal__summary-row modal__summary-row--addr">
                  <span>Mailing address</span>
                  <strong className="modal__addr">{confirm.tx.cash_address}</strong>
                </div>
              )}
              {confirm.tx.cash_note && (
                <div className="modal__summary-row">
                  <span>Delivery note</span>
                  <strong>{confirm.tx.cash_note}</strong>
                </div>
              )}
              {confirm.tx.network && (
                <div className="modal__summary-row">
                  <span>Network</span>
                  <strong>{confirm.tx.network}</strong>
                </div>
              )}
              {confirm.tx.address && (
                <div className="modal__summary-row modal__summary-row--addr">
                  <span>Address</span>
                  <strong className="modal__addr">{confirm.tx.address}</strong>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn--ghost"
                disabled={acting}
                onClick={() => setConfirm(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${confirm.status === 'Completed' ? 'btn--green' : 'btn--red'}`}
                disabled={acting}
                onClick={confirmAction}
              >
                {acting ? 'Working...' : confirm.status === 'Completed' ? 'Approve Withdrawal' : 'Reject Withdrawal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}