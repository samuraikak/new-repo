import { Link } from 'react-router-dom'
import { legalLinks } from '../data'
import { t, useLanguage, type TranslationKey } from '../lib/i18n'

const LEGAL_LABEL_KEYS: Record<string, TranslationKey> = {
  '/general-disclaimer': 'nav.generalDisclaimer',
  '/member-agreement': 'nav.memberAgreement',
  '/performance-disclosure': 'nav.performanceDisclosure',
  '/privacy-policy': 'nav.privacyPolicy',
  '/tos': 'nav.termsOfService',
  '/coc': 'nav.codeOfConduct',
}

export default function Footer() {
  const [language] = useLanguage()
  void language

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div className="footer__brand">
            <Link to="/" aria-label={t('nav.home')}>
              <img
                src="/assets/KhtzPnP6Gk5m6e1nUJrHyEuExFo.png"
                alt="Stock Navigators"
                width={450}
                height={77}
              />
            </Link>
            <p>
              <Link to="/contact">{t('footer.contact')}</Link>
            </p>
            <p>
              <Link to="/admin/login">{t('nav.admin')}</Link>
            </p>
          </div>

          <div className="footer__col">
            <h4>{t('footer.learn')}</h4>
            <ul>
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link to={link.href}>{t(LEGAL_LABEL_KEYS[link.href] ?? 'nav.learn')}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer__col">
            <h4>{t('footer.aboutUs')}</h4>
            <ul>
              <li>
                <Link to="/about">{t('footer.aboutStockNavigators')}</Link>
              </li>
            </ul>
          </div>

          <div className="footer__col">
            <h4>{t('footer.reviews')}</h4>
            <ul>
              <li>
                <Link to="/success">{t('footer.readReviews')}</Link>
              </li>
            </ul>
          </div>
        </div>

        <p className="footer__disclaimer" style={{ whiteSpace: 'pre-line' }}>
          {t('footer.disclaimer')}
        </p>

        <nav className="footer__legal" aria-label={t('footer.legal')}>
          {legalLinks.map((link) => (
            <Link key={link.href} to={link.href}>
              {t(LEGAL_LABEL_KEYS[link.href] ?? 'nav.learn')}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
