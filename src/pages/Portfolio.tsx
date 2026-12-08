import { Link, Navigate } from 'react-router-dom'
import { getSession } from '../lib/auth'
import { useAccount } from '../lib/account'
import { useLiveTrades, type LiveTrade } from '../lib/investments'
import { formatFromUsd, useCurrency } from '../lib/currency'

function timeLeft(t: LiveTrade): string {
  const ms = Math.max(0, t.ends_at - Date.now())
  if (t.status !== 'active' || ms <= 0) return 'Completed'
  const mins = Math.floor(ms / 60000)
  const secs = Math.floor((ms % 60000) / 1000)
  if (mins >= 60) {
    const h = Math.floor(mins / 60)
    return `${h}h ${mins % 60}m left`
  }
  return `${mins}m ${secs}s left`
}

export default function Portfolio() {
  const [currency] = useCurrency()
  const money = (n: number) => formatFromUsd(n, currency)
  const session = getSession()
  const account = useAccount(session?.email)
  const live = useLiveTrades()

  if (!session) return <Navigate to="/login" replace />

  const { trades, allocated, unrealizedProfit, totalInvestmentValue, activeCount } = live
  const totalValue = account.balance + totalInvestmentValue

  return (
    <section className="page section">
      <div className="container">
        <div className="portfolio__header">
          <div>
            <h1 className="display page__title">Portfolio</h1>
            <p className="section-sub">Your live trades, allocations and running profit.</p>
          </div>
          <span className="portfolio__total">
            <span className="overview__stat-label">Total Value</span>
            <span className="portfolio__total-value">{money(totalValue)}</span>
            <span className="portfolio__total-change">{activeCount} active trade{activeCount === 1 ? '' : 's'}</span>
          </span>
        </div>

        <div className="portfolio__stats">
          <div className="overview__stat">
            <span className="overview__stat-label">Active Trades</span>
            <span className="overview__stat-value">{activeCount}</span>
          </div>
          <div className="overview__stat">
            <span className="overview__stat-label">Allocated (Live)</span>
            <span className="overview__stat-value">{money(allocated)}</span>
          </div>
          <div className="overview__stat">
            <span className="overview__stat-label">Unrealized P/L</span>
            <span className={`overview__stat-value ${unrealizedProfit >= 0 ? 'overview__stat-value--green' : 'overview__stat-value--red'}`}>
              {unrealizedProfit >= 0 ? '+' : ''}{money(unrealizedProfit)}
            </span>
            {allocated > 0 && (
              <span className="portfolio__stat-pct">
                {((unrealizedProfit / allocated) * 100).toFixed(2)}% on live capital
              </span>
            )}
          </div>
        </div>

        <h2 className="display overview__section-title portfolio__section-title">Current Trades</h2>

        {trades.length === 0 ? (
          <div className="overview__card">
            <h3>No Live Trades Yet</h3>
            <p>Allocate funds into an Algo Trend plan and watch your profit run in real time.</p>
            <Link className="btn btn--green" to="/plans">Browse Plans</Link>
          </div>
        ) : (
          <div className="trade__cards">
            {trades.map((t) => {
              const pct = t.progress_pct
              return (
                <div className={`trade__card${t.status !== 'active' ? ` is-${t.status}` : ''}`} key={t.id}>
                  <div className="trade__head">
                    <div className="trade__title-group">
                      <span className="trade__title">{t.plan_name}</span>
                      <span className={`txn__status txn__status--${t.status}`}>{t.status}</span>
                    </div>
                    <span className="trade__target">+{t.roi}% · {t.duration_minutes >= 1440 ? `${Math.round(t.duration_minutes / 1440)}d` : t.duration_minutes >= 60 ? `${Math.round(t.duration_minutes / 60)}h` : `${t.duration_minutes}m`}</span>
                  </div>

                  <div className="trade__bar" aria-hidden="true">
                    <span className="trade__bar-fill" style={{ width: `${t.status === 'active' ? Math.max(1, pct) : 100}%` }} />
                  </div>
                  <div className="trade__bar-labels">
                    <span>{pct < 100 && t.status === 'active' ? `${pct.toFixed(1)}% complete` : pct === 100 && t.status === 'active' ? 'Finalizing…' : t.status}</span>
                    <span className="trade__time">{t.status === 'active' ? timeLeft(t) : ''}</span>
                  </div>

                  <div className="trade__stats">
                    <div className="trade__stat">
                      <span className="overview__stat-label">Allocated</span>
                      <span className="trade__value">{money(t.amount)}</span>
                    </div>
                    <div className="trade__stat">
                      <span className="overview__stat-label">Current Value</span>
                      <span className="trade__value">{money(t.current_value)}</span>
                    </div>
                    <div className="trade__stat">
                      <span className="overview__stat-label">Unrealized P/L</span>
                      <span className={`trade__value ${t.unrealized_profit >= 0 ? 'trade__value--pos' : 'trade__value--neg'}`}>
                        {t.unrealized_profit >= 0 ? '+' : ''}{money(t.unrealized_profit)}
                        {t.amount > 0 && t.status === 'active' && (
                          <span className="trade__sub"> +{((t.unrealized_profit / t.amount) * 100).toFixed(2)}%</span>
                        )}
                      </span>
                    </div>
                  </div>

                  {t.status === 'active' && (
                    <span className="trade__target-note">
                      On track to return <strong>{money((t.amount * (1 + t.roi / 100)) - t.amount)}</strong> in profit by{' '}
                      {new Date(t.ends_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div className="overview__grid" style={{ marginTop: '32px' }}>
          <div className="overview__card">
            <h3>Allocate More Capital</h3>
            <p>Your funds are put to work by the automated tool and returned with ROI on maturity.</p>
            <Link className="btn btn--green" to="/plans">View Plans</Link>
          </div>
          <div className="overview__card">
            <h3>Add to Available Balance</h3>
            <p>Top up so you never miss an opportunity when a plan slot opens.</p>
            <Link className="btn btn--green" to="/add-funds">Add Funds</Link>
          </div>
        </div>
      </div>
    </section>
  )
}