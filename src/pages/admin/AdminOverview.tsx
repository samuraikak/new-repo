import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  fetchAdminInvestments,
  fetchAdminStats,
  fetchAdminTransactions,
  dateTime,
  money,
  type AdminInvestment,
  type AdminStats,
  type AdminTransaction,
} from '../../lib/admin'

export default function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [txs, setTxs] = useState<AdminTransaction[]>([])
  const [investments, setInvestments] = useState<AdminInvestment[]>([])
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [s, t, i] = await Promise.all([fetchAdminStats(), fetchAdminTransactions(), fetchAdminInvestments()])
      if (cancelled) return
      if (!s) setError(true)
      setStats(s)
      setTxs(t)
      setInvestments(i)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  if (error) {
    return (
      <section className="page section">
        <div className="container" style={{ padding: '48px 0' }}>
          <p className="subscribe__status is-error" role="alert">
            Could not reach the admin API. Check that the Python backend is running.
          </p>
        </div>
      </section>
    )
  }

  const cards: { label: string; value: string; to?: string }[] = stats
    ? [
        { label: 'Members', value: String(stats.users), to: '/admin/members' },
        { label: 'Verified', value: String(stats.confirmed), to: '/admin/members' },
        { label: 'Total Balance', value: money(stats.total_balance), to: '/admin/members' },
        { label: 'Total Profit', value: money(stats.total_profit), to: '/admin/members' },
        { label: 'Open Investments', value: String(stats.open_investments), to: '/admin/investments' },
        { label: 'Pending Transactions', value: String(stats.pending_transactions), to: '/admin/transactions' },
        { label: 'Unread Chat', value: String(stats.unread_messages), to: '/admin/inbox' },
        { label: 'Subscribers', value: String(stats.subscribers), to: '/admin/subscribers' },
      ]
    : []

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">Admin Console</h1>
            <p className="section-sub">Platform overview and latest activity.</p>
          </div>
          <Link className="btn btn--green" to="/admin/inbox">
            Open Inbox
          </Link>
        </div>

        {stats === null && <p className="section-sub">Loading stats...</p>}

        <div className="overview__stats admin-stats">
          {cards.map((c) =>
            c.to ? (
              <Link key={c.label} to={c.to} className="overview__stat admin-stat">
                <span className="overview__stat-label">{c.label}</span>
                <span className="overview__stat-value">{c.value}</span>
              </Link>
            ) : (
              <div key={c.label} className="overview__stat admin-stat">
                <span className="overview__stat-label">{c.label}</span>
                <span className="overview__stat-value">{c.value}</span>
              </div>
            ),
          )}
        </div>

        <div className="overview__block">
          <div className="overview__section-head">
            <h2 className="display overview__section-title">Latest Transactions</h2>
            <Link className="btn btn--green" to="/admin/transactions">
              View all
            </Link>
          </div>
          {txs.length === 0 ? (
            <p className="section-sub">No transactions recorded yet.</p>
          ) : (
            <div className="txn__list">
              {txs.slice(0, 6).map((t) => (
                <div className="txn__row" key={t.id}>
                  <div className="txn__info">
                    <span className="txn__type">{t.type}</span>
                    <span className="txn__desc">{t.user_name || t.user_email}</span>
                    <span className="txn__desc">{t.description}</span>
                  </div>
                  <span className="txn__date">{dateTime(t.created_at)}</span>
                  <span
                    className={`txn__amount ${t.type === 'Withdrawal' ? 'txn__amount--negative' : 'txn__amount--positive'}`}
                  >
                    {t.type === 'Withdrawal' ? '-' : '+'}${t.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                  <span className={`txn__status txn__status--${t.status.toLowerCase()}`}>{t.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="overview__block">
          <div className="overview__section-head">
            <h2 className="display overview__section-title">Latest Investments</h2>
            <Link className="btn btn--green" to="/admin/investments">
              View all
            </Link>
          </div>
          {investments.length === 0 ? (
            <p className="section-sub">No investments yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Plan</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {investments.slice(0, 8).map((inv) => (
                    <tr key={inv.id}>
                      <td>
                        <strong>{inv.user_name || '—'}</strong>
                        <span className="admin-table__sub">{inv.user_email}</span>
                      </td>
                      <td>{inv.plan_name}</td>
                      <td>{money(inv.amount)}</td>
                      <td>
                        <span className={`txn__status txn__status--${inv.status.toLowerCase()}`}>{inv.status}</span>
                      </td>
                      <td>{dateTime(inv.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}