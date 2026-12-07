const MINUTES_DAY = 24 * 60
const MINUTES_WEEK = 7 * MINUTES_DAY
const MINUTES_MONTH = 30 * MINUTES_DAY

export interface InvestmentPlan {
  id: string
  name: string
  /** Fixed return on the invested amount, e.g. 40 means 40%. */
  roi: number
  duration: string
  /** Full clock time of the trade in minutes (drives the live P&L countdown). */
  durationMinutes: number
  /** Automated strategy / AI tool included with the plan. */
  tool: string
  minDeposit: number
  maxDeposit: number
  /** Short description shown on the collapsed card. */
  note: string
  popular?: boolean
}

export const investmentPlans: InvestmentPlan[] = [
  {
    id: 'test',
    name: 'Test Plan',
    roi: 50,
    duration: '1 hour',
    durationMinutes: 60,
    tool: 'Algo Trend (automated AI trading tool)',
    minDeposit: 100,
    maxDeposit: 999,
    note: 'Try automated trading in just 1 hour — 50% ROI with the Algo Trend AI tool.',
  },
  {
    id: 'starter',
    name: 'Starter',
    roi: 75,
    duration: '24 hours',
    durationMinutes: MINUTES_DAY,
    tool: 'Algo Trend (automated AI trading tool)',
    minDeposit: 1000,
    maxDeposit: 4999,
    note: 'Earn 75% ROI in 24 hours with the Algo Trend automated AI trading tool.',
  },
  {
    id: 'growth',
    name: 'Growth',
    roi: 100,
    duration: '48 hours',
    durationMinutes: 2 * MINUTES_DAY,
    tool: 'Trend (automated AI trading tool)',
    minDeposit: 5000,
    maxDeposit: 9999,
    note: 'Earn 100% ROI in 48 hours with the Trend automated AI trading tool.',
  },
  {
    id: 'professional',
    name: 'Professional',
    roi: 100,
    duration: '1 month',
    durationMinutes: MINUTES_MONTH,
    tool: 'Algo Trend (automated AI trading tool)',
    minDeposit: 10000,
    maxDeposit: 49999,
    note: 'Earn 100% ROI in 1 month with the Algo Trend automated AI trading tool.',
    popular: true,
  },
  {
    id: 'elite',
    name: 'Elite',
    roi: 150,
    duration: '2 months',
    durationMinutes: 2 * MINUTES_MONTH,
    tool: 'Algo Trend (automated AI trading tool)',
    minDeposit: 50000,
    maxDeposit: 99999,
    note: 'Earn 150% ROI in 2 months with the Algo Trend automated AI trading tool.',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    roi: 50,
    duration: '2 weeks',
    durationMinutes: 2 * MINUTES_WEEK,
    tool: 'Algo Trend (automated AI trading tool)',
    minDeposit: 100000,
    maxDeposit: Infinity,
    note: 'Earn 50% ROI in 2 weeks with the Algo Trend automated AI trading tool.',
  },
]

export function findPlan(id: string): InvestmentPlan | undefined {
  return investmentPlans.find((p) => p.id === id)
}