import { useEffect, useState, type ReactElement } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { clearSession, getSession, onAuthChange } from '../lib/auth'
import { isAdminSession } from '../lib/admin'
import { connectAdminSocket, type ChatRow } from '../lib/chat'
import { notifyUser } from '../lib/notify'
import { t, useLanguage, type TranslationKey } from '../lib/i18n'
import NotificationBell from './NotificationBell'
import ThemeToggle from './ThemeToggle'

interface NavItem {
  label: string
  to: string
  end?: boolean
  icon: ReactElement
}

const NAV: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/admin',
    end: true,
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Members',
    to: '/admin/members',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Investments',
    to: '/admin/investments',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 3v18h18M7 15l4-4 3 3 5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Transactions',
    to: '/admin/transactions',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16M8 12v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
  },
  {
    label: 'Inbox',
    to: '/admin/inbox',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M8 9h8M8 13h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>,
  },
  {
    label: 'Subscribers',
    to: '/admin/subscribers',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  },
  {
    label: 'Logs',
    to: '/admin/logs',
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 4h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8l5-4zM8 4v4H3M8 12h8M8 16h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  },
]

const NAV_LABELS: Record<string, TranslationKey> = {
  '/admin': 'admin.dashboard',
  '/admin/members': 'admin.members',
  '/admin/investments': 'admin.investments',
  '/admin/transactions': 'admin.transactions',
  '/admin/inbox': 'admin.inbox',
  '/admin/subscribers': 'admin.subscribers',
  '/admin/logs': 'admin.logs',
};

function AdminTopbar({ unread }: { unread: number }) {
  const [language] = useLanguage()
  void language
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const handleLogout = () => {
    clearSession()
    setOpen(false)
    navigate('/')
  }

  return (
    <>
      <header className="admin-header">
        <div className="admin-header__inner">
          <button
            className="app-header__hamburger"
            aria-label={open ? 'Close admin menu' : 'Open admin menu'}
            aria-expanded={open}
            aria-controls="admin-nav"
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

          <Link className="admin-header__brand" to="/admin">
            Stock Navigators <span>Admin</span>
          </Link>

          <div className="admin-header__spacer" aria-hidden="true" />

          <nav className="admin-header__actions" aria-label="Account actions">
            <NotificationBell />
            <ThemeToggle className="theme-toggle--admin" />
            <Link to="/overview" className="btn btn--ghost">
              {t('admin.memberSite')}
            </Link>
            <button type="button" className="btn btn--ghost" onClick={handleLogout}>
              {t('admin.signOut')}
            </button>
          </nav>
        </div>
      </header>

      <nav className={`admin-nav${open ? ' is-open' : ''}`} id="admin-nav" aria-label="Admin navigation">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `admin-nav__item${isActive ? ' is-active' : ''}`}
            onClick={() => setOpen(false)}
          >
            <span className="admin-nav__icon">{item.icon}</span>
            <span className="admin-nav__label">{t(NAV_LABELS[item.to] ?? 'admin.inbox')}</span>
            {item.to === '/admin/inbox' && unread > 0 && <span className="admin-nav__badge">{unread}</span>}
          </NavLink>
        ))}
      </nav>
    </>
  )
}

export default function AdminLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState(() => getSession())
  const [unread, setUnread] = useState(0)
  const [unreadPath, setUnreadPath] = useState(pathname)
  const [language] = useLanguage()
  void language
  const canUseAdminSocket = Boolean(session && !session.demo && isAdminSession(session))

  if (unreadPath !== pathname) {
    setUnreadPath(pathname)
    setUnread(0)
  }

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    return onAuthChange(() => setSession(getSession()))
  }, [])

  useEffect(() => {
    const onExpired = () => {
      clearSession()
      navigate('/')
    }
    window.addEventListener('sn-auth-expired', onExpired)
    return () => window.removeEventListener('sn-auth-expired', onExpired)
  }, [navigate])

  useEffect(() => {
    if (!canUseAdminSocket) return
    const socket = connectAdminSocket((type, payload) => {
      if (type !== 'new_message') return
      const row = payload as ChatRow
      window.dispatchEvent(new CustomEvent('sn-chat-message', { detail: row }))
      if (pathname !== '/admin/inbox' && pathname !== '/admin/chat') {
        setUnread((n) => n + 1)
        notifyUser(t('admin.newMessage'), row.message || t('admin.title'), { tag: `admin-chat-${row.id}` })
      }
    })
    return () => socket.close()
  }, [canUseAdminSocket, pathname])

  if (!session) return <Navigate to="/admin/login" replace />

  if (!isAdminSession(session)) {
    return (
      <section className="page section">
        <div className="container" style={{ textAlign: 'center', padding: '80px 0' }}>
          <h1 className="display">Restricted</h1>
          <p className="section-sub">This console is private to the platform owner.</p>
          <p className="section-sub">
            Signed in as {session.email} —{' '}
            <Link to="/admin/login" style={{ textDecoration: 'underline' }}>
              sign in with the owner account
            </Link>
          </p>
        </div>
      </section>
    )
  }

  return (
    <>
      <AdminTopbar key={pathname} unread={unread} />
      <main>
        <Outlet />
      </main>
    </>
  )
}