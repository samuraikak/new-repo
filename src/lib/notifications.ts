import { useCallback, useEffect, useState } from 'react'
import { apiFetch, getToken } from './api'
import { getSession, onAuthChange } from './auth'

export interface NotificationItem {
  id: number
  audience: string
  type: string
  title: string
  message: string
  is_read: boolean
  related_user_id: number | null
  created_at: string
}

export async function fetchNotifications(): Promise<NotificationItem[]> {
  if (!getToken() || getSession()?.demo) return []
  try {
    const data = await apiFetch<{ items?: NotificationItem[] }>('/api/notifications')
    return Array.isArray(data.items) ? data.items : []
  } catch {
    return []
  }
}

export async function markNotificationRead(id: number): Promise<boolean> {
  try {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' })
    return true
  } catch {
    return false
  }
}

export interface NotificationsState {
  items: NotificationItem[]
  unread: number
  markRead: (id: number) => Promise<void>
  refresh: () => Promise<void>
}

export function useNotifications(): NotificationsState {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [session, setSession] = useState(() => getSession())
  const sessionKey = session
    ? `${session.demo ? 'demo' : 'api'}:${session.id ?? ''}:${session.email}`
    : 'guest'

  const refresh = useCallback(async () => {
    setItems(await fetchNotifications())
  }, [])

  useEffect(() => onAuthChange(() => setSession(getSession())), [])

  useEffect(() => {
    queueMicrotask(() => void refresh())
    const timer = window.setInterval(() => void refresh(), 30000)
    const onNotification = () => void refresh()
    window.addEventListener('sn-notification', onNotification)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('sn-notification', onNotification)
    }
  }, [refresh, sessionKey])

  const markRead = useCallback(async (id: number) => {
    if (getSession()?.demo) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
      return
    }
    if (await markNotificationRead(id)) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    }
  }, [])

  return {
    items,
    unread: items.filter((n) => !n.is_read).length,
    markRead,
    refresh,
  }
}
