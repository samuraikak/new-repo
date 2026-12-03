import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import PinInput from '../components/PinInput'
import { getSession, isDemoSession } from '../lib/auth'
import { t } from '../lib/i18n'
import { errorMessage, fetchWithdrawalPinStatus, setWithdrawalPin, type PinStatus } from '../lib/withdrawalPin'

export default function SetPin() {
  const navigate = useNavigate()
  const user = getSession()
  const isDemo = isDemoSession()
  const [status, setStatus] = useState<PinStatus | null>(null)
  const [step, setStep] = useState<'create' | 'confirm'>('create')
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetchWithdrawalPinStatus().then((s) => { if (!cancelled) setStatus(s) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  if (!user) return <Navigate to="/login" replace />

  const onConfirm = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!/^\d{4}$/.test(pin)) { setError(t('withdraw.pinInvalid')); return }
    if (confirm !== pin) { setError(t('withdraw.pinMismatch')); return }
    setSaving(true)
    try {
      await setWithdrawalPin(pin)
      navigate('/settings', { replace: true })
    } catch (err) {
      setError(errorMessage(err, t('settings.pinUpdateFailed')))
    } finally {
      setSaving(false)
    }
  }

  const setActivePin = (value: string) => {
    setError(null)
    if (step === 'create') {
      setPin(value)
      if (value.length === 4) setStep('confirm')
    } else {
      setConfirm(value)
    }
  }

  return (
    <section className="page section">
      <div className="container pin-page">
        <div className="auth__card pin-page__card">
          <p className="pin-page__step">{step === 'create' ? t('settings.pinStepCreate') : t('settings.pinStepConfirm')}</p>
          <h1 className="display">{t('settings.withdrawalPin')}</h1>
          <p className="auth__hint">
            {step === 'create'
              ? t('settings.pinHint')
              : t('settings.pinConfirmHint')}
          </p>

          {status?.has_pin && step === 'create' && (
            <p className="auth__hint">{t('settings.pinSet')}</p>
          )}

          {step === 'confirm' ? (
            <form className="auth__form" onSubmit={onConfirm}>
              <PinInput
                id="confirm-pin"
                label={t('settings.pinConfirm')}
                value={confirm}
                onChange={setActivePin}
                autoFocus
                hideLabel
              />
              {error && <p className="subscribe__status is-error" role="alert">{error}</p>}
              <div className="pin-page__actions">
                <button type="button" className="btn btn--ghost" onClick={() => { setStep('create'); setConfirm(''); setError(null) }}>
                  {t('settings.pinBack')}
                </button>
                <button type="submit" className="btn btn--green" disabled={saving || confirm.length !== 4}>
                  {saving ? t('settings.updating') : t('settings.save')}
                </button>
              </div>
            </form>
          ) : (
            <div className="auth__form">
              <PinInput
                id="create-pin"
                label={t('settings.pinNew')}
                value={pin}
                onChange={setActivePin}
                autoFocus
                hideLabel
              />
              {error && <p className="subscribe__status is-error" role="alert">{error}</p>}
              <div className="pin-page__actions">
                <Link to="/settings" className="btn btn--ghost">{t('settings.pinCancel')}</Link>
                <button type="button" className="btn btn--green" onClick={() => pin.length === 4 ? setStep('confirm') : setError(t('withdraw.pinInvalid'))}>
                  {t('settings.pinContinue')}
                </button>
              </div>
            </div>
          )}

          {isDemo && <p className="auth__hint" style={{ marginTop: 16 }}>{t('settings.pinDemo')}</p>}
        </div>
      </div>
    </section>
  )
}