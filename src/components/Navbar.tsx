import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { navLinks } from '../data'
import { clearSession, getSession, onAuthChange, type SessionUser } from '../lib/auth'
import { t, useLanguage, type TranslationKey } from '../lib/i18n'
import ThemeToggle from './ThemeToggle'

interface NavLinkItem {
  label: string
  href: string
  children?: { label: string; href: string }[]
}

const NAV_LABEL_KEYS: Record<string, TranslationKey> = {
  '/about': 'nav.about',
  '/success': 'nav.success',
  '/events': 'nav.events',
  '/plans': 'nav.plans',
  '/overview': 'nav.dashboard',
  '/general-disclaimer': 'nav.generalDisclaimer',
  '/member-agreement': 'nav.memberAgreement',
  '/performance-disclosure': 'nav.performanceDisclosure',
  '/privacy-policy': 'nav.privacyPolicy',
  '/tos': 'nav.termsOfService',
  '/coc': 'nav.codeOfConduct',
}

function labelFor(href: string, fallback: string): string {
  return t(NAV_LABEL_KEYS[href] ?? (href === '/learn' ? 'nav.learn' : 'nav.home')) || fallback
}

function DesktopLink({ item }: { item: NavLinkItem }) {
  const [open, setOpen] = useState(false)

  if (!item.children) {
    return (
      <div className="nav__item">
        <Link className="nav__link" to={item.href}>
          {labelFor(item.href, item.label)}
        </Link>
      </div>
    )
  }

  return (
    <div className={`nav__item${open ? ' nav__item--open' : ''}`}>
      <Link
        className="nav__link"
        to={item.href}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
      >
        {labelFor(item.href, item.label)}
        <span className="nav__caret">
          <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
            <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </Link>
      <div
        className="nav__dropdown"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        {item.children.map((child) => (
          <Link key={child.href} to={child.href}>
            {labelFor(child.href, child.label)}
          </Link>
        ))}
      </div>
    </div>
  )
}

interface MobileMenuProps {
  open: boolean
  expanded: string | null
  user: SessionUser | null
  onToggleGroup: (href: string) => void
  onClose: () => void
  onLogout: () => void
}

function MobileMenu({ open, expanded, user, onToggleGroup, onClose, onLogout }: MobileMenuProps) {
  return (
    <>
      <div
        className={`nav__overlay${open ? ' is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`nav__mobile${open ? ' is-open' : ''}`}
        id="mobile-nav"
        aria-hidden={!open}
      >
        <nav aria-label={t('nav.mobile')}>
          {navLinks.map((item) =>
            item.children ? (
              <div className="nav__mobile-group" key={item.href}>
                <button
                  type="button"
                  className="nav__mobile-toggle"
                  aria-expanded={expanded === item.href}
                  onClick={() => onToggleGroup(item.href)}
                >
                  {labelFor(item.href, item.label)}
                  <span className="nav__mobile-chevron">{expanded === item.href ? '−' : '+'}</span>
                </button>
                <div
                  className={`nav__mobile-sub${expanded === item.href ? ' is-open' : ''}`}
                >
                  {item.children.map((child) => (
                    <Link key={child.href} to={child.href} onClick={onClose}>
                      {labelFor(child.href, child.label)}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link key={item.href} to={item.href} onClick={onClose}>
                {labelFor(item.href, item.label)}
              </Link>
            ),
          )}
        </nav>
        <div className="nav__mobile-auth">
          <div className="nav__mobile-theme">
            <span>{t('nav.theme')}</span>
            <ThemeToggle />
          </div>
          {user ? (
            <>
              <Link className="btn-login btn-login--static" to="/overview" onClick={onClose} title={user.email}>
                {user.name}
              </Link>
              <button
                type="button"
                className="border-anim border-anim--round"
                onClick={onLogout}
              >
                <span className="border-anim__inner btn-getstarted">{t('nav.logOut')}</span>
              </button>
            </>
          ) : (
            <Link className="btn-login" to="/login" onClick={onClose}>
              {t('nav.login')}
            </Link>
          )}
        </div>
      </div>
    </>
  )
}

export default function Navbar() {
  const [language] = useLanguage()
  void language
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [user, setUser] = useState<SessionUser | null>(() => getSession())

  const closeMenu = () => {
    setMobileOpen(false)
    setExpanded(null)
  }

  useEffect(() => {
    if (!mobileOpen) return

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  useEffect(() => {
    return onAuthChange(() => setUser(getSession()))
  }, [])

  const handleLogout = () => {
    clearSession()
    setUser(null)
    closeMenu()
    navigate('/')
  }

  return (
    <header className="nav">
      <div className="container nav__inner">
        <Link className="nav__logo" to="/" aria-label={t('nav.home')}>
          <img
            src="/assets/KhtzPnP6Gk5m6e1nUJrHyEuExFo.png"
            alt="Stock Navigators"
            width={450}
            height={77}
          />
        </Link>

        <nav className="nav__links" aria-label={t('nav.main')}>
          {navLinks.map((item) => (
            <DesktopLink key={item.href} item={item} />
          ))}
        </nav>

        <div className="nav__ctas">
          <ThemeToggle className="theme-toggle--nav" />
          {user ? (
            <>
              <Link className="btn-login btn-login--static" to="/overview" title={user.email}>
                {user.name}
              </Link>
              <button type="button" className="border-anim border-anim--round" onClick={handleLogout}>
                <span className="border-anim__inner btn-getstarted">{t('nav.logOut')}</span>
              </button>
            </>
          ) : (
            <>
              <Link className="btn-login" to="/login">
                <img src="/assets/PudUSwNoNalwXbbTGsFsiwUPcKs.png" alt="" width={14} height={14} />
                {t('nav.login')}
              </Link>
              <Link className="border-anim border-anim--round" to="/register">
                <span className="border-anim__inner btn-getstarted">{t('nav.getStarted')}</span>
              </Link>
            </>
          )}
        </div>

        {!user ? (
          <Link className="nav__mobile-cta border-anim border-anim--round" to="/register">
            <span className="border-anim__inner btn-getstarted">{t('nav.getStarted')}</span>
          </Link>
        ) : (
          <Link className="nav__mobile-cta border-anim border-anim--round" to="/overview">
            <span className="border-anim__inner btn-getstarted">{t('nav.dashboard')}</span>
          </Link>
        )}

        <button
          className="btn--hamburger"
          aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
          onClick={() => (mobileOpen ? closeMenu() : setMobileOpen(true))}
        >
          {mobileOpen ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>

      <MobileMenu
        open={mobileOpen}
        expanded={expanded}
        user={user}
        onToggleGroup={(href) => setExpanded(expanded === href ? null : href)}
        onClose={closeMenu}
        onLogout={handleLogout}
      />
    </header>
  )
}
