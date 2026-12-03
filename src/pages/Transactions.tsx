import { Navigate } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { getSession } from '../lib/auth'
import { useAccount, type Transaction } from '../lib/account'

function formatAmount(t: Transaction) {
  const sign = t.type === 'Withdrawal' || t.type === 'Investment' ? '-' : '+'
  return `${sign}$${t.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
}

export default function Transactions() {
  const user = getSession()
  const account = useAccount(user?.email)

  if (!user) return <Navigate to="/login" replace />

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">Transactions</h1>
            <p className="section-sub">A complete history of your account activity.</p>
          </div>
          <Link className="btn btn--green" to="/add-funds">Add Funds</Link>
        </div>

        <div className="txn__list">
          {account.transactions.map((t) => (
            <div className="txn__row" key={t.id}>
              <div className="txn__info">
                <span className="txn__type">{t.type}</span>
                <span className="txn__desc">{t.description}</span>
              </div>
              <span className="txn__date">
                {new Date(t.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className={`txn__amount ${t.type === 'Withdrawal' || t.type === 'Investment' ? 'txn__amount--negative' : 'txn__amount--positive'}`}>
                {formatAmount(t)}
              </span>
              <span className={`txn__status txn__status--${t.status.toLowerCase()}`}>{t.status}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}