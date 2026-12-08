import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { clearSession, getSession, onAuthChange } from '../lib/auth'
import { isAdminSession } from '../lib/admin'
import { apiFetch, getToken, type RemoteUser } from '../lib/api'
import { t, useLanguage, type TranslationKey } from '../lib/i18n'
import LiveChat from './LiveChat'
import NotificationBell from './NotificationBell'
import ThemeToggle from './ThemeToggle'
import Avatar from './Avatar'

interface MenuItem {
  label: string
  href: string
  adminOnly?: boolean
  icon: ReactElement
}

const MENU_LABEL_KEYS: Record<string, TranslationKey> = {
  '/overview': 'menu.dashboard',
  '/course': 'menu.course',
  '/add-funds': 'menu.funding',
  '/withdraw': 'menu.withdrawal',
  '/transactions': 'menu.transactions',
  '/portfolio': 'menu.portfolio',
  '/plans': 'menu.investmentPlans',
  '/settings': 'menu.settings',
  '/admin/inbox': 'menu.adminInbox',
}

const MENU: MenuItem[] = [
  {
    label: 'Dashboard',
    href: '/overview',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Course',
    href: '/course',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Funding',
    href: '/add-funds',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
  },
  {
    label: 'Withdrawal',
    href: '/withdraw',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
  },
  {
    label: 'Transactions',
    href: '/transactions',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16M8 12v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
  },
  {
    label: 'Portfolio',
    href: '/portfolio',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 3v18h18M7 15l4-4 3 3 5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Investment Plans',
    href: '/plans',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Admin Inbox',
    href: '/admin/inbox',
    adminOnly: true,
    icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M8 9h8M8 13h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>,
  },
]

function AppNavbar() {
  const [language] = useLanguage()
  void language
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(() => getSession())

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    return onAuthChange(() => setSession(getSession()))
  }, [])

  const handleLogout = () => {
    clearSession()
    setOpen(false)
    navigate('/')
  }

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <button
          className="app-header__hamburger"
          aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
          aria-expanded={open}
          aria-controls="app-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          )}
        </button>

        <Link className="app-header__logo" to="/" aria-label={t('nav.home')}>
          <img
            src="/assets/KhtzPnP6Gk5m6e1nUJrHyEuExFo.png"
            alt="Stock Navigators"
            width={450}
            height={77}
          />
        </Link>

        <div className="app-header__spacer" aria-hidden="true" />
        <NotificationBell />
        {session && (
          <Link
            to="/settings"
            aria-label={t('settings.profile')}
            style={{ display: 'inline-flex', marginLeft: 8 }}
          >
            <Avatar src={session.avatar} name={session.name} size={34} radius={20} />
          </Link>
        )}
        <ThemeToggle className="theme-toggle--header" />
      </div>

      <div
        className={`app-overlay${open ? ' is-open' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <div className={`app-menu${open ? ' is-open' : ''}`} id="app-menu">
        <div className="app-menu__brand">
          <Link to="/" className="app-menu__brand-link" onClick={() => setOpen(false)}>
            <img
              src="/assets/KhtzPnP6Gk5m6e1nUJrHyEuExFo.png"
              alt="Stock Navigators"
              width={450}
              height={77}
            />
            <span className="app-menu__pro">Pro</span>
          </Link>
          <button
            type="button"
            className="app-menu__close"
            aria-label={t('nav.closeMenu')}
            onClick={() => setOpen(false)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <nav className="app-menu__nav" aria-label={t('nav.dashboardNav')}>
          {MENU.filter((item) => !item.adminOnly || isAdminSession(getSession())).map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={`app-menu__item${pathname === item.href ? ' is-active' : ''}`}
              onClick={() => setOpen(false)}
            >
              <span className="app-menu__icon">{item.icon}</span>
              <span className="app-menu__label">{t(MENU_LABEL_KEYS[item.href] ?? 'menu.dashboard')}</span>
            </Link>
          ))}
          <button type="button" className="app-menu__item app-menu__item--logout" onClick={handleLogout}>
            <span className="app-menu__icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </span>
            <span className="app-menu__label">{t('menu.signOut')}</span>
          </button>
        </nav>
      </div>
    </header>
  )
}

export default function AppLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState(() => getSession())
  const [held, setHeld] = useState<{ until: string | null; expiresAt: number } | null>(null)
  const [frozen, setFrozen] = useState<{ reason: string | null } | null>(() => {
    const current = getSession()
    return current?.isFrozen ? { reason: current.frozenReason ?? null } : null
  })
  const [frozenDismissed, setFrozenDismissed] = useState(false)
  const needsHoldCheck = Boolean(session && !session.demo && getToken())

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    return onAuthChange(() => {
      const next = getSession()
      setSession(next)
      if (!next || next.demo) {
        setFrozen(null)
        setFrozenDismissed(false)
      } else if (!next.isFrozen) {
        setFrozenDismissed(false)
      }
    })
  }, [])

  useEffect(() => {
    const onFrozen = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: string | null }>).detail
      setFrozen({ reason: detail?.reason ?? null })
      setFrozenDismissed(false)
    }
    window.addEventListener('sn-account-frozen', onFrozen)
    return () => window.removeEventListener('sn-account-frozen', onFrozen)
  }, [])

  // Admin force-logout (session revoked) should immediately sign the user out.
  useEffect(() => {
    const onExpired = () => {
      clearSession()
      navigate('/')
    }
    window.addEventListener('sn-auth-expired', onExpired)
    return () => window.removeEventListener('sn-auth-expired', onExpired)
  }, [navigate])

  // Account hold: poll /auth/me (it is exempt from the hold lock) so a held
  // account sees the hold screen and is released as soon as the admin lifts it.
  useEffect(() => {
    if (!needsHoldCheck) return
    let cancelled = false

    async function check() {
      if (!getToken()) return
      try {
        const me = await apiFetch<RemoteUser>('/api/auth/me')
        if (cancelled) return
        if (me.is_on_hold) {
          setHeld({
            until: me.hold_until ?? null,
            expiresAt: me.hold_until ? new Date(me.hold_until).getTime() : 0,
          })
        } else {
          setHeld(null)
        }
        if (me.is_frozen) {
          setFrozen({ reason: me.frozen_reason ?? null })
        } else {
          setFrozen(null)
          setFrozenDismissed(false)
        }
      } catch {
        // expired/invalid token → sn-auth-expired listener handles logging out
      }
    }

    void check()
    const timer = window.setInterval(check, 15000)
    const onHeld = () => void check()
    window.addEventListener('sn-account-held', onHeld)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener('sn-account-held', onHeld)
    }
  }, [needsHoldCheck])

  const content = held
    ? <HoldScreen until={held.until} expiresAt={held.expiresAt} />
    : (
      <>
        <AppNavbar key={pathname} />
        <main>
          <Outlet />
        </main>
      </>
    )

  return (
    <>
      {content}
      <LiveChat />
      {frozen && !frozenDismissed && <FrozenModal reason={frozen.reason} onClose={() => setFrozenDismissed(true)} />}
    </>
  )
}

function FrozenModal({ reason, onClose }: { reason: string | null; onClose: () => void }) {
  const supportRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    supportRef.current?.focus()
  }, [])

  return (
    <div className="frozen-backdrop" aria-live="polite">
      <div
        className="modal frozen-modal"
        role="dialog"
        aria-modal="false"
        aria-labelledby="frozen-title"
        aria-describedby="frozen-description"
      >
        <div className="frozen-modal__icon" aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
            <path d="M12 3 2.7 19.5h18.6L12 3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            <path className="frozen-modal__mark" d="M12 9v5M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <h2 id="frozen-title" className="modal__title">{t('frozen.title')}</h2>
        <p id="frozen-description" className="modal__hint">{t('frozen.sub')}</p>
        <p className="modal__hint frozen-modal__new-device">{t('frozen.newDevice')}</p>
        {reason && <p className="modal__hint frozen-modal__reason">{t('frozen.reason')}: {reason}</p>}
        <div className="frozen-modal__actions">
          <button
            ref={supportRef}
            type="button"
            className="btn btn--green"
            onClick={() => window.dispatchEvent(new CustomEvent('sn-open-chat'))}
          >
            {t('frozen.support')}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {t('common.exit')}
          </button>
        </div>
      </div>
    </div>
  )
}

function HoldScreen({ until, expiresAt }: { until: string | null; expiresAt: number }) {
  const [language] = useLanguage()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const released = expiresAt > 0 && now >= expiresAt
  const remaining = expiresAt > 0 ? Math.max(0, expiresAt - now) : 0
  const mins = Math.floor(remaining / 60000)
  const secs = Math.floor((remaining % 60000) / 1000)

  return (
    <section className="page section">
      <div className="container" style={{ maxWidth: '560px' }}>
        <div className="hold">
          <span className="hold__icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="11" width="18" height="9" rx="2" stroke="currentColor" strokeWidth="1.8" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          <h1 className="display">{t('hold.title')}</h1>
          <p className="section-sub">{t('hold.sub')}</p>
          {released ? (
            <>
              <p className="hold__note hold__note--ok">{t('hold.ended')}</p>
              <button
                type="button"
                className="btn btn--green"
                onClick={() => window.location.reload()}
              >
                  {t('hold.return')}
              </button>
            </>
          ) : until ? (
            <p className="hold__note">
              {t('hold.expected')}{' '}
              {new Date(until).toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' })} ·
              {mins > 0 ? ` ${mins}m` : ''} {secs}s {t('hold.remaining')}
            </p>
          ) : (
            <p className="hold__note">              {t('hold.anyTime')}</p>
          )}
        </div>
      </div>
    </section>
  )
}
