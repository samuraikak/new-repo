import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getSession, isDemoSession, isServerError, updateSessionUser, type SessionUser } from '../lib/auth'
import { apiFetch } from '../lib/api'
import { fileToAvatarDataUrl } from '../lib/avatar'
import { useTheme, setThemeMode } from '../lib/theme'
import {
  getLanguageChoice,
  languages,
  t,
  useLanguage,
  type LanguageChoice,
} from '../lib/i18n'
import { CURRENCIES, getCurrencyInfo, useCurrency, type Currency } from '../lib/currency'
import {
  getNotificationPermission,
  readNotificationPrefs,
  requestDesktopNotifications,
  saveNotificationPrefs,
  type NotificationPrefs,
} from '../lib/notify'
import ProBadge from '../components/ProBadge'
import Avatar from '../components/Avatar'
import {
  errorMessage,
  fetchWithdrawalPinStatus,
  type PinStatus,
} from '../lib/withdrawalPin'

export default function Settings() {
  const [user] = useState<SessionUser | null>(() => getSession())
  const [theme] = useTheme()
  const [, changeLanguage] = useLanguage()
  const [currency, changeCurrency] = useCurrency()
  const isDemo = isDemoSession()

  const [name, setName] = useState(user?.name ?? '')
  const [profileMsg, setProfileMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [avatar, setAvatar] = useState<string | null>(user?.avatar ?? null)
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwMsg, setPwMsg] = useState<string | null>(null)
  const [savingPw, setSavingPw] = useState(false)

  const [pinStatus, setPinStatus] = useState<PinStatus | null>(null)
  const [pinError, setPinError] = useState<string | null>(null)

  const [prefs, setPrefs] = useState<NotificationPrefs>(() => readNotificationPrefs())
  const [permission, setPermission] = useState(() => getNotificationPermission())
  const [desktopMsg, setDesktopMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetchWithdrawalPinStatus()
      .then((status) => {
        if (!cancelled) setPinStatus(status)
      })
      .catch((err: unknown) => {
        if (!cancelled) setPinError(errorMessage(err, t('withdraw.pinLoadFailed')))
      })
    return () => {
      cancelled = true
    }
  }, [isDemo])

  if (!user) return <Navigate to="/login" replace />

  const languageChoice = getLanguageChoice()

  const setPref = async (key: keyof NotificationPrefs, value: boolean) => {
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    saveNotificationPrefs(next)
    if (key === 'chatSound' || key === 'desktopNotifications') {
      window.dispatchEvent(new CustomEvent('sn-notification-prefs', { detail: next }))
    }
    if (key === 'desktopNotifications' && value) {
      const result = await requestDesktopNotifications()
      setPermission(result)
      if (result === 'granted') {
        setDesktopMsg(t('settings.desktopEnabled'))
      } else if (result === 'denied') {
        const denied = { ...next, desktopNotifications: false }
        setPrefs(denied)
        saveNotificationPrefs(denied)
        setDesktopMsg(t('settings.desktopDenied'))
      }
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setProfileMsg(t('settings.nameRequired'))
      return
    }
    setSaving(true)
    if (isDemo) {
      updateSessionUser({ name: trimmed })
      setProfileMsg(t('settings.profileUpdated'))
      setSaving(false)
      return
    }
    try {
      await apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify({ full_name: trimmed }) })
      updateSessionUser({ name: trimmed })
      setProfileMsg(t('settings.profileUpdated'))
    } catch {
      setProfileMsg(t('settings.profileError'))
    }
    setSaving(false)
  }

  async function saveAvatar(next: string | null) {
    setSavingAvatar(true)
    setAvatarMsg(null)
    try {
      if (!isDemo) {
        await apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify({ avatar: next }) })
      }
      updateSessionUser({ avatar: next })
      setAvatar(next)
      setAvatarMsg(next ? 'Photo updated.' : 'Photo removed.')
    } catch {
      setAvatarMsg('Could not update your photo. Please try again.')
    } finally {
      setSavingAvatar(false)
    }
  }

  async function handleAvatarPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const dataUrl = await fileToAvatarDataUrl(file)
      await saveAvatar(dataUrl)
    } catch (err) {
      setAvatarMsg(err instanceof Error ? err.message : 'Could not read that image.')
    }
  }

  async function handlePassword(e: FormEvent) {
    e.preventDefault()
    if (newPw.length < 6) {
      setPwMsg(t('settings.passwordShort'))
      return
    }
    if (newPw !== confirmPw) {
      setPwMsg(t('settings.passwordMismatch'))
      return
    }
    if (isDemo) {
      setPwMsg(t('settings.demoPassword'))
      return
    }
    setSavingPw(true)
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ current_password: currentPw, new_password: newPw }),
      })
      setPwMsg(t('settings.passwordUpdated'))
      setCurrentPw('')
      setNewPw('')
      setConfirmPw('')
    } catch (err) {
      setPwMsg(isServerError(err) && err instanceof Error ? err.message : t('settings.passwordError'))
    }
    setSavingPw(false)
  }



  return (
    <section className="page section settings">
      <div className="container">
        <div className="overview__header">
          <div className="overview__header-title">
            <h1 className="display">{t('settings.title')}</h1>
            <ProBadge />
          </div>
          <p className="section-sub">{t('settings.sub')}</p>
        </div>

        <div className="settings__grid">
          <div className="settings__card">
            <h3 className="settings__title">{t('settings.profile')}</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18 }}>
              <Avatar src={avatar} name={name || user.name} size={72} radius={20} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    disabled={savingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    {savingAvatar ? 'Saving…' : avatar ? 'Change photo' : 'Add photo'}
                  </button>
                  {avatar && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      disabled={savingAvatar}
                      onClick={() => void saveAvatar(null)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <span className="settings__hint">JPG, PNG or GIF — resized automatically.</span>
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleAvatarPick}
              />
            </div>
            {avatarMsg && (
              <p className="subscribe__status" role="status" style={{ marginBottom: 12 }}>
                {avatarMsg}
              </p>
            )}
            <form className="settings__form" onSubmit={handleSaveProfile}>
              <label className="settings__field" htmlFor="settings-name">
                <span className="settings__label">{t('settings.fullName')}</span>
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setProfileMsg(null)
                  }}
                  required
                />
              </label>
              <label className="settings__field">
                <span className="settings__label">{t('settings.email')}</span>
                <input type="email" value={user.email} disabled aria-label={t('settings.email')} />
                <span className="settings__hint">{t('settings.emailHint')}</span>
              </label>
              <button type="submit" className="btn btn--green" disabled={saving}>
                {saving ? t('settings.saving') : t('settings.save')}
              </button>
              {profileMsg && (
                <p className="subscribe__status" role="status">
                  {profileMsg}
                </p>
              )}
            </form>
          </div>

          <div className="settings__card">
            <h3 className="settings__title">{t('settings.security')}</h3>
            <form className="settings__form" onSubmit={handlePassword}>
              <label className="settings__field" htmlFor="settings-curpw">
                <span className="settings__label">{t('settings.currentPassword')}</span>
                <input
                  id="settings-curpw"
                  type="password"
                  autoComplete="current-password"
                  value={currentPw}
                  onChange={(e) => {
                    setCurrentPw(e.target.value)
                    setPwMsg(null)
                  }}
                  required
                  disabled={isDemo}
                />
              </label>
              <label className="settings__field" htmlFor="settings-newpw">
                <span className="settings__label">{t('settings.newPassword')}</span>
                <input
                  id="settings-newpw"
                  type="password"
                  autoComplete="new-password"
                  value={newPw}
                  onChange={(e) => {
                    setNewPw(e.target.value)
                    setPwMsg(null)
                  }}
                  required
                  disabled={isDemo}
                />
              </label>
              <label className="settings__field" htmlFor="settings-confpw">
                <span className="settings__label">{t('settings.confirmPassword')}</span>
                <input
                  id="settings-confpw"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPw}
                  onChange={(e) => {
                    setConfirmPw(e.target.value)
                    setPwMsg(null)
                  }}
                  required
                  disabled={isDemo}
                />
              </label>
              {isDemo && <span className="settings__hint">{t('settings.demoPassword')}</span>}
              <button type="submit" className="btn btn--green" disabled={savingPw || isDemo}>
                {savingPw ? t('settings.updating') : t('settings.updatePassword')}
              </button>
              {pwMsg && (
                <p className="subscribe__status" role="status">
                  {pwMsg}
                </p>
              )}
            </form>
          </div>

          <div className="settings__card">
            <h3 className="settings__title">{t('settings.withdrawalPin')}</h3>
            <div className="settings__form">
              <span className="settings__hint">{t('settings.pinHint')}</span>
              <div className="settings__pref-row">
                <span className="settings__label">{t('settings.pinStatus')}</span>
                <span className={`txn__status ${pinStatus?.has_pin ? 'txn__status--completed' : 'txn__status--failed'}`}>
                  {pinStatus?.has_pin ? t('settings.pinSet') : t('settings.pinNotSet')}
                </span>
              </div>
              {pinStatus?.has_pin && (
                <span className="settings__hint">{t('withdraw.pinAttempts')}: {pinStatus.attempts_remaining}</span>
              )}
              {pinStatus?.locked_until && <span className="settings__hint">{t('withdraw.pinLocked')}</span>}
              {isDemo && <span className="settings__hint">{t('settings.pinDemo')}</span>}
              <Link to="/settings/pin" className="btn btn--green" style={{ textAlign: 'center' }}>
                {pinStatus?.has_pin ? t('settings.pinChange') : t('settings.pinCreate')}
              </Link>
              {pinError && (
                <p className="subscribe__status is-error" role="alert">
                  {pinError}
                </p>
              )}
            </div>
          </div>

          <div className="settings__card">
            <h3 className="settings__title">{t('settings.appearance')}</h3>
            <div className="settings__pref-row">
              <span className="settings__label">{t('settings.theme')}</span>
              <div className="settings__seg" role="group" aria-label={t('settings.theme')}>
                <button
                  type="button"
                  className={`settings__seg-btn${theme === 'light' ? ' is-active' : ''}`}
                  onClick={() => setThemeMode('light')}
                  aria-pressed={theme === 'light'}
                >
                  {t('settings.light')}
                </button>
                <button
                  type="button"
                  className={`settings__seg-btn${theme === 'dark' ? ' is-active' : ''}`}
                  onClick={() => setThemeMode('dark')}
                  aria-pressed={theme === 'dark'}
                >
                  {t('settings.dark')}
                </button>
              </div>
            </div>
          </div>

          <div className="settings__card">
            <h3 className="settings__title">{t('settings.language')}</h3>
            <label className="settings__field" htmlFor="settings-language">
              <span className="settings__label">{t('settings.language')}</span>
              <select
                id="settings-language"
                value={languageChoice}
                onChange={(e) => changeLanguage(e.target.value as LanguageChoice)}
              >
                {languages.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.code === 'auto' ? t('settings.auto') : item.label}
                  </option>
                ))}
              </select>
              <span className="settings__hint">{t('settings.languageHint')}</span>
            </label>
          </div>

          <div className="settings__card">
            <h3 className="settings__title">{t('currency.label')}</h3>
            <label className="settings__field" htmlFor="settings-currency">
              <span className="settings__label">{t('currency.label')}</span>
              <select
                id="settings-currency"
                value={currency}
                onChange={(e) => changeCurrency(e.target.value as Currency)}
              >
                {CURRENCIES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.code} — {item.label}
                  </option>
                ))}
              </select>
              <span className="settings__hint">
                {t('currency.rateNote')}: 1 USD = {getCurrencyInfo(currency).perUsd} {currency}
              </span>
            </label>
          </div>

          <div className="settings__card">
            <h3 className="settings__title">{t('settings.notifications')}</h3>
            <div className="settings__pref-list">
              <label className="settings__switch">
                <input
                  type="checkbox"
                  checked={prefs.emailAlerts}
                  onChange={(e) => void setPref('emailAlerts', e.target.checked)}
                />
                <span className="settings__switch-track" aria-hidden="true" />
                {t('settings.emailAlerts')}
              </label>
              <label className="settings__switch">
                <input
                  type="checkbox"
                  checked={prefs.tradeAlerts}
                  onChange={(e) => void setPref('tradeAlerts', e.target.checked)}
                />
                <span className="settings__switch-track" aria-hidden="true" />
                {t('settings.tradeAlerts')}
              </label>
              <label className="settings__switch">
                <input
                  type="checkbox"
                  checked={prefs.chatSound}
                  onChange={(e) => void setPref('chatSound', e.target.checked)}
                />
                <span className="settings__switch-track" aria-hidden="true" />
                {t('settings.chatSound')}
              </label>
              <label className="settings__switch">
                <input
                  type="checkbox"
                  checked={prefs.desktopNotifications && permission === 'granted'}
                  onChange={(e) => void setPref('desktopNotifications', e.target.checked)}
                  disabled={permission === 'unsupported' || permission === 'denied'}
                />
                <span className="settings__switch-track" aria-hidden="true" />
                {t('settings.desktopNotifications')}
              </label>
            </div>
            {(permission === 'default' || permission === 'unsupported') && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => void setPref('desktopNotifications', true)}
                disabled={permission === 'unsupported'}
              >
                {t('settings.enableDesktop')}
              </button>
            )}
            {desktopMsg && (
              <p className="subscribe__status" role="status">
                {desktopMsg}
              </p>
            )}
          </div>

          <div className="settings__card settings__card--accent">
            <h3 className="settings__title">{t('settings.membership')}</h3>
            <dl className="settings__facts">
              <div className="settings__fact">
                <dt>{t('settings.plan')}</dt>
                <dd>{user.plan || (user.isAdmin ? t('settings.platformOwner') : '—')}</dd>
              </div>
              <div className="settings__fact">
                <dt>{t('settings.status')}</dt>
                <dd>{isDemo ? t('settings.demoAccount') : t('settings.registered')}</dd>
              </div>
              <div className="settings__fact">
                <dt>{t('settings.role')}</dt>
                <dd>{user.isAdmin ? t('settings.administrator') : t('settings.member')}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}
