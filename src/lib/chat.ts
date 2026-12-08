import { API_BASE, apiFetch, getToken, WS_BASE } from './api'

export interface ChatPayload {
  user?: { email?: string; name?: string }
  message: string
  page?: string
  timestamp?: string
}

export interface GuestChatPayload extends ChatPayload {
  guestEmail?: string
  guestName?: string
}

export interface ChatRow {
  id: string
  visitor_id: string
  visitor_name: string | null
  visitor_email: string | null
  sender: 'client' | 'admin'
  message: string
  image?: string | null
  is_read: boolean
  created_at: string
}

export interface ChatSocket {
  close(): void
  sendTyping(typing: boolean): void
}

export interface AdminChatSocket {
  close(): void
  sendTyping(visitorId: string, typing: boolean): void
}

interface ChatMessageDto {
  id: number
  visitor_id: string
  visitor_name: string | null
  visitor_email: string | null
  sender: 'client' | 'admin'
  message: string
  image?: string | null
  is_read: boolean
  created_at: string
}

function toRow(m: ChatMessageDto): ChatRow {
  return {
    id: String(m.id),
    visitor_id: m.visitor_id,
    visitor_name: m.visitor_name,
    visitor_email: m.visitor_email,
    sender: m.sender,
    message: m.message,
    image: m.image ?? null,
    is_read: m.is_read,
    created_at: m.created_at,
  }
}

const VISITOR_KEY = 'sn_chat_visitor'

/* ---------- Email notification (falls back to /api/notify/chat) ---------- */

export async function submitChatMessage(payload: GuestChatPayload): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/notify/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
    return { ok: Boolean(data.ok), message: data.message ?? 'Message sent.' }
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' }
  }
}

/* ---------- Visitor id (stable per browser) ---------- */

export function getVisitorId(): string {
  let id: string | null = null
  try {
    id = localStorage.getItem(VISITOR_KEY)
  } catch {
    id = null
  }
  if (!id) {
    id = `visitor_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
    try {
      localStorage.setItem(VISITOR_KEY, id)
    } catch {
      // storage unavailable
    }
  }
  return id
}

/* ---------- Client -> server ---------- */

export async function pushClientMessage(opts: {
  visitorId: string
  visitorName?: string
  visitorEmail?: string
  message: string
  image?: string | null
}): Promise<number | null> {
  try {
    const res = await apiFetch<ChatMessageDto>('/api/chat/messages', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({
        visitorId: opts.visitorId,
        visitorName: opts.visitorName?.trim() || null,
        visitorEmail: opts.visitorEmail?.trim() || null,
        message: opts.message,
        image: opts.image || null,
      }),
    })
    return res?.id ?? null
  } catch {
    return null
  }
}

export async function translateChatMessage(
  message: string,
  sourceLanguage: string | undefined,
  targetLanguage: string,
): Promise<string> {
  try {
    const data = await apiFetch<{ translated?: string; provider?: string }>('/api/chat/translate', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({
        message,
        ...(sourceLanguage ? { source_language: sourceLanguage } : {}),
        target_language: targetLanguage,
      }),
    })
    return data.translated || message
  } catch {
    return message
  }
}

export async function updateVisitorIdentity(opts: {
  visitorId: string
  visitorName: string
  visitorEmail: string
}): Promise<void> {
  try {
    await apiFetch('/api/chat/identity', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({
        visitorId: opts.visitorId,
        visitorName: opts.visitorName,
        visitorEmail: opts.visitorEmail,
      }),
    })
  } catch {
    // best-effort
  }
}

/* ---------- Client polling for the full conversation thread ---------- */

export async function fetchVisitorThread(visitorId: string): Promise<ChatRow[]> {
  try {
    const rows = await apiFetch<ChatMessageDto[]>(`/api/chat/visitor/${encodeURIComponent(visitorId)}`, {
      auth: false,
    })
    return rows.map(toRow)
  } catch {
    return []
  }
}

/* ---------- Live WebSocket (visitor side) ---------- */

export function connectVisitorSocket(
  visitorId: string,
  onEvent: (type: string, payload: unknown) => void,
): ChatSocket {
  let ws: WebSocket | null = null
  let closed = false
  let retry = 0
  let timer: number | undefined

  function open() {
    if (closed) return
    try {
      ws = new WebSocket(`${WS_BASE}/ws/visitor/${encodeURIComponent(visitorId)}`)
    } catch {
      return
    }
    ws.onopen = () => {
      retry = 0
    }
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data as string) as { type: string; payload?: unknown; message?: unknown }
        onEvent(data.type, data.payload ?? data.message ?? data)
      } catch {
        void 0
      }
    }
    ws.onclose = () => {
      ws = null
      if (!closed) {
        retry += 1
        timer = window.setTimeout(open, Math.min(1000 * 2 ** retry, 15_000))
      }
    }
    ws.onerror = () => {
      void 0
    }
  }

  open()
  return {
    sendTyping(typing: boolean) {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "typing", typing }))
      }
    },
    close() {
      closed = true
      if (timer) window.clearTimeout(timer)
      ws?.close()
    },
  }
}

/* ---------- Admin inbox ---------- */

export async function fetchConversations(): Promise<ChatRow[]> {
  const rows = await apiFetch<ChatMessageDto[]>('/api/chat/admin/conversations')
  return rows.map(toRow)
}

export async function sendAdminReply(visitorId: string, message: string, visitorEmail?: string | null, image?: string | null): Promise<boolean> {
  try {
    await apiFetch<ChatMessageDto>('/api/chat/admin/reply', {
      method: 'POST',
      body: JSON.stringify({ visitorId, visitorEmail: visitorEmail || null, message, image: image || null }),
    })
    return true
  } catch {
    return false
  }
}

export async function deleteVisitorMessage(messageId: string, visitorId: string): Promise<boolean> {
  try {
    await apiFetch(`/api/chat/messages/${encodeURIComponent(messageId)}?visitor_id=${encodeURIComponent(visitorId)}`, {
      method: 'DELETE',
      auth: false,
    })
    return true
  } catch {
    return false
  }
}

export async function deleteAdminMessage(messageId: string): Promise<boolean> {
  try {
    await apiFetch(`/api/chat/admin/messages/${encodeURIComponent(messageId)}`, { method: 'DELETE' })
    return true
  } catch {
    return false
  }
}

export async function markConversationRead(visitorId: string): Promise<void> {
  try {
    await apiFetch(`/api/chat/admin/${encodeURIComponent(visitorId)}/read`, { method: 'POST' })
  } catch {
    // best-effort
  }
}

export async function fetchAdminStats(): Promise<{ unread: number }> {
  try {
    return await apiFetch<{ unread: number }>('/api/chat/admin/stats')
  } catch {
    return { unread: 0 }
  }
}

export function connectAdminSocket(onEvent: (type: string, payload: unknown) => void): AdminChatSocket {
  const token = getToken()
  const query = token ? `?token=${encodeURIComponent(token)}` : ''
  let ws: WebSocket | null = null
  let closed = false
  let retry = 0
  let timer: number | undefined

  function open() {
    if (closed) return
    try {
      ws = new WebSocket(`${WS_BASE}/ws/admin${query}`)
    } catch {
      return
    }
    ws.onopen = () => {
      retry = 0
    }
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data as string) as { type: string; payload?: unknown; message?: unknown }
        onEvent(data.type, data.payload ?? data.message ?? data)
      } catch {
        void 0
      }
    }
    ws.onclose = () => {
      ws = null
      if (!closed) {
        retry += 1
        timer = window.setTimeout(open, Math.min(1000 * 2 ** retry, 15_000))
      }
    }
    ws.onerror = () => {
      void 0
    }
  }

  open()
  return {
    sendTyping(visitorId: string, typing: boolean) {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "typing", visitor_id: visitorId, typing }))
      }
    },
    close() {
      closed = true
      if (timer) window.clearTimeout(timer)
      ws?.close()
    },
  }
}