import { ApiError, apiFetch, mapRemoteUser, setToken, getToken, type RemoteUser } from './api'
import { demoAccounts } from '../data'

export interface SessionUser {
  id?: number
  email: string
  name: string
  plan?: string | null
  isAdmin?: boolean
  demo?: boolean
  onHold?: boolean
  holdUntil?: string | null
  isFrozen?: boolean
  frozenReason?: string | null
  avatar?: string | null
}

const AUTH_EVENT = 'sn-auth-changed'
const DEMO_SESSION_KEY = 'sn_demo_session'
const API_SESSION_KEY = 'sn_api_session'
const DEMO_USERS_KEY = 'sn_demo_accounts'

interface StoredUser {
  name: string
  password: string
}

let currentUser: SessionUser | null = null

function emit() {
  window.dispatchEvent(new CustomEvent(AUTH_EVENT))
}

function readStoredApiSession(): SessionUser | null {
  if (!getToken()) return null
  try {
    const raw = localStorage.getItem(API_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SessionUser
    return parsed && typeof parsed.email === 'string' ? parsed : null
  } catch {
    return null
  }
}

function readDemoSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY)
    return raw ? (JSON.parse(raw) as SessionUser) : null
  } catch {
    return null
  }
}

function readDemoUsers(): Record<string, StoredUser> {
  try {
    const raw = localStorage.getItem(DEMO_USERS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, StoredUser>) : {}
  } catch {
    return {}
  }
}

function saveDemoUsers(users: Record<string, StoredUser>) {
  try {
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(users))
  } catch {
    // storage unavailable
  }
}

function activateApiSession(user: SessionUser, token: string) {
  setToken(token)
  try {
    localStorage.setItem(API_SESSION_KEY, JSON.stringify(user))
  } catch {
    // storage unavailable
  }
  try {
    localStorage.removeItem(DEMO_SESSION_KEY)
  } catch {}
  currentUser = user
  emit()
  void refreshMe()
}

/** Re-fetch /auth/me in the background to keep plan/isAdmin in sync. */
async function refreshMe() {
  if (!getToken()) return
  try {
    const me = await apiFetch<RemoteUser>('/api/auth/me')
    currentUser = mapRemoteUser(me)
    try {
      localStorage.setItem(API_SESSION_KEY, JSON.stringify(currentUser))
    } catch {
      // storage unavailable
    }
    emit()
  } catch {
    // token may be expired — keep the last known session
  }
}

export function setSession() {
  refreshMe()
  emit()
}

/** Apply local edits (e.g. name updates from Settings) to the live session. */
export function updateSessionUser(patch: Partial<SessionUser>) {
  if (!currentUser) currentUser = getSession()
  if (!currentUser) return
  currentUser = { ...currentUser, ...patch }
  try {
    if (currentUser.demo) {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(currentUser))
      const users = readDemoUsers()
      const stored = users[currentUser.email.toLowerCase()]
      if (stored && patch.name) {
        users[currentUser.email.toLowerCase()] = { ...stored, name: patch.name }
        saveDemoUsers(users)
      }
    } else {
      localStorage.setItem(API_SESSION_KEY, JSON.stringify(currentUser))
    }
  } catch {
    // storage unavailable
  }
  emit()
  if (!currentUser.demo) void refreshMe()
}

export function getSession(): SessionUser | null {
  if (currentUser) return currentUser
  const api = readStoredApiSession()
  if (api) {
    currentUser = api
    return api
  }
  const demo = readDemoSession()
  if (demo) return demo
  return null
}

export function clearSession() {
  setToken(null)
  try {
    localStorage.removeItem(API_SESSION_KEY)
  } catch {}
  try {
    localStorage.removeItem(DEMO_SESSION_KEY)
  } catch {}
  currentUser = null
  emit()
}

export function onAuthChange(listener: () => void): () => void {
  window.addEventListener(AUTH_EVENT, listener)
  return () => {
    window.removeEventListener(AUTH_EVENT, listener)
  }
}

export function isDemoSession(): boolean {
  return getSession()?.demo === true
}

/* ---------- Backend auth (FastAPI) ---------- */

export interface BackendAuthResult {
  user: SessionUser
  confirmed: boolean
}

export async function loginWithBackend(email: string, password: string): Promise<BackendAuthResult> {
  const data = await apiFetch<{ token: string; user: RemoteUser }>(
    '/api/auth/login',
    { method: 'POST', auth: false, body: JSON.stringify({ email: email.trim(), password }) },
  )
  const user = mapRemoteUser(data.user)
  activateApiSession(user, data.token)
  return { user, confirmed: Boolean(data.user.is_confirmed) }
}

/** Admin console login: verified by a separate admin PIN on the server, not the member password. */
export async function adminLoginWithPin(email: string, pin: string): Promise<BackendAuthResult> {
  const data = await apiFetch<{ token: string; user: RemoteUser }>(
    '/api/auth/admin-login',
    { method: 'POST', auth: false, body: JSON.stringify({ email: email.trim(), pin }) },
  )
  const user = mapRemoteUser(data.user)
  activateApiSession(user, data.token)
  return { user, confirmed: Boolean(data.user.is_confirmed) }
}

export async function registerWithBackend(name: string, email: string, password: string): Promise<BackendAuthResult> {
  const data = await apiFetch<{ token: string; user: RemoteUser }>(
    '/api/auth/register',
    { method: 'POST', auth: false, body: JSON.stringify({ name: name.trim(), email: email.trim(), password }) },
  )
  const user = mapRemoteUser(data.user)
  activateApiSession(user, data.token)
  return { user, confirmed: Boolean(data.user.is_confirmed) }
}

/** True when the failure is server-side (HTTP 4xx), false for network errors. */
export function isServerError(err: unknown): boolean {
  return err instanceof ApiError && err.status >= 400 && err.status < 500
}

export function isNetworkError(err: unknown): boolean {
  return !(err instanceof ApiError)
}

/* ---------- Demo-mode auth (offline fallback) ---------- */

export function signInWithDemo(password: string): SessionUser | null {
  const { email } = readDemoSession() ?? ({} as SessionUser)
  const demo = demoAccounts.find((d) => d.email === email)
  if (!demo || demo.password !== password) return null
  return signInDemoAccount(demo.email)
}

export function signInDemoAccount(email: string, password?: string): SessionUser | null {
  const mail = email.trim().toLowerCase()
  const demo = demoAccounts.find((d) => d.email.toLowerCase() === mail)

  if (demo) {
    if (password !== undefined && demo.password !== password) return null
    const user: SessionUser = { email: demo.email, name: demo.name, plan: demo.plan, demo: true }
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user))
    currentUser = null
    setToken(null)
    emit()
    return user
  }

  const local = readDemoUsers()[mail]
  if (local) {
    if (password !== undefined && local.password !== password) return null
    const user: SessionUser = { email: mail, name: local.name, plan: null, demo: true }
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user))
    currentUser = null
    setToken(null)
    emit()
    return user
  }

  return null
}

export function registerWithDemo(name: string, email: string, password: string): SessionUser | null {
  const mail = email.trim().toLowerCase()
  const exists = demoAccounts.some((d) => d.email.toLowerCase() === mail) || readDemoUsers()[mail]
  if (exists) return null

  const users = readDemoUsers()
  users[mail] = { name: name.trim(), password }
  saveDemoUsers(users)
  return signInDemoAccount(mail, password)
}