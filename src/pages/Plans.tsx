import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { investmentPlans, type InvestmentPlan } from '../data/plans'
import { getSession } from '../lib/auth'
import { formatFromUsd, useCurrency } from '../lib/currency'

function amountSuggestions(plan: InvestmentPlan): number[] {
  const top = plan.maxDeposit < Infinity ? plan.maxDeposit : plan.minDeposit * 2
  const mid = Math.max(plan.minDeposit, Math.round(((plan.minDeposit + top) / 2) / 500) * 500)
  return Array.from(new Set([plan.minDeposit, mid, top]))
}

export default function Plans() {
  const [currency] = useCurrency()
  const formatMoney = (n: number) => (n < Infinity ? formatFromUsd(n, currency) : 'Infinite')
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [messages, setMessages] = useState<Record<string, string | null>>({})

  const isLoggedIn = !!getSession()

  const toggle = (planId: string) => setExpanded((cur) => (cur === planId ? null : planId))
  const setAmount = (planId: string, value: string) => setAmounts((prev) => ({ ...prev, [planId]: value }))
  const setMessage = (planId: string, message: string | null) =>
    setMessages((prev) => ({ ...prev, [planId]: message }))

  async function handleProceed(plan: InvestmentPlan, e: FormEvent) {
    e.preventDefault()
    const raw = (amounts[plan.id] ?? '').trim().replace(/,/g, '')
    const amount = parseFloat(raw)

    if (isNaN(amount) || amount < plan.minDeposit) {
      setMessage(plan.id, `Minimum investment for ${plan.name} is $${plan.minDeposit.toLocaleString()}.`)
      return
    }
    if (plan.maxDeposit < Infinity && amount > plan.maxDeposit) {
      setMessage(plan.id, `Maximum investment for ${plan.name} is $${plan.maxDeposit.toLocaleString()}.`)
      return
    }

    if (!isLoggedIn) {
      navigate('/register')
      return
    }

    setAmount(plan.id, '')
    navigate(`/review?plan=${encodeURIComponent(plan.id)}&amount=${encodeURIComponent(String(amount))}`)
  }

  return (
    <section className="page section plans">
      <div className="container">
        <h1 className="display page__title">Investment Plans</h1>
        <p className="section-sub">
          Pick the plan that fits your goals. Every tier is powered by an automated AI trading tool with
          targeted returns over a fixed period. Use View Details to see the full terms and start investing.
        </p>

        <div className="plans__grid">
          {investmentPlans.map((plan) => {
            const isOpen = expanded === plan.id
            const amount = amounts[plan.id] ?? ''
            const suggestions = amountSuggestions(plan)
            const message = messages[plan.id] ?? null

            return (
              <div
                key={plan.id}
                className={`plans__card${plan.popular ? ' plans__card--popular' : ''}${isOpen ? ' is-open' : ''}`}
              >
                {plan.popular && <span className="plans__badge">Most Popular</span>}

                <div className="plans__card-head">
                  <h3 className="plans__name">{plan.name}</h3>
                  <p className="plans__card-range">{formatMoney(plan.minDeposit)} – {formatMoney(plan.maxDeposit)}</p>
                </div>

                <p className="plans__note">{plan.note}</p>

                <div className={`plans__expand${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="plans__toggle"
                    aria-expanded={isOpen}
                    aria-controls={`plan-details-${plan.id}`}
                    onClick={() => toggle(plan.id)}
                  >
                    {isOpen ? 'Collapse' : 'View Details'}
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>

                  <div className="plans__panel" id={`plan-details-${plan.id}`}>
                    <div className="plans__panel-inner">
                      <dl className="plans__facts">
                        <div className="plans__fact">
                          <dt>ROI</dt>
                          <dd>{plan.roi}%</dd>
                        </div>
                        <div className="plans__fact">
                          <dt>Duration</dt>
                          <dd>{plan.duration}</dd>
                        </div>
                        <div className="plans__fact plans__fact--full">
                          <dt>Automated tool</dt>
                          <dd>{plan.tool}</dd>
                        </div>
                        <div className="plans__fact">
                          <dt>Min amount</dt>
                          <dd>{formatMoney(plan.minDeposit)}</dd>
                        </div>
                        <div className="plans__fact">
                          <dt>Max amount</dt>
                          <dd>{formatMoney(plan.maxDeposit)}</dd>
                        </div>
                      </dl>

                      <form className="plans__form" onSubmit={(e) => handleProceed(plan, e)}>
                        <label className="plans__form-label" htmlFor={`amount-${plan.id}`}>
                          Amount to start with
                        </label>
                        <input
                          id={`amount-${plan.id}`}
                          type="number"
                          min={plan.minDeposit}
                          max={plan.maxDeposit < Infinity ? plan.maxDeposit : undefined}
                          placeholder={`$${plan.minDeposit.toLocaleString()} – ${plan.maxDeposit < Infinity ? `$${plan.maxDeposit.toLocaleString()}` : 'No limit'}`}
                          value={amount}
                          onChange={(e) => {
                            setAmount(plan.id, e.target.value)
                            setMessage(plan.id, null)
                          }}
                          aria-label={`Investment amount for ${plan.name}`}
                        />

                        <div className="plans__suggestions" role="group" aria-label="Suggested amounts">
                          {suggestions.map((value) => (
                            <button
                              type="button"
                              key={value}
                              className={`plans__suggestion${parseFloat(amount) === value ? ' is-active' : ''}`}
                              onClick={() => {
                                setAmount(plan.id, String(value))
                                setMessage(plan.id, null)
                              }}
                            >
                              ${value.toLocaleString()}
                            </button>
                          ))}
                        </div>

                        <button type="submit" className="btn btn--green plans__proceed">
                          {isLoggedIn ? 'Proceed' : 'Sign Up to Continue'}
                        </button>

                        {message && (
                          <p className="subscribe__status" role="status">
                            {message}
                          </p>
                        )}
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}