import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getToken } from '../lib/api'
import { getSession } from '../lib/auth'
import { t, useLanguage } from '../lib/i18n'
import { useNotifications } from '../lib/notifications'

export default function NotificationBell() {
  const [language] = useLanguage()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const { items, unread, markRead } = useNotifications()

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!getToken() || getSession()?.demo) return null

  return (
    <div className="notif" ref={rootRef}>
      <button
        type="button"
        className="notif__bell"
        aria-label={t('notifications.open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {unread > 0 && <span className="notif__badge">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && createPortal(
        <>
          <div className="notif__backdrop" aria-hidden="true" onClick={() => setOpen(false)} />
          <div ref={panelRef} className="notif__dropdown" role="dialog" aria-modal="true" aria-label={t('notifications.title')}>
            <div className="notif__head">
              <strong>{t('notifications.title')}</strong>
              {unread > 0 && <span className="notif__count">{unread} {t('notifications.unread')}</span>}
            </div>
            <div className="notif__list">
              {items.length === 0 ? (
                <p className="notif__empty">{t('notifications.empty')}</p>
              ) : (
                items.map((item) => (
                  <div key={item.id} className={`notif__item${item.is_read ? '' : ' is-unread'}`}>
                    <div className="notif__item-body">
                      <span className="notif__type">{item.type}</span>
                      <strong>{item.title}</strong>
                      <p>{item.message}</p>
                      <span className="notif__time">
                        {new Date(item.created_at).toLocaleString(language, {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    {!item.is_read && (
                      <button
                        type="button"
                        className="notif__read"
                        onClick={() => void markRead(item.id)}
                      >
                        {t('notifications.markRead')}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  )
}
