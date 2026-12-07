import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import PinInput from '../components/PinInput'
import { getSession, isDemoSession } from '../lib/auth'
import { recordWithdrawal } from '../lib/account'
import { t } from '../lib/i18n'
import {
  errorMessage,
  fetchWithdrawalPinStatus,
  isFrozenError,
  submitWithdrawal,
  verifyWithdrawalPin,
  type PinStatus,
} from '../lib/withdrawalPin'
import { PENDING_WITHDRAWAL_KEY, type PendingWithdrawal } from './Withdraw'

function readPending(): PendingWithdrawal | null {
  try {
    const raw = sessionStorage.getItem(PENDING_WITHDRAWAL_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PendingWithdrawal
    if (!parsed || typeof parsed.amount !== 'number' || !parsed.method) return null
    return parsed
  } catch {
    return null
  }
}

export default function WithdrawPin() {
  const navigate = useNavigate()
  const user = getSession()
  const isDemo = isDemoSession()
  const [pending] = useState<PendingWithdrawal | null>(() => readPending())
  const [status, setStatus] = useState<PinStatus | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [frozen, setFrozen] = useState(false)

  useEffect(() => {
    if (!user?.email) return
    let cancelled = false
    void fetchWithdrawalPinStatus()
      .then((s) => {
        if (cancelled) return
        setStatus(s)
        if (s.locked_until) setFrozen(true)
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(errorMessage(err, t('withdraw.pinLoadFailed')))
      })
    return () => { cancelled = true }
  }, [user?.email])

  if (!user) return <Navigate to="/login" replace />
  if (!pending) return <Navigate to="/withdraw" replace />

  const dispatchFrozen = (reason?: string | null) => {
    setFrozen(true)
    window.dispatchEvent(new CustomEvent('sn-account-frozen', {
      detail: { reason: reason ?? user.frozenReason ?? null },
    }))
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting || frozen) return
    setError(null)

    if (!/^\d{4}$/.test(pin)) {
      setError(t('withdraw.pinInvalid'))
      return
    }
    if (!status) {
      setError(loadError ?? t('withdraw.pinLoadFailed'))
      return
    }
    if (!status.has_pin) {
      setError(t('withdraw.pinMissing'))
      return
    }

    setSubmitting(true)
    try {
      if (isDemo) {
        const verified = await verifyWithdrawalPin(pin)
        setStatus((prev) => prev ? { ...prev, has_pin: true, attempts_remaining: verified.attempts_remaining } : prev)
        const result = recordWithdrawal(user.email, {
          amount: pending.amount,
          method: pending.method,
          coin: pending.coin,
          network: pending.network,
          address: pending.address,
          cashRecipient: pending.cashRecipient,
          cashPhone: pending.cashPhone,
          cashAddress: pending.cashAddress,
          cashCountry: pending.cashCountry,
          cashNote: pending.cashNote,
          description: pending.description,
        })
        if (!result.ok) {
          setError(result.reason === 'insufficient' ? 'Insufficient balance.' : 'Invalid withdrawal amount.')
          return
        }
      } else {
        const serverTx = await submitWithdrawal({
          amount: pending.amount,
          pin,
          method: pending.method,
          coin: pending.coin ?? null,
          network: pending.network ?? null,
          address: pending.address ?? null,
          cash_recipient: pending.cashRecipient ?? null,
          cash_phone: pending.cashPhone ?? null,
          cash_address: pending.cashAddress ?? null,
          cash_country: pending.cashCountry ?? null,
          cash_note: pending.cashNote ?? null,
          description: pending.description,
        })
        recordWithdrawal(user.email, {
          amount: pending.amount,
          method: pending.method,
          coin: pending.coin,
          network: pending.network,
          address: pending.address,
          cashRecipient: pending.cashRecipient,
          cashPhone: pending.cashPhone,
          cashAddress: pending.cashAddress,
          cashCountry: pending.cashCountry,
          cashNote: pending.cashNote,
          description: pending.description,
          serverTx,
        })
      }

      try { sessionStorage.removeItem(PENDING_WITHDRAWAL_KEY) } catch { /* ignore */ }
      navigate('/withdraw', { replace: true, state: { withdrawalReceipt: pending.receipt } })
    } catch (err) {
      if (isFrozenError(err)) {
        dispatchFrozen()
        return
      }
      setError(errorMessage(err, t('withdraw.withdrawFailed')))
      setPin('')
      try {
        const next = await fetchWithdrawalPinStatus()
        setStatus(next)
        if (next.locked_until) dispatchFrozen()
      } catch {
        /* keep existing status */
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="page section">
      <div className="container pin-page">
        <div className="auth__card pin-page__card">
          <p className="pin-page__step">{t('withdraw.pinPageTitle')}</p>
          <h1 className="display">{t('withdraw.pinVerifyTitle')}</h1>
          <p className="auth__hint">{t('withdraw.pinPageHint')}</p>

          <div className="modal__summary" style={{ marginBottom: 20, textAlign: 'left' }}>
            <div className="modal__summary-row">
              <span>Amount</span>
              <strong>{pending.receipt.amount}</strong>
            </div>
            <div className="modal__summary-row">
              <span>Method</span>
              <strong>{pending.method}</strong>
            </div>
          </div>

          {!frozen ? (
            <form className="auth__form" onSubmit={onSubmit}>
              <PinInput
                id="withdraw-pin"
                label={t('withdraw.pinLabel')}
                value={pin}
                onChange={(v) => { setPin(v); setError(null) }}
                autoFocus
                hideLabel
                disabled={submitting || !status?.has_pin}
              />

              {status?.has_pin && (
                <p className="auth__hint">
                  {t('withdraw.pinAttempts')}: <strong>{status.attempts_remaining}</strong>
                </p>
              )}

              {!status?.has_pin && status && (
                <p className="subscribe__status is-error" role="alert">
                  {t('withdraw.pinMissing')}{' '}
                  <Link to="/settings/pin" style={{ textDecoration: 'underline' }}>Set PIN</Link>
                </p>
              )}

              {loadError && <p className="subscribe__status is-error" role="alert">{loadError}</p>}
              {error && <p className="subscribe__status is-error" role="alert">{error}</p>}

              <div className="pin-page__actions">
                <Link to="/withdraw" className="btn btn--ghost">{t('settings.pinCancel')}</Link>
                <button
                  type="submit"
                  className="btn btn--green"
                  disabled={submitting || !status?.has_pin || pin.length !== 4}
                >
                  {submitting ? t('withdraw.submitting') : 'Confirm Withdrawal'}
                </button>
              </div>
            </form>
          ) : (
            <div className="frozen-pin-notice" role="alert" aria-live="assertive">
              <div className="frozen-modal__icon frozen-pin-notice__icon" aria-hidden="true">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
                  <path d="M12 3 2.7 19.5h18.6L12 3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  <path className="frozen-modal__mark" d="M12 9v5M12 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>
              <h2 className="frozen-pin-notice__title">{t('frozen.title')}</h2>
              <p className="frozen-pin-notice__text">{t('frozen.sub')}</p>
              <div className="pin-page__actions">
                <button
                  type="button"
                  className="btn btn--green"
                  onClick={() => window.dispatchEvent(new CustomEvent('sn-open-chat'))}
                >
                  {t('frozen.support')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
