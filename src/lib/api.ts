import { useEffect, useRef, useState } from 'react'
import type { SessionUser } from './auth'

const rawApiBase = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') ?? ''
export const API_BASE = rawApiBase && !/^https?:\/\//i.test(rawApiBase) ? `https://${rawApiBase}` : rawApiBase

export const WS_BASE = API_BASE
  ? API_BASE.replace(/^http/, 'ws')
  : typeof location !== 'undefined'
    ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`
    : 'ws://localhost:5173'

const TOKEN_KEY = 'sn_api_token'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // storage unavailable
  }
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface ApiOptions extends RequestInit {
  /** Attach the Authorization header (default true). */
  auth?: boolean
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { auth = true, headers, method, ...rest } = options
  const init: RequestInit = { ...rest, method: method ?? (rest.body ? 'POST' : 'GET') }

  const h = new Headers(headers)
  if (init.body && !(init.body instanceof FormData) && !h.has('Content-Type')) {
    h.set('Content-Type', 'application/json')
  }
  const token = getToken()
  if (auth && token) h.set('Authorization', `Bearer ${token}`)
  init.headers = h

  const res = await fetch(`${API_BASE}${path}`, init)
  if (!res.ok) {
    let detail: unknown = res.statusText
    try {
      const data = (await res.json()) as { detail?: unknown }
      if (data.detail != null) detail = data.detail
    } catch {
      // non-JSON error body
    }
    const message = typeof detail === 'string' ? detail : JSON.stringify(detail)
    if (auth && token) {
      if (res.status === 401) {
        // Force logout (revoked/expired session) — let layouts clear the session.
        window.dispatchEvent(new CustomEvent('sn-auth-expired'))
      } else if (res.status === 403 && message.toLowerCase().includes('hold')) {
        window.dispatchEvent(new CustomEvent('sn-account-held'))
      } else if (res.status === 403 && message.toLowerCase().includes('frozen')) {
        window.dispatchEvent(new CustomEvent('sn-account-frozen'))
      }
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

let lastCheck = 0
let lastOk: boolean | null = null
const CHECK_TTL_MS = 15_000

/** Cheap reachability probe for the Python API (cached for a short window). */
export async function probeApi(force = false): Promise<boolean> {
  const now = Date.now()
  if (!force && lastOk !== null && now - lastCheck < CHECK_TTL_MS) return lastOk
  try {
    const res = await fetch(`${API_BASE}/api/health`, { method: 'GET' })
    lastOk = res.ok
  } catch {
    lastOk = false
  }
  lastCheck = now
  return lastOk
}

export type ApiStatus = 'connecting' | 'online' | 'offline'

/** React hook: tracks whether the Python API is reachable. */
export function useApiStatus(): ApiStatus {
  const [status, setStatus] = useState<ApiStatus>('connecting')
  const statusRef = useRef<ApiStatus>('connecting')

  useEffect(() => {
    let cancelled = false

    const refresh = async (force = false) => {
      if (cancelled) return
      const ok = await probeApi(force)
      const next: ApiStatus = ok ? 'online' : 'offline'
      if (!cancelled && statusRef.current !== next) {
        statusRef.current = next
        setStatus(next)
      }
    }

    void refresh(true)
    const timer = window.setInterval(() => void refresh(), 20_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  return status
}

/** A user object as returned by the Python API (UserPublic). */
export interface RemoteUser {
  id: number
  email: string
  full_name?: string | null
  plan?: string | null
  is_admin?: boolean
  is_confirmed?: boolean
  balance?: number
  profit?: number
  is_on_hold?: boolean
  hold_until?: string | null
  is_frozen?: boolean
  frozen_reason?: string | null
  avatar?: string | null
  created_at?: string
}

/** Convert a backend account payload into the shape used by the UI. */
export function mapRemoteUser(u: RemoteUser): SessionUser {
  return {
    id: u.id,
    email: u.email,
    name: u.full_name || u.email.split('@')[0] || 'Trader',
    plan: u.plan ?? null,
    isAdmin: Boolean(u.is_admin),
    onHold: Boolean(u.is_on_hold),
    holdUntil: u.hold_until ?? null,
    isFrozen: Boolean(u.is_frozen),
    frozenReason: u.frozen_reason ?? null,
    avatar: u.avatar ?? null,
    demo: false,
  }
}