import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { isAdminEmail, isDemoAdminUser } from '../lib/admin'
import { getSession, onAuthChange, type SessionUser } from '../lib/auth'
import {
  connectAdminSocket,
  fetchConversations,
  sendAdminReply,
  markConversationRead,
  translateChatMessage,
  deleteAdminMessage,
  type AdminChatSocket,
  type ChatRow,
} from '../lib/chat'
import { t, useLanguage, type Language } from '../lib/i18n'

interface Conversation {
  visitorId: string
  name: string
  email: string
  messages: ChatRow[]
}

const DEMO_MESSAGE_TIME = new Date(Date.now() - 90 * 60000).toISOString()

function groupConversations(rows: ChatRow[]): Conversation[] {
  const map = new Map<string, ChatRow[]>()
  for (const row of rows) {
    const list = map.get(row.visitor_id) ?? []
    list.push(row)
    map.set(row.visitor_id, list)
  }
  return Array.from(map.entries())
    .map(([visitorId, messages]) => {
      const last = messages[messages.length - 1]
      return {
        visitorId,
        name: last.visitor_name || t('admin.anonymous'),
        email: last.visitor_email || '—',
        messages,
      }
    })
    .sort((a, b) => {
      const ta = a.messages[a.messages.length - 1].created_at
      const tb = b.messages[b.messages.length - 1].created_at
      return tb.localeCompare(ta)
    })
}

export default function AdminChat() {
  const [language] = useLanguage()
  const [session, setSession] = useState(() => getSession())
  useEffect(() => onAuthChange(() => setSession(getSession())), [])
  const sessionDemo = session?.demo === true
  const demoAdmin = session?.demo
    ? isAdminEmail(session.email) || (isDemoAdminUser(session.plan) && !!session.email)
    : false
  const isAdmin = !session ? false : sessionDemo ? demoAdmin : !!session.isAdmin
  const hasSession = !!session
  const sessionId = session?.id

  const [rows, setRows] = useState<ChatRow[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visitorTyping, setVisitorTyping] = useState(false)
  const [translations, setTranslations] = useState<Record<string, { language: Language; text: string }>>({})
  const [translatingId, setTranslatingId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const socketRef = useRef<AdminChatSocket | null>(null)
  const typingTimerRef = useRef<number | undefined>(undefined)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const activeIdRef = useRef<string | null>(null)

  const upsertRow = useCallback((row: ChatRow) => {
    setRows((prev) => (prev.some((r) => r.id === row.id) ? prev : [...prev, row]))
  }, [])

  useEffect(() => {
    if (!hasSession || !isAdmin || sessionDemo) return

    let cancelled = false

    async function load() {
      try {
        const data = await fetchConversations()
        if (!cancelled) {
          setRows(data)
          setLoading(false)
          setLoadError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error && (err as { status?: number }).status === 401
              ? t('admin.authRequired')
              : t('admin.apiError'),
          )
          setLoading(false)
        }
      }
    }

    void load()
    const poll = window.setInterval(() => void load(), 8000)

    const onGlobalMessage = (e: Event) => upsertRow((e as CustomEvent<ChatRow>).detail)
    window.addEventListener('sn-chat-message', onGlobalMessage)

    const socket = connectAdminSocket((type, payload) => {
      if (type === 'new_message') {
        upsertRow(payload as ChatRow)
        return
      }
      if (type === 'typing') {
        const data = payload as { visitor_id?: string; typing?: boolean } | undefined
        if (data?.visitor_id && data.visitor_id === activeIdRef.current) {
          setVisitorTyping(Boolean(data.typing))
          if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
          if (data.typing) {
            typingTimerRef.current = window.setTimeout(() => setVisitorTyping(false), 3000)
          }
        }
        return
      }
      if (type === 'delete_message') {
        const data = payload as { id?: string } | undefined
        if (data?.id) setRows((prev) => prev.filter((r) => r.id !== data.id))
      }
    })
    socketRef.current = socket

    return () => {
      cancelled = true
      window.clearInterval(poll)
      window.removeEventListener('sn-chat-message', onGlobalMessage)
      socket.close()
      socketRef.current = null
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    }
  }, [hasSession, sessionId, sessionDemo, isAdmin, upsertRow])

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' })
  }, [selectedId, rows, visitorTyping])

  const conversations = groupConversations(rows)
  const activeId = selectedId ?? conversations[0]?.visitorId ?? null

  useEffect(() => {
    activeIdRef.current = activeId
  }, [activeId])

  if (!session) return <Navigate to="/login" replace />

  const sess: SessionUser = session

  if (!isAdmin) {
    return (
      <section className="page section">
        <div className="container" style={{ textAlign: 'center', padding: '80px 0' }}>
          <h1 className="display">{t('admin.restricted')}</h1>
          <p className="section-sub">{t('admin.restrictedSub')}</p>
        </div>
      </section>
    )
  }

  if (!sess.demo && loading) {
    return (
      <section className="page section">
        <div className="container" style={{ textAlign: 'center', padding: '80px 0' }}>
          <p className="section-sub">{t('admin.loading')}</p>
        </div>
      </section>
    )
  }

  const selected = conversations.find((c) => c.visitorId === activeId) ?? null

  const demoConversation: Conversation | null = sess.demo
    ? {
        visitorId: 'demo-visitor',
        name: 'Alex Chen',
        email: 'alex@example.com',
        messages: [
          { id: 'demo1', visitor_id: 'demo-visitor', visitor_name: 'Alex Chen', visitor_email: 'alex@example.com', sender: 'client' as const, message: 'Hi! I deposited $5,000 yesterday and it’s not showing in my balance yet. Can you help?', image: null, is_read: false, created_at: DEMO_MESSAGE_TIME },
        ],
      }
    : null

  const visible = selected ?? demoConversation

  async function translateRow(row: ChatRow) {
    if (translatingId || !row.message) return
    setTranslatingId(row.id)
    const text = await translateChatMessage(row.message, undefined, language)
    if (text !== row.message) {
      setTranslations((prev) => ({ ...prev, [row.id]: { language, text } }))
    }
    setTranslatingId(null)
  }

  async function copyRow(row: ChatRow) {
    if (!row.message) return
    try {
      await navigator.clipboard.writeText(row.message)
      setCopiedId(row.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch {
      setError(t('chat.copyFailed'))
    }
    setMenuId(null)
  }

  async function deleteRow(row: ChatRow) {
    if (deletingId || sess.demo) return
    if (!window.confirm(t('chat.deleteConfirm'))) return
    setDeletingId(row.id)
    const ok = await deleteAdminMessage(row.id)
    setDeletingId(null)
    setMenuId(null)
    if (!ok) {
      setError(t('chat.deleteFailed'))
      return
    }
    setRows((prev) => prev.filter((r) => r.id !== row.id))
  }

  function onPickImage(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setError(t('chat.imageOnly')); return }
    if (file.size > 4_500_000) { setError(t('chat.imageTooLarge')); return }
    const reader = new FileReader()
    reader.onload = () => { setImage(typeof reader.result === 'string' ? reader.result : null); setError(null) }
    reader.readAsDataURL(file)
  }

  function openConversation(id: string) {
    setSelectedId(id)
    setVisitorTyping(false)
    void markConversationRead(id)
    setRows((prev) =>
      prev.map((r) => (r.visitor_id === id && r.sender === 'client' ? { ...r, is_read: true } : r)),
    )
  }

  function onDraftChange(value: string) {
    setDraft(value)
    if (visible) socketRef.current?.sendTyping(visible.visitorId, Boolean(value.trim()))
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    if (value.trim() && visible) {
      typingTimerRef.current = window.setTimeout(
        () => socketRef.current?.sendTyping(visible.visitorId, false),
        1500,
      )
    }
  }

  async function onReply(e: FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || sending || !visible) return
    setSending(true)

    let ok = true
    if (!sess.demo) {
      ok = await sendAdminReply(visible.visitorId, text, visible.email.includes('@') ? visible.email : null, image)
    }
    socketRef.current?.sendTyping(visible.visitorId, false)
    setSending(false)
    if (!ok) {
      setError(t('admin.replyError'))
      return
    }
    setError(null)
    setDraft('')
    setImage(null)
    setRows((prev) => [
      ...prev,
      {
        id: `local_${Date.now()}`,
        visitor_id: visible.visitorId,
        visitor_name: visible.name,
        visitor_email: visible.email === '�?"' ? null : visible.email,
        sender: 'admin',
        message: text,
        image,
        is_read: true,
        created_at: new Date().toISOString(),
      },
    ])
  }

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">{t('admin.title')}</h1>
            <p className="section-sub">{t('admin.sub')}</p>
          </div>
        </div>

        {sess.demo && (
          <p className="subscribe__status" role="status">
            {t('admin.preview')}
          </p>
        )}

        {loadError && (
          <p className="subscribe__status is-error" role="alert">
            {loadError}
          </p>
        )}

        {!loadError && !visible ? (
          <div className="adminchat__empty">
            <p>{t('admin.empty')}</p>
          </div>
        ) : visible ? (
          <div className="adminchat">
            <div className="adminchat__list">
              {conversations.length === 0 && demoConversation ? (
                <button
                  type="button"
                  className={`adminchat__conv${selectedId === demoConversation.visitorId ? ' is-active' : ''}`}
                  onClick={() => openConversation(demoConversation.visitorId)}
                >
                  <span className="adminchat__conv-name">{demoConversation.name}</span>
                  <span className="adminchat__conv-preview">{demoConversation.messages[0].message}</span>
                </button>
              ) : (
                conversations.map((c) => {
                  const unread = c.messages.filter((m) => m.sender === 'client' && !m.is_read).length
                  return (
                    <button
                      type="button"
                      key={c.visitorId}
                      className={`adminchat__conv${selectedId === c.visitorId ? ' is-active' : ''}`}
                      onClick={() => openConversation(c.visitorId)}
                    >
                      <span className="adminchat__conv-head">
                        <span className="adminchat__conv-name">{c.name}</span>
                        {unread > 0 && <span className="adminchat__badge">{unread}</span>}
                      </span>
                      <span className="adminchat__conv-email">{c.email}</span>
                      <span className="adminchat__conv-preview">{c.messages[c.messages.length - 1].message}</span>
                    </button>
                  )
                })
              )}
            </div>

            <div className="adminchat__thread">
              <div className="adminchat__thread-head">
                <strong>{visible.name}</strong>
                <span className="adminchat__thread-email">{visible.email}</span>
              </div>

              <div className="adminchat__messages">
                {visible.messages.map((m) => {
                  const translation = translations[m.id]
                  const translatedText = translation?.language === language ? translation.text : undefined
                  return (
                    <div key={m.id} className={`adminchat__bubble adminchat__bubble--${m.sender}`}>
                      {m.image && <img src={m.image} alt={t('chat.attachment')} className="chat__msg-image" />}
                      {m.message && <p>{translatedText ?? m.message}</p>}
                      {translatedText && <span className="chat__translated-hint">{t('chat.translated')}</span>}
                      <span>
                        {new Date(m.created_at).toLocaleString(language, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                        {m.sender === 'admin' ? ` · ${t('admin.you')}` : ''}
                      </span>
                      <div className="adminchat__bubble-actions">
                        <button
                          type="button"
                          className="chat__more"
                          aria-label={t('chat.more')}
                          aria-expanded={menuId === m.id}
                          onClick={() => setMenuId(menuId === m.id ? null : m.id)}
                        >
                          ⋯
                        </button>
                        {menuId === m.id && (
                          <div className="chat__menu" role="menu">
                            {m.sender === 'client' && m.message && (
                              <button
                                type="button"
                                role="menuitem"
                                disabled={translatingId === m.id}
                                onClick={() => { setMenuId(null); void translateRow(m) }}
                              >
                                {translatingId === m.id ? t('chat.translating') : t('chat.translate')}
                              </button>
                            )}
                            {m.message && (
                              <button type="button" role="menuitem" onClick={() => void copyRow(m)}>
                                {copiedId === m.id ? t('chat.copied') : t('chat.copy')}
                              </button>
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              className="is-danger"
                              disabled={deletingId === m.id}
                              onClick={() => void deleteRow(m)}
                            >
                              {deletingId === m.id ? t('chat.deleting') : t('chat.delete')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
                {visitorTyping && <div className="adminchat__typing">{t('admin.typing')}</div>}
                <div ref={endRef} />
              </div>

              {image && (
                <div className="chat__preview adminchat__preview">
                  <img src={image} alt={t('chat.attachment')} className="chat__preview-img" />
                  <button type="button" className="chat__preview-remove" onClick={() => setImage(null)} aria-label={t('chat.removeImage')}>×</button>
                </div>
              )}
              <form className="adminchat__reply" onSubmit={onReply}>
                <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={(e) => onPickImage(e.target.files)} />
                <button type="button" className="chat__attach" onClick={() => imageInputRef.current?.click()} aria-label={t('chat.attachImage')} disabled={sending}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 15V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M21 3l-9 9-4 1 1-4 9-9 3 3zM8 14l3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <textarea
                  placeholder={t('admin.replyPlaceholder')}
                  value={draft}
                  onChange={(e) => onDraftChange(e.target.value)}
                  disabled={sending}
                  rows={2}
                  aria-label={t('admin.replyPlaceholder')}
                />
                <button type="submit" className="btn btn--green" disabled={sending || (!draft.trim() && !image)}>
                  {sending ? t('admin.sending') : t('admin.sendReply')}
                </button>
              </form>
              {error && <p className="subscribe__status is-error" role="alert">{error}</p>}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
