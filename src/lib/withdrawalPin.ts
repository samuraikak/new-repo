import { ApiError, apiFetch } from './api'
import type { BackendTx } from './account'
import { getSession } from './auth'

export interface PinStatus {
  has_pin: boolean
  attempts_remaining: number
  locked_until: string | null
}

export interface PinVerifyResult {
  ok: boolean
  attempts_remaining: number
}

export interface WithdrawalRequest {
  amount: number
  pin: string
  method: 'Crypto' | 'Cash Mailing'
  coin?: string | null
  network?: string | null
  address?: string | null
  cash_recipient?: string | null
  cash_phone?: string | null
  cash_address?: string | null
  cash_country?: string | null
  cash_note?: string | null
  description?: string | null
}

const MAX_PIN_ATTEMPTS = 2

let demoPinDigest: string | null = null
let demoAttempts = 0
let demoFrozen = false

function isDemo(): boolean {
  return getSession()?.demo === true
}

function fallbackDigest(value: string): string {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}

async function digestPin(pin: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) return fallbackDigest(pin)
  const data = new TextEncoder().encode(`withdrawal-pin:${pin}`)
  const buffer = await subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function demoStatus(): PinStatus {
  return {
    has_pin: Boolean(demoPinDigest),
    attempts_remaining: Math.max(0, MAX_PIN_ATTEMPTS - demoAttempts),
    locked_until: demoFrozen ? new Date().toISOString() : null,
  }
}

export async function fetchWithdrawalPinStatus(): Promise<PinStatus> {
  if (isDemo()) return demoStatus()
  return apiFetch<PinStatus>('/api/account/withdrawal-pin/status')
}

export async function setWithdrawalPin(pin: string): Promise<PinStatus> {
  if (isDemo()) {
    demoPinDigest = await digestPin(pin)
    demoAttempts = 0
    demoFrozen = false
    return demoStatus()
  }
  return apiFetch<PinStatus>('/api/account/withdrawal-pin', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  })
}

export async function verifyWithdrawalPin(pin: string): Promise<PinVerifyResult> {
  if (isDemo()) {
    if (demoFrozen) throw new ApiError(423, 'ACCOUNT_FROZEN')
    if (!demoPinDigest) throw new ApiError(400, 'Withdrawal PIN has not been set.')
    if ((await digestPin(pin)) !== demoPinDigest) {
      demoAttempts += 1
      const remaining = Math.max(0, MAX_PIN_ATTEMPTS - demoAttempts)
      if (demoAttempts >= MAX_PIN_ATTEMPTS) {
        demoFrozen = true
        demoAttempts = 0
        throw new ApiError(423, 'ACCOUNT_FROZEN')
      }
      throw new ApiError(400, `Invalid withdrawal PIN. ${remaining} attempt(s) remaining.`)
    }
    demoAttempts = 0
    return { ok: true, attempts_remaining: MAX_PIN_ATTEMPTS }
  }
  return apiFetch<PinVerifyResult>('/api/account/withdrawal-pin/verify', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  })
}

export async function submitWithdrawal(request: WithdrawalRequest): Promise<BackendTx> {
  if (isDemo()) throw new ApiError(400, 'Demo withdrawals use your local account balance.')
  return apiFetch<BackendTx>('/api/account/withdraw', {
    method: 'POST',
    body: JSON.stringify(request),
  })
}

export function isFrozenError(err: unknown): boolean {
  return err instanceof ApiError && (
    err.status === 423 || err.message.includes('ACCOUNT_FROZEN')
  )
}

export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.message) return err.message
  return fallback
}
