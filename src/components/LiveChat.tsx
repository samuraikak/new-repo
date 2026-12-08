import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  connectVisitorSocket,
  getVisitorId,
  pushClientMessage,
  updateVisitorIdentity,
  fetchVisitorThread,
  translateChatMessage,
  deleteVisitorMessage,
  type ChatRow,
  type ChatSocket,
} from '../lib/chat'
import { getSession, onAuthChange } from '../lib/auth'
import { notifyUser } from '../lib/notify'
import { t, useLanguage, type Language } from '../lib/i18n'
import EmailInput from './EmailInput'

interface ChatMessage {
  id: string
  role: 'user' | 'support'
  text: string
  image?: string | null
  time: string
}

interface ChatIdentity {
  name: string
  email: string
}

const CHAT_MESSAGES_KEY = 'sn_chat_messages'
const CHAT_IDENTITY_KEY = 'sn_chat_identity'
const POLL_INTERVAL_MS = 4000

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_MESSAGES_KEY)
    return raw ? (JSON.parse(raw) as ChatMessage[]) : []
  } catch {
    return []
  }
}

function saveMessages(messages: ChatMessage[]) {
  try {
    localStorage.setItem(CHAT_MESSAGES_KEY, JSON.stringify(messages))
  } catch {
    void 0
  }
}

function loadIdentity(): ChatIdentity | null {
  try {
    const raw = localStorage.getItem(CHAT_IDENTITY_KEY)
    return raw ? (JSON.parse(raw) as ChatIdentity) : null
  } catch {
    return null
  }
}

function saveIdentity(identity: ChatIdentity) {
  try {
    localStorage.setItem(CHAT_IDENTITY_KEY, JSON.stringify(identity))
  } catch {
    void 0
  }
}

function makeId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function timeNow(): string {
  return new Date().toISOString()
}

function rowToMessage(row: ChatRow): ChatMessage {
  return {
    id: row.id,
    role: row.sender === 'client' ? 'user' : 'support',
    text: row.message,
    image: row.image ?? null,
    time: row.created_at,
  }
}

export default function LiveChat() {
  const [language] = useLanguage()
  const [open, setOpen] = useState(false)
  const [identity, setIdentity] = useState<ChatIdentity | null>(() => {
    const current = getSession()
    if (current && !current.demo && current.email) return { name: current.name, email: current.email }
    return loadIdentity()
  })
  const [name, setName] = useState(() => identity?.name ?? '')
  const [email, setEmail] = useState(() => identity?.email ?? '')
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages())
  const [draft, setDraft] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [unread, setUnread] = useState(0)
  const [adminTyping, setAdminTyping] = useState(false)
  const [translations, setTranslations] = useState<Record<string, { language: Language; text: string }>>({})
  const [translatingId, setTranslatingId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const messagesRef = useRef<ChatMessage[]>(messages)
  const openRef = useRef(open)
  const socketRef = useRef<ChatSocket | null>(null)
  const typingTimerRef = useRef<number | undefined>(undefined)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [mountedAt] = useState(() => Date.now())

  useEffect(() => {
    openRef.current = open
  }, [open])

  useEffect(() => {
    const onOpenChat = () => {
      setOpen(true)
      setUnread(0)
    }
    window.addEventListener('sn-open-chat', onOpenChat)
    return () => window.removeEventListener('sn-open-chat', onOpenChat)
  }, [])

  const announceReply = useCallback((text: string, id: string) => {
    if (!openRef.current || document.hidden) setUnread((n) => n + 1)
    notifyUser(t('chat.replyTitle'), text || t('chat.title'), { tag: `chat-reply-${id}` })
  }, [])

  useEffect(() => onAuthChange(() => {
    const next = getSession()
    if (next && !next.demo && next.email) {
      const value = { name: next.name, email: next.email }
      saveIdentity(value)
      setIdentity(value)
      setName(value.name)
      setEmail(value.email)
    }
  }), [])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const visitorId = getVisitorId()

  useEffect(() => {
    if (open && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }
  }, [open, messages, adminTyping])

  useEffect(() => {
    if (open && identity) void updateVisitorIdentity({ visitorId, visitorName: identity.name, visitorEmail: identity.email })
  }, [open, visitorId, identity])

  useEffect(() => {
    const knownIds = new Set(loadMessages().map((m) => m.id))

    function appendFresh(message: ChatMessage) {
      if (knownIds.has(message.id)) return
      knownIds.add(message.id)
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev
        const next = [...prev, message].sort(
          (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
        )
        saveMessages(next)
        return next
      })
      if (message.role === 'support' && new Date(message.time).getTime() >= mountedAt - 5000) {
        announceReply(message.text, message.id)
      }
    }

    function onSocketEvent(type: string, payload: unknown) {
      if (type === 'new_message') {
        const row = payload as Partial<ChatRow> | undefined
        if (row && row.sender === 'admin' && row.id) {
          appendFresh(rowToMessage(row as ChatRow))
        }
        return
      }
      if (type === 'typing') {
        const data = payload as { typing?: boolean } | undefined
        setAdminTyping(Boolean(data?.typing))
        if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
        if (data?.typing) {
          typingTimerRef.current = window.setTimeout(() => setAdminTyping(false), 3000)
        }
        return
      }
      if (type === 'delete_message') {
        const data = payload as { id?: string } | undefined
        if (data?.id) {
          setMessages((prev) => {
            const next = prev.filter((m) => m.id !== data.id)
            saveMessages(next)
            return next
          })
        }
      }
    }

    socketRef.current = connectVisitorSocket(visitorId, onSocketEvent)
    return () => {
      socketRef.current?.close()
      socketRef.current = null
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    }
  }, [visitorId, announceReply, mountedAt])

  useEffect(() => {
    if (!open) return
    let cancelled = false

    async function poll() {
      const rows = await fetchVisitorThread(visitorId)
      if (cancelled) return
      const map = new Map(messagesRef.current.map((m) => [m.id, m]))
      const serverIds = new Set(rows.map((r) => String(r.id)))
      let changed = false
      for (const id of Array.from(map.keys())) {
        if (/^\d+$/.test(id) && !serverIds.has(id)) {
          map.delete(id)
          changed = true
        }
      }
      for (const r of rows) {
        const m = rowToMessage(r)
        if (map.has(m.id)) continue
        map.set(m.id, m)
        changed = true
        if (m.role === 'support' && new Date(m.time).getTime() >= mountedAt - 5000) {
          announceReply(m.text, m.id)
        }
      }
      if (changed) {
        const next = Array.from(map.values()).sort(
          (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
        )
        setMessages(next)
        saveMessages(next)
      }
    }

    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS)
    void poll()
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [open, visitorId, announceReply, mountedAt])

  function toggleOpen() {
    const next = !open
    setOpen(next)
    if (next) setUnread(0)
  }

  async function translateMessage(message: ChatMessage) {
    if (translatingId || !message.text) return
    setTranslatingId(message.id)
    const text = await translateChatMessage(message.text, undefined, language)
    if (text !== message.text) {
      setTranslations((prev) => ({ ...prev, [message.id]: { language, text } }))
    }
    setTranslatingId(null)
  }

  async function copyMessage(message: ChatMessage) {
    if (!message.text) return
    try {
      await navigator.clipboard.writeText(message.text)
      setCopiedId(message.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch {
      setNotice(t('chat.copyFailed'))
    }
    setMenuId(null)
  }

  async function deleteMessage(message: ChatMessage) {
    if (deletingId || message.role !== 'user') return
    if (!window.confirm(t('chat.deleteConfirm'))) return
    setDeletingId(message.id)
    const ok = await deleteVisitorMessage(message.id, visitorId)
    setDeletingId(null)
    setMenuId(null)
    if (!ok) {
      setNotice(t('chat.deleteFailed'))
      return
    }
    setMessages((prev) => {
      const next = prev.filter((m) => m.id !== message.id)
      saveMessages(next)
      return next
    })
  }

  function startChat(e: FormEvent) {
    e.preventDefault()
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setNotice(t('chat.emailRequired'))
      return
    }
    const nextIdentity = { name: trimmedName || trimmedEmail.split('@')[0], email: trimmedEmail }
    saveIdentity(nextIdentity)
    setIdentity(nextIdentity)
    setNotice(null)
  }

  function hasIdentity(): boolean {
    return (!!identity && !!identity.email) || email.trim().includes('@')
  }

  function onDraftChange(value: string) {
    setDraft(value)
    socketRef.current?.sendTyping(Boolean(value.trim()))
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    if (value.trim()) {
      typingTimerRef.current = window.setTimeout(() => socketRef.current?.sendTyping(false), 1500)
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if ((!text && !image) || sending) return

    const visitor = identity ?? (email.trim() ? { name: name.trim() || email.trim().split('@')[0], email: email.trim() } : null)

    const userMessage: ChatMessage = { id: makeId(), role: 'user', text, image, time: timeNow() }
    const next = [...messages, userMessage]
    setMessages(next)
    saveMessages(next)
    setDraft('')
    setImage(null)
    setSending(true)
    socketRef.current?.sendTyping(false)
    setNotice(null)

    const storedId = await pushClientMessage({
      visitorId,
      visitorName: visitor?.name,
      visitorEmail: visitor?.email,
      message: text,
      image,
    })

    if (storedId) {
      setMessages((prev) => {
        const updated = prev.map((m) =>
          m.id === userMessage.id ? { ...m, id: String(storedId) } : m,
        )
        saveMessages(updated)
        return updated
      })
    } else {
      setNotice(t('chat.deliveryFailed'))
    }

    setSending(false)
  }

  function onPickImage(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNotice(t('chat.imageOnly'))
      return
    }
    if (file.size > 4_500_000) {
      setNotice(t('chat.imageTooLarge'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null
      setImage(result)
      setNotice(null)
    }
    reader.readAsDataURL(file)
  }

  return (
    <>
      <button
        type="button"
        className={`chat__launcher${open ? ' is-open' : ''}`}
        aria-label={open ? t('chat.close') : t('chat.open')}
        aria-expanded={open}
        onClick={toggleOpen}
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M8 9h8M8 13h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        )}
        {!open && unread > 0 && <span className="chat__unread">{unread}</span>}
      </button>

      <div className={`chat${open ? ' is-open' : ''}`} role="dialog" aria-label={t('chat.title')} aria-hidden={!open}>
        <div className="chat__header">
          <div>
            <span className="chat__title">{t('chat.title')}</span>
            <span className="chat__sub">{t('chat.sub')}</span>
          </div>
        </div>

        {!hasIdentity() && messages.length === 0 ? (
          <form className="chat__identity" onSubmit={startChat}>
            <p className="chat__intro">{t('chat.intro')}</p>
            <input
              type="text"
              placeholder={t('chat.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label={t('chat.name')}
            />
            <EmailInput
              placeholder={t('chat.email')}
              value={email}
              onChange={setEmail}
              required
              aria-label={t('chat.email')}
            />
            <button type="submit" className="chat__btn">{t('chat.start')}</button>
            {notice && <p className="chat__error" role="alert">{notice}</p>}
          </form>
        ) : (
          <>
            <div className="chat__body" ref={bodyRef}>
              {messages.length === 0 && (
                <div className="chat__empty">
                  <span className="chat__empty-icon" aria-hidden="true">👋</span>
                  <p>{identity ? `${identity.name.split(' ')[0]}, ` : ''}{t('chat.empty')}</p>
                </div>
              )}
              {messages.map((m) => {
                const translation = translations[m.id]
                const translatedText = translation?.language === language ? translation.text : undefined
                return (
                  <div key={m.id} className={`chat__msg chat__msg--${m.role}`}>
                    {m.image && <img src={m.image} alt={t('chat.attachment')} className="chat__msg-image" />}
                    {m.text && <p className="chat__msg-text">{translatedText ?? m.text}</p>}
                    {translatedText && <span className="chat__translated-hint">{t('chat.translated')}</span>}
                    <div className="chat__msg-meta">
                      <span className="chat__msg-time">
                        {new Date(m.time).toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' })}
                      </span>
                      <button
                        type="button"
                        className="chat__more"
                        aria-label={t('chat.more')}
                        aria-expanded={menuId === m.id}
                        onClick={() => setMenuId(menuId === m.id ? null : m.id)}
                      >
                        ⋯
                      </button>
                    </div>
                    {menuId === m.id && (
                      <div className="chat__menu" role="menu">
                        {m.text && (
                          <button
                            type="button"
                            role="menuitem"
                            disabled={translatingId === m.id}
                            onClick={() => { setMenuId(null); void translateMessage(m) }}
                          >
                            {translatingId === m.id ? t('chat.translating') : t('chat.translate')}
                          </button>
                        )}
                        {m.text && (
                          <button type="button" role="menuitem" onClick={() => void copyMessage(m)}>
                            {copiedId === m.id ? t('chat.copied') : t('chat.copy')}
                          </button>
                        )}
                        {m.role === 'user' && (
                          <button
                            type="button"
                            role="menuitem"
                            className="is-danger"
                            disabled={deletingId === m.id}
                            onClick={() => void deleteMessage(m)}
                          >
                            {deletingId === m.id ? t('chat.deleting') : t('chat.delete')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
              {adminTyping && <div className="chat__typing-note">{t('chat.typing')}</div>}
              {sending && <div className="chat__typing"><span /><span /><span /></div>}
            </div>

            {image && (
              <div className="chat__preview">
                <img src={image} alt={t('chat.attachment')} className="chat__preview-img" />
                <button type="button" className="chat__preview-remove" onClick={() => setImage(null)} aria-label={t('chat.removeImage')}>×</button>
              </div>
            )}
            {notice && <p className="chat__error" role="alert">{notice}</p>}
            <form className="chat__input" onSubmit={onSend}>
              <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={(e) => onPickImage(e.target.files)} />
              <button type="button" className="chat__attach" onClick={() => imageInputRef.current?.click()} aria-label={t('chat.attachImage')} disabled={sending}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 15V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M21 3l-9 9-4 1 1-4 9-9 3 3zM8 14l3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
              <input
                type="text"
                placeholder={t('chat.type')}
                value={draft}
                onChange={(e) => onDraftChange(e.target.value)}
                disabled={sending}
                aria-label={t('chat.type')}
              />
              <button type="submit" className="chat__send" disabled={sending || (!draft.trim() && !image)} aria-label={t('chat.send')}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </form>
          </>
        )}
      </div>
    </>
  )
}
