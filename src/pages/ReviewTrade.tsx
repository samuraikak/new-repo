import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { findPlan } from '../data/plans'
import { apiFetch } from '../lib/api'
import { getSession } from '../lib/auth'
import { useAccount, recordInvestment } from '../lib/account'
import { placeDemoInvestment } from '../lib/investments'

const STEPS = [
  'Connecting to the Algo Trend market feed',
  'Authenticating secure trading session',
  'Syncing live order book data',
  'Validating liquidity pool depth',
  'Arming automated strategy engine',
  'Preparing smart order routing',
]

const STEP_MS = 1150
const HOLD_MS = 350

function money(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function useSequentialLoader(total: number, onDone: () => void): { current: number; done: boolean } {
  const [current, setCurrent] = useState(-1)
  const doneRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined

    const advance = () => {
      if (cancelled) return
      setCurrent((prev) => {
        const next = prev + 1
        if (next >= total) {
          doneRef.current = true
          if (!cancelled) onDone()
          return prev
        }
        timer = window.setTimeout(advance, STEP_MS)
        return next
      })
    }

    timer = window.setTimeout(advance, HOLD_MS)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total])

  return { current, done: doneRef.current }
}

export default function ReviewTrade() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const session = getSession()
  const account = useAccount(session?.email)

  const planId = params.get('plan') ?? ''
  const plan = useMemo(() => findPlan(planId), [planId])
  const rawAmount = params.get('amount') ?? ''
  const amount = useMemo(() => {
    const n = parseFloat((rawAmount || '').replace(/,/g, ''))
    return Number.isFinite(n) ? n : NaN
  }, [rawAmount])

  const [ready, setReady] = useState(false)
  const [placed, setPlaced] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { current } = useSequentialLoader(STEPS.length, () => setReady(true))

  const invalidAmount =
    !Number.isNaN(amount) && Number.isFinite(amount) && !!plan &&
    (amount < plan.minDeposit || (plan.maxDeposit < Infinity && amount > plan.maxDeposit))

  if (!session) return <Navigate to="/login" replace />
  if (!plan) return <Navigate to="/plans" replace />
  if (Number.isNaN(amount) || invalidAmount || amount <= 0) {
    return <Navigate to="/plans" replace />
  }

  const targetProfit = (amount * plan.roi) / 100
  const insufficient = amount > account.balance

  async function placeTrade() {
    if (!plan) return
    setBusy(true)
    setError(null)
    const s = getSession()
    try {
      if (s && s.demo) {
        placeDemoInvestment(plan, amount)
      } else {
        await apiFetch('/api/investments', {
          method: 'POST',
          body: JSON.stringify({ plan_key: plan.id, plan_name: plan.name, amount }),
        })
      }
      recordInvestment(s!.email, { amount, planName: plan.name })
      setPlaced(true)
      window.setTimeout(() => navigate('/overview'), 900)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong placing your trade.')
    } finally {
      setBusy(false)
    }
  }

  if (placed) {
    return (
      <section className="page section">
        <div className="container" style={{ maxWidth: '560px' }}>
          <div className="review__placed">
            <span className="review__check review__check--big" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M4 12l5 5L20 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <h1 className="display">Trade Placed</h1>
            <p className="section-sub">
              You allocated {money(amount)} to the {plan.name}. Your trade is now running{' '}
              <strong className="review__target">+{plan.roi}%</strong> over {plan.duration}.
            </p>
            <p className="review__waiting">Redirecting to your dashboard…</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="page section">
      <div className="container" style={{ maxWidth: '720px' }}>
        <div className="review__header">
          <div>
            <h1 className="display page__title">Review Trade</h1>
            <p className="section-sub">
              Confirming your {plan.name} — {plan.tool}.
            </p>
          </div>
          <span className="review__amount">{money(amount)}</span>
        </div>

        <div className="review__card">
          <dl className="review__facts">
            <div className="review__fact">
              <dt>Plan</dt>
              <dd>{plan.name}</dd>
            </div>
            <div className="review__fact">
              <dt>Target ROI</dt>
              <dd className="review__target">+{plan.roi}%</dd>
            </div>
            <div className="review__fact">
              <dt>Duration</dt>
              <dd>{plan.duration}</dd>
            </div>
            <div className="review__fact">
              <dt>Available Balance</dt>
              <dd className={insufficient ? 'review__fact-warn' : ''}>{money(account.balance)}</dd>
            </div>
          </dl>

          <div className="review__steps" aria-label="Trade setup progress">
            {STEPS.map((step, i) => (
              <ReviewStep key={step} label={step} active={i === current} done={i < current} />
            ))}
          </div>

          {ready ? (
            <div className="review__ready">
              <p>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 2L14.9 8.9L22 9.6L17 14.3L18.4 21.5L12 17.8L5.6 21.5L7 14.3L2 9.6L9.1 8.9L12 2z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
                Setup is ready — {plan.tool} is monitoring the market for <strong>{plan.duration}</strong> at{' '}
                <strong>+{plan.roi}%</strong> ({money(targetProfit)} target).
              </p>
              <button type="button" className="btn btn--green review__place" onClick={placeTrade} disabled={busy||insufficient}>
                {busy ? 'Placing Trade…' : insufficient ? 'Insufficient Balance' : 'Place Trade'}
              </button>
              {insufficient && (
                <Link className="btn btn--ghost review__fund" to="/add-funds">
                  Add Funds to continue
                </Link>
              )}
              <Link className="btn btn--ghost review__cancel" to="/plans">
                Cancel
              </Link>
            </div>
          ) : (
            <p className="review__hint">Connecting to the automated strategy… this takes a few seconds.</p>
          )}

          {error && (
            <p className="subscribe__status is-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

function ReviewStep({ label, active, done }: { label: string; active: boolean; done: boolean }) {
  return (
    <div className={`review__step${done ? ' is-done' : ''}${active ? ' is-active' : ''}`}>
      <span className="review__step-icon" aria-hidden="true">
        {done ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M4 12l5 5L20 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <span className="review__spinner" />
        )}
      </span>
      <span className="review__step-label">{label}</span>
    </div>
  )
}