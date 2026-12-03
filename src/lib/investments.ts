import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch, getToken } from './api'
import { getSession, onAuthChange } from './auth'
import { ACCOUNT_EVENT, loadAccount, settleMature } from './account'
import type { InvestmentPlan } from '../data/plans'

export const DEMO_INVESTMENTS_KEY = 'sn_demo_investments'

export type TradeStatus = 'active' | 'completed' | 'cancelled'

export interface LiveTrade {
  id: number | string
  plan_key: string
  plan_name: string
  amount: number
  roi: number
  duration_minutes: number
  status: TradeStatus
  created_at: string
  ends_at: number
  current_value: number
  unrealized_profit: number
  progress_pct: number
}

interface BackendInvestment {
  id: number
  plan_key: string
  plan_name: string
  amount: number
  status: string
  roi: number
  duration_minutes: number
  current_value: number
  unrealized_profit: number
  progress_pct: number
  created_at: string
}

export interface LiveTradesState {
  trades: LiveTrade[]
  /** Sum of the capital currently inside active trades. */
  allocated: number
  /** Sum of unrealized profit across active trades (0 for completed). */
  unrealizedProfit: number
  /** allocated + unrealizedProfit */
  totalInvestmentValue: number
  activeCount: number
}

const EMPTY: LiveTradesState = {
  trades: [],
  allocated: 0,
  unrealizedProfit: 0,
  totalInvestmentValue: 0,
  activeCount: 0,
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function fracElapsed(t: Pick<LiveTrade, 'status' | 'duration_minutes' | 'created_at'>): number {
  if (t.status !== 'active' || !t.duration_minutes) return t.status === 'cancelled' ? 0 : 1
  const durMs = t.duration_minutes * 60000
  return clamp((Date.now() - new Date(t.created_at).getTime()) / durMs, 0, 1)
}

function liveValues(t: LiveTrade): Pick<LiveTrade, 'progress_pct' | 'current_value' | 'unrealized_profit'> {
  const frac = fracElapsed(t)
  const unrealized = t.status === 'cancelled' ? 0 : (t.amount * t.roi) / 100 * frac
  return {
    progress_pct: t.status === 'cancelled' ? 0 : frac * 100,
    current_value: t.amount + unrealized,
    unrealized_profit: unrealized,
  }
}

function fromBackend(b: BackendInvestment): LiveTrade {
  const base: LiveTrade = {
    id: b.id,
    plan_key: b.plan_key,
    plan_name: b.plan_name,
    amount: b.amount,
    roi: b.roi,
    duration_minutes: b.duration_minutes,
    status: (b.status as TradeStatus) ?? 'active',
    created_at: b.created_at,
    ends_at: new Date(b.created_at).getTime() + b.duration_minutes * 60000,
    current_value: b.current_value,
    unrealized_profit: b.unrealized_profit,
    progress_pct: b.progress_pct,
  }
  if (base.status === 'active') return { ...base, ...liveValues(base) }
  return base
}

function derive(trades: LiveTrade[]): LiveTradesState {
  const active = trades.filter((t) => t.status === 'active')
  const allocated = active.reduce((sum, t) => sum + t.amount, 0)
  const unrealizedProfit = active.reduce((sum, t) => sum + t.unrealized_profit, 0)
  return {
    trades,
    allocated,
    unrealizedProfit,
    totalInvestmentValue: allocated + unrealizedProfit,
    activeCount: active.length,
  }
}

/* ---------- Demo-mode storage (offline fallback) ---------- */

interface DemoRecord extends LiveTrade {}

function readDemo(): DemoRecord[] {
  try {
    const raw = localStorage.getItem(DEMO_INVESTMENTS_KEY)
    return raw ? (JSON.parse(raw) as DemoRecord[]) : []
  } catch {
    return []
  }
}

function saveDemo(records: DemoRecord[]) {
  try {
    localStorage.setItem(DEMO_INVESTMENTS_KEY, JSON.stringify(records))
  } catch {
    // storage unavailable
  }
}

export function placeDemoInvestment(plan: InvestmentPlan, amount: number): LiveTrade {
  const created = new Date()
  const trade: LiveTrade = {
    id: `demo_${Date.now()}`,
    plan_key: plan.id,
    plan_name: plan.name,
    amount,
    roi: plan.roi,
    duration_minutes: plan.durationMinutes,
    status: 'active',
    created_at: created.toISOString(),
    ends_at: created.getTime() + plan.durationMinutes * 60000,
    current_value: amount,
    unrealized_profit: 0,
    progress_pct: 0,
  }
  saveDemo([...readDemo(), trade])
  return trade
}

function demoState(): LiveTradesState {
  const trades = readDemo().map((t) => (t.status === 'active' ? { ...t, ...liveValues(t) } : t))
  return derive(trades)
}

function settleDueDemoTrades(email: string): boolean {
  const records = readDemo()
  let changed = false
  for (const t of records) {
    if (t.status !== 'active' || fracElapsed(t) < 1) continue
    const gain = (t.amount * t.roi) / 100
    settleMature(email, {
      principal: t.amount,
      gain,
      description: `${t.plan_name} plan matured — principal + ROI returned.`,
    })
    t.status = 'completed'
    changed = true
  }
  if (changed) saveDemo(records)
  return changed
}

/* ---------- Backend sync ---------- */

async function fetchBackendTrades(): Promise<LiveTradesState | null> {
  const session = getSession()
  if (!session || session.demo || !getToken()) return null
  try {
    const rows = await apiFetch<BackendInvestment[]>('/api/investments')
    return derive(rows.map(fromBackend))
  } catch {
    return null
  }
}

/* ---------- React hook ---------- */

export function useLiveTrades(): LiveTradesState & { refresh: () => void } {
  const [data, setData] = useState<LiveTradesState>(EMPTY)
  const sessionRef = useRef(getSession())

  const refresh = useCallback(async () => {
    const session = sessionRef.current
    if (!session) {
      setData(EMPTY)
      return
    }
    if (session.demo) {
      settleDueDemoTrades(session.email)
      setData(demoState())
      return
    }
    const next = await fetchBackendTrades()
    if (next) setData(next)
    window.dispatchEvent(new Event(ACCOUNT_EVENT))
  }, [])

  useEffect(() => {
    sessionRef.current = getSession()
    const onChange = () => {
      sessionRef.current = getSession()
      void refresh()
    }
    window.addEventListener(ACCOUNT_EVENT, onChange)
    const offAuth = onAuthChange(onChange)
    void Promise.resolve().then(refresh)
    return () => {
      window.removeEventListener(ACCOUNT_EVENT, onChange)
      offAuth()
    }
  }, [refresh])

  // Live ticking — the P&L climbs toward its target in real time.
  useEffect(() => {
    const id = window.setInterval(() => {
      const session = sessionRef.current
      if (!session) return
      if (session.demo) {
        settleDueDemoTrades(session.email)
        setData(demoState())
        return
      }
      setData((prev) => {
        const trades = prev.trades.map((t) => (t.status === 'active' ? { ...t, ...liveValues(t) } : t))
        const anyDone = trades.some((t) => t.status === 'active' && t.progress_pct >= 100)
        const state = derive(trades)
        if (anyDone) void refresh()
        return state
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [refresh])

  return { ...data, refresh }
}

/** Ready-to-use totals for a demo/offline session (used by pages before the API settles). */
export function availableBalance(email: string | null | undefined): number {
  if (!email) return 0
  return loadAccount(email).balance
}