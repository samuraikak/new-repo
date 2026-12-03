import { useEffect, useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { apiFetch, useApiStatus } from '../lib/api'
import { getSession, onAuthChange } from '../lib/auth'
import { useAccount } from '../lib/account'
import { useLiveTrades } from '../lib/investments'
import ProBadge from '../components/ProBadge'

interface UserProfile {
  id: string
  email: string
  full_name: string
  plan: string | null
  balance: number
  profit: number
  created_at: string
}

interface BackendMe {
  id: number
  email: string
  full_name?: string | null
  plan?: string | null
  balance?: number
  profit?: number
  created_at?: string
}

function sessionToProfile(session: { email: string; name: string; plan?: string | null }): UserProfile {
  return {
    id: String(session.email),
    email: session.email,
    full_name: session.name,
    plan: session.plan ?? null,
    balance: 0,
    profit: 0,
    created_at: new Date().toISOString(),
  }
}

function profileFromMe(me: BackendMe): UserProfile {
  return {
    id: String(me.id),
    email: me.email,
    full_name: me.full_name || me.email.split('@')[0] || 'Trader',
    plan: me.plan ?? null,
    balance: me.balance ?? 0,
    profit: me.profit ?? 0,
    created_at: me.created_at ?? new Date().toISOString(),
  }
}

function demoProfileFor(session: { email: string; name: string; plan?: string | null }): UserProfile {
  return {
    id: 'demo',
    email: session.email,
    full_name: session.name,
    plan: session.plan ?? 'Growth',
    balance: 25000,
    profit: 1842.5,
    created_at: new Date().toISOString(),
  }
}

export default function Overview() {
  const api = useApiStatus()
  const [session, setSession] = useState(() => getSession())
  useEffect(() => onAuthChange(() => setSession(getSession())), [])
  const hasSession = !!session
  const sessionId = session?.id
  const sessionDemo = session?.demo === true
  const account = useAccount(session?.email)
  const [user, setUser] = useState<UserProfile | null>(() => (session ? sessionToProfile(session) : null))

  useEffect(() => {
    if (!hasSession || sessionDemo) return
    let cancelled = false
    apiFetch<BackendMe>('/api/auth/me')
      .then((me) => {
        if (!cancelled) setUser(profileFromMe(me))
      })
      .catch(() => {
        // keep the session-derived profile
      })
    return () => {
      cancelled = true
    }
  }, [hasSession, sessionId, sessionDemo])

  if (!session) {
    return <Navigate to="/login" replace />
  }

  const demo = session.demo || api === 'offline'
  const displayUser = demo ? demoProfileFor(session) : user

  if (!displayUser) return null

  return (
    <DemoDashboard
      user={displayUser}
      account={account}
      note={
        demo
          ? 'You are viewing the demo dashboard — sample data shown until the API is connected.'
          : 'Here\u2019s your trading overview'
      }
    />
  )
}

function DemoDashboard({ user, account, note }: { user: UserProfile; account: ReturnType<typeof useAccount>; note: string }) {
  const live = useLiveTrades()
  const isLoss = live.unrealizedProfit < 0

  return (
    <section className="page section overview">
      <div className="container">
        <div className="overview__header">
          <div className="overview__header-title">
            <h1 className="display">Welcome, {user.full_name.split(' ')[0]}</h1>
            <ProBadge />
          </div>
          <p className="section-sub">{note}</p>
        </div>

        <div className="overview__stats">
          <div className="overview__stat">
            <span className="overview__stat-label">Account Balance</span>
            <span className="overview__stat-value">${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="overview__stat">
            <span className="overview__stat-label">Total Profit</span>
            <span className={`overview__stat-value ${account.profit >= 0 ? 'overview__stat-value--green' : 'overview__stat-value--red'}`}>
              {account.profit >= 0 ? '+' : ''}${account.profit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="overview__stat">
            <span className="overview__stat-label">Current Plan</span>
            <span className="overview__stat-value">{user.plan ?? 'No Plan'}</span>
          </div>
          <div className="overview__stat">
            <span className="overview__stat-label">Member Since</span>
            <span className="overview__stat-value">
              {new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
            </span>
          </div>
        </div>

        <div className="overview__grid live">
          <div className={`overview__card overview__card--pnl${isLoss ? ' is-loss' : ''}`}>
            <span className="overview__stat-label">Unrealized P&amp;L (Live Trades)</span>
            <span className={`live__pnl${isLoss ? ' live__pnl--neg' : ''}`}>
              {live.unrealizedProfit >= 0 ? '+' : ''}${live.unrealizedProfit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
            {live.allocated > 0 && (
              <span className={`live__pct${isLoss ? ' live__pnl--neg' : ''}`}>
                {((live.unrealizedProfit / live.allocated) * 100).toFixed(2)}% this cycle
              </span>
            )}
            <span className="overview__stat-label live__sub">Profit currently accruing on your open trades</span>
          </div>

          <div className="overview__card overview__card--alloc">
            <span className="overview__stat-label">Allocated Amount in Live Trades</span>
            <span className="live__alloc">${live.allocated.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            <span className="live__count">
              {live.activeCount} active trade{live.activeCount === 1 ? '' : 's'} · target value{' '}
              ${live.totalInvestmentValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <div className="overview__grid">
          <div className="overview__card overview__card--highlight">
            <h3>Choose Your Plan</h3>
            <p>Upgrade to unlock the full suite of trading tools, live coaching, and dedicated support.</p>
            <Link className="btn btn--green" to="/plans">View Plans</Link>
          </div>

          <div className="overview__card">
            <h3>Live Trading Room</h3>
            <p>Join our instructors in real time during market hours (Mon–Thu, 9:30 AM – 4:00 PM ET).</p>
            <Link className="btn btn--green" to="/events">View Schedule</Link>
          </div>

          <div className="overview__card">
            <h3>Strategy Modules</h3>
            <p>Access your course curriculum and learn the strategy at your own pace.</p>
            <Link className="btn btn--green" to="/course">Start Learning</Link>
          </div>
        </div>

        <div className="overview__block">
          <h2 className="display overview__section-title">Quick Actions</h2>
          <div className="quick">
            <Link className="quick__card" to="/add-funds">
              <span className="quick__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
              </span>
              <span className="quick__label">Add Funds</span>
            </Link>
            <Link className="quick__card" to="/withdraw">
              <span className="quick__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
              </span>
              <span className="quick__label">Withdraw</span>
            </Link>
            <Link className="quick__card" to="/course">
              <span className="quick__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </span>
              <span className="quick__label">View Course</span>
            </Link>
            <Link className="quick__card" to="/plans">
              <span className="quick__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
              </span>
              <span className="quick__label">Browse Plans</span>
            </Link>
            <Link className="quick__card" to="/portfolio">
              <span className="quick__icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M3 3v18h18M7 15l4-4 3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </span>
              <span className="quick__label">Portfolio</span>
            </Link>
          </div>
        </div>

        <div className="overview__block">
          <div className="overview__section-head">
            <h2 className="display overview__section-title">Recent Transactions</h2>
            <Link className="btn btn--green" to="/transactions">View All Transactions</Link>
          </div>
          <div className="txn__list">
            {account.transactions.slice(0, 4).map((t) => (
              <div className="txn__row" key={t.id}>
                <div className="txn__info">
                  <span className="txn__type">{t.type}</span>
                  <span className="txn__desc">{t.description}</span>
                </div>
                <span className="txn__date">
                  {new Date(t.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
                <span className={`txn__amount ${t.type === 'Withdrawal' || t.type === 'Investment' ? 'txn__amount--negative' : 'txn__amount--positive'}`}>
                  {t.type === 'Withdrawal' || t.type === 'Investment' ? '-' : '+'}${t.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
                <span className={`txn__status txn__status--${t.status.toLowerCase()}`}>{t.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}