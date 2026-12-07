import { apiFetch, type RemoteUser } from './api'
import type { SessionUser } from './auth'
import type { NotificationItem } from './notifications'

const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS as string | undefined)
  ?.split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean) ?? []

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  return ADMIN_EMAILS.includes(email.trim().toLowerCase())
}

export function isDemoAdminUser(role: string | null | undefined): boolean {
  return role === 'PLATFORM_ADMIN' || role === 'admin'
}

/** True when the active session belongs to the platform owner (backend or demo). */
export function isAdminSession(session: SessionUser | null): boolean {
  if (!session) return false
  if (session.demo) return isAdminEmail(session.email)
  return Boolean(session.isAdmin)
}

/* ---------- Admin API types ---------- */

export interface AdminStats {
  users: number
  confirmed: number
  total_balance: number
  total_profit: number
  open_investments: number
  pending_transactions: number
  transactions: number
  subscribers: number
  unread_messages: number
}

export interface AdminUser extends RemoteUser {
  is_on_hold?: boolean
  hold_until?: string | null
}

export interface AdminUserPatch {
  plan?: string | null
  is_admin?: boolean
  is_confirmed?: boolean
  balance?: number
  profit?: number
}

export interface AdminTxCreate {
  type: 'Deposit' | 'Withdrawal' | 'Profit'
  amount: number
  description?: string
  status?: string
  method?: string | null
  coin?: string | null
  network?: string | null
  address?: string | null
  cash_recipient?: string | null
  cash_phone?: string | null
  cash_address?: string | null
  cash_country?: string | null
  cash_note?: string | null
  narration?: string | null
}

export interface AdminTransaction {
  id: number
  type: string
  description: string
  amount: number
  status: string
  method: string | null
  coin: string | null
  network: string | null
  address: string | null
  cash_recipient: string | null
  cash_phone: string | null
  cash_address: string | null
  cash_country: string | null
  cash_note: string | null
  narration: string | null
  created_at: string
  user_email: string
  user_name: string | null
}

export interface AdminInvestment {
  id: number
  plan_key: string
  plan_name: string
  amount: number
  status: string
  roi?: number
  duration_minutes?: number
  current_value?: number
  unrealized_profit?: number
  progress_pct?: number
  created_at: string
  user_email: string
  user_name: string | null
}

export interface AdminSubscriber {
  id: number
  email: string
  created_at: string
}

export interface AuditLogItem {
  id: number
  action: string
  detail: string
  actor_email: string | null
  target_email: string | null
  created_at: string
}

export interface AdminActionResult {
  ok?: boolean
  message?: string
}

/* ---------- Admin API calls ---------- */

export async function fetchAdminStats(): Promise<AdminStats | null> {
  try {
    return await apiFetch<AdminStats>('/api/admin/stats')
  } catch {
    return null
  }
}

export async function fetchAdminUsers(q?: string): Promise<AdminUser[]> {
  return apiFetch<AdminUser[]>(`/api/admin/users${q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
}

export async function updateAdminUser(userId: number, patch: AdminUserPatch): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/api/admin/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function addAdminTransaction(userId: number, body: AdminTxCreate): Promise<AdminTransaction> {
  return apiFetch<AdminTransaction>(`/api/admin/users/${userId}/transactions`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function holdAdminUser(userId: number, minutes: number): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/api/admin/users/${userId}/hold`, {
    method: 'POST',
    body: JSON.stringify({ minutes }),
  })
}

export async function unholdAdminUser(userId: number): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/api/admin/users/${userId}/unhold`, { method: 'POST' })
}

export async function logoutAdminUser(userId: number): Promise<{ ok: boolean; message: string }> {
  return apiFetch<{ ok: boolean; message: string }>(`/api/admin/users/${userId}/logout`, { method: 'POST' })
}

export async function updateAdminInvestment(
  investmentId: number,
  patch: { status?: string; amount?: number },
): Promise<AdminInvestment> {
  return apiFetch<AdminInvestment>(`/api/admin/investments/${investmentId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function fetchAdminInvestments(): Promise<AdminInvestment[]> {
  return apiFetch<AdminInvestment[]>('/api/admin/investments')
}

export async function fetchAdminTransactions(): Promise<AdminTransaction[]> {
  return apiFetch<AdminTransaction[]>('/api/admin/transactions')
}

export async function updateAdminTransaction(txId: number, status: string): Promise<AdminTransaction> {
  return apiFetch<AdminTransaction>(`/api/admin/transactions/${txId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export async function fetchAdminSubscribers(): Promise<AdminSubscriber[]> {
  return apiFetch<AdminSubscriber[]>('/api/admin/subscribers')
}

export async function fetchAdminNotifications(): Promise<NotificationItem[]> {
  const data = await apiFetch<{ items?: NotificationItem[] }>('/api/admin/notifications')
  return Array.isArray(data.items) ? data.items : []
}

export async function fetchAdminLogs(): Promise<AuditLogItem[]> {
  const data = await apiFetch<{ items?: AuditLogItem[] }>('/api/admin/logs')
  return Array.isArray(data.items) ? data.items : []
}

export async function freezeAdminUser(userId: number, reason?: string): Promise<AdminActionResult> {
  return apiFetch<AdminActionResult>(`/api/admin/users/${userId}/freeze`, {
    method: 'POST',
    body: JSON.stringify(reason?.trim() ? { reason: reason.trim() } : {}),
  })
}

export async function unfreezeAdminUser(userId: number): Promise<AdminActionResult> {
  return apiFetch<AdminActionResult>(`/api/admin/users/${userId}/unfreeze`, { method: 'POST' })
}

export async function banAdminUser(userId: number, reason?: string): Promise<AdminActionResult> {
  return apiFetch<AdminActionResult>(`/api/admin/users/${userId}/ban`, {
    method: 'POST',
    body: JSON.stringify(reason?.trim() ? { reason: reason.trim() } : {}),
  })
}

export async function resetAdminUserPin(userId: number): Promise<AdminActionResult> {
  return apiFetch<AdminActionResult>(`/api/admin/users/${userId}/reset-pin`, { method: 'POST' })
}

/* ---------- Formatting helpers ---------- */

export function money(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function dateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}