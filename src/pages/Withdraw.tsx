import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getSession } from '../lib/auth'
import { useAccount, type WithdrawalMethod } from '../lib/account'
import { CRYPTO_CURRENCIES, getNetworkLabel, type CryptoCurrency } from '../lib/crypto'
import AmountPresets from '../components/AmountPresets'
import CryptoPicker from '../components/CryptoPicker'
import CurrencySelect from '../components/CurrencySelect'
import { COUNTRIES, DEFAULT_COUNTRY } from '../lib/countries'
import { formatFromUsd, useCurrency } from '../lib/currency'

export interface PendingWithdrawal {
  amount: number
  method: WithdrawalMethod
  coin?: string
  network?: string
  address?: string
  cashRecipient?: string
  cashPhone?: string
  cashAddress?: string
  cashCountry?: string
  cashNote?: string
  description: string
  receipt: {
    amount: string
    method: WithdrawalMethod
    rows: { label: string; value: string }[]
  }
}

export const PENDING_WITHDRAWAL_KEY = 'sn_pending_withdrawal'

interface ReceiptRow {
  label: string
  value: string
}

interface WithdrawalReceipt {
  amount: string
  method: WithdrawalMethod
  rows: ReceiptRow[]
}

const MODAL_EXIT_MS = 180

export default function Withdraw() {
  const navigate = useNavigate()
  const location = useLocation()
  const [method, setMethod] = useState<WithdrawalMethod>('Crypto')
  const [coin, setCoin] = useState<CryptoCurrency>(CRYPTO_CURRENCIES[0])
  const [networkId, setNetworkId] = useState(CRYPTO_CURRENCIES[0].networks[0].id)
  const [amount, setAmount] = useState('')
  const [withdrawAddress, setWithdrawAddress] = useState('')
  const [cashRecipient, setCashRecipient] = useState('')
  const [cashPhone, setCashPhone] = useState('')
  const [cashAddress, setCashAddress] = useState('')
  const [cashCountry, setCashCountry] = useState(DEFAULT_COUNTRY)
  const [cashNote, setCashNote] = useState('')
  const [currency, changeCurrency] = useCurrency()
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null)
  const [closingReceipt, setClosingReceipt] = useState(false)

  const closeTimer = useRef<number | null>(null)
  const closeStarted = useRef(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  const networkLabel = getNetworkLabel(coin, networkId)
  const user = getSession()
  const account = useAccount(user?.email)

  useEffect(() => {
    if (!getSession()) navigate('/login')
  }, [navigate])

  const receiptHandled = useRef(false)
  useEffect(() => {
    const state = location.state as { withdrawalReceipt?: WithdrawalReceipt } | null
    if (!state?.withdrawalReceipt || receiptHandled.current) return
    receiptHandled.current = true
    setReceipt(state.withdrawalReceipt)
    navigate(location.pathname, { replace: true, state: {} })
  }, [location, navigate])

  const closeReceipt = useCallback(() => {
    if (closeStarted.current) return
    closeStarted.current = true
    setClosingReceipt(true)
    closeTimer.current = window.setTimeout(() => {
      setReceipt(null)
      setClosingReceipt(false)
      closeStarted.current = false
      closeTimer.current = null
    }, MODAL_EXIT_MS)
  }, [])

  useEffect(() => {
    if (!receipt) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeReceipt()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [receipt, closeReceipt])

  useEffect(() => {
    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    }
  }, [])

  function selectCoin(c: CryptoCurrency) {
    setCoin(c)
    setNetworkId(c.networks[0].id)
  }

  function goToDashboard() {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    closeTimer.current = null
    closeStarted.current = false
    navigate('/overview', { replace: true })
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const value = parseFloat(amount)
    if (!value || value <= 0) {
      setError(true)
      setMessage('Please enter a valid amount.')
      return
    }

    const byMail = method === 'Cash Mailing'
    if (!byMail && !withdrawAddress.trim()) {
      setError(true)
      setMessage('Please enter a valid withdrawal address.')
      return
    }
    if (byMail && !cashRecipient.trim()) {
      setError(true)
      setMessage('Please enter the recipient’s full name.')
      return
    }
    if (byMail && cashPhone.replace(/\D/g, '').length < 7) {
      setError(true)
      setMessage('Please enter a valid phone number for the recipient.')
      return
    }
    if (byMail && !cashAddress.trim()) {
      setError(true)
      setMessage('Please enter the full mailing address.')
      return
    }
    if (byMail && !cashCountry) {
      setError(true)
      setMessage('Please select the destination country.')
      return
    }
    if (!user?.email) {
      setError(true)
      setMessage('You must be logged in to withdraw funds.')
      return
    }
    if (value > account.balance) {
      setError(true)
      setMessage(`Insufficient balance. Your available balance is $${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`)
      return
    }

    const pending: PendingWithdrawal = {
      amount: value,
      method,
      coin: byMail ? undefined : coin.symbol,
      network: byMail ? undefined : networkLabel,
      address: byMail ? undefined : withdrawAddress.trim(),
      cashRecipient: byMail ? cashRecipient.trim() : undefined,
      cashPhone: byMail ? cashPhone.trim() : undefined,
      cashAddress: byMail ? cashAddress.trim() : undefined,
      cashCountry: byMail ? cashCountry : undefined,
      cashNote: byMail ? cashNote.trim() : undefined,
      description: byMail
        ? `Cash mailing withdrawal to ${cashRecipient.trim()}`
        : `${coin.symbol} withdrawal${networkLabel ? ` (${networkLabel})` : ''}`,
      receipt: {
        amount: `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        method,
        rows: byMail
          ? [
              { label: 'Recipient', value: cashRecipient.trim() },
              { label: 'Phone', value: cashPhone.trim() },
              { label: 'Country', value: cashCountry },
              { label: 'Mailing address', value: cashAddress.trim() },
              ...(cashNote.trim() ? [{ label: 'Delivery note', value: cashNote.trim() }] : []),
              ...(currency !== 'USD' ? [{ label: 'Converted amount', value: formatFromUsd(value, currency) }] : []),
            ]
          : [
              { label: 'Asset', value: coin.symbol },
              { label: 'Network', value: networkLabel },
              { label: 'Address', value: withdrawAddress.trim() },
              ...(currency !== 'USD' ? [{ label: 'Converted amount', value: formatFromUsd(value, currency) }] : []),
            ],
      },
    }

    try {
      sessionStorage.setItem(PENDING_WITHDRAWAL_KEY, JSON.stringify(pending))
    } catch {
      setError(true)
      setMessage('Could not continue to PIN verification. Please try again.')
      return
    }
    setError(false)
    setMessage(null)
    navigate('/withdraw/pin')
  }

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <h1 className="display">Withdraw Funds</h1>
          <p className="auth__hint">Choose how you want to receive your funds and enter the required details.</p>

          <form className="auth__form" onSubmit={onSubmit}>
            <div className="crypto-field">
              <span className="crypto-label">Withdrawal method</span>
              <div className="crypto-pick__netlist" role="group" aria-label="Withdrawal method">
                <button
                  type="button"
                  className={`net-chip${method === 'Crypto' ? ' is-active' : ''}`}
                  aria-pressed={method === 'Crypto'}
                  onClick={() => setMethod('Crypto')}
                >
                  Cryptocurrency
                </button>
                <button
                  type="button"
                  className={`net-chip${method === 'Cash Mailing' ? ' is-active' : ''}`}
                  aria-pressed={method === 'Cash Mailing'}
                  onClick={() => setMethod('Cash Mailing')}
                >
                  Cash mailing
                </button>
              </div>
            </div>

            <div className="crypto-field">
              <span className="crypto-label">Amount to withdraw</span>
              <p className="auth__hint">
                Available balance: <strong>${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
              </p>
              <AmountPresets amount={amount} onSelect={(v) => setAmount(String(v))} />
              <input
                type="number"
                placeholder="Enter amount ($)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={0}
                step="0.01"
                required
                aria-label="Withdrawal amount"
              />
              {parseFloat(amount) > 0 && currency !== 'USD' && (
                <p className="auth__hint">
                  {formatFromUsd(parseFloat(amount), currency)}
                </p>
              )}
            </div>

            <CurrencySelect value={currency} onChange={changeCurrency} id="withdraw-currency" />

            {method === 'Crypto' ? (
              <>
                <CryptoPicker coin={coin} networkId={networkId} onCoin={selectCoin} onNetwork={setNetworkId} />

                <div className="crypto-field">
                  <span className="crypto-label">Withdrawal address</span>
                  <input
                    type="text"
                    placeholder={`Enter your ${coin.symbol} address`}
                    value={withdrawAddress}
                    onChange={(e) => setWithdrawAddress(e.target.value)}
                    required
                    aria-label="Withdrawal address"
                  />
                  <p className="auth__hint">
                    Make sure this is a {coin.symbol} address on the {networkLabel} network. Incorrect addresses may result in permanent loss of funds.
                  </p>
                </div>
              </>
            ) : (
              <div className="crypto-field">
                <span className="crypto-label">Cash mailing details</span>
                <input
                  type="text"
                  placeholder="Recipient full name"
                  value={cashRecipient}
                  onChange={(e) => setCashRecipient(e.target.value)}
                  maxLength={100}
                  required
                  aria-label="Recipient full name"
                />
                <input
                  type="tel"
                  placeholder="Recipient phone number"
                  value={cashPhone}
                  onChange={(e) => setCashPhone(e.target.value)}
                  maxLength={64}
                  required
                  aria-label="Recipient phone number"
                />
                <select
                  value={cashCountry}
                  onChange={(e) => setCashCountry(e.target.value)}
                  required
                  aria-label="Country"
                >
                  {COUNTRIES.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
                <textarea
                  className="withdraw__textarea"
                  rows={3}
                  placeholder="Full mailing address (street, city, state/province, postal code)"
                  value={cashAddress}
                  onChange={(e) => setCashAddress(e.target.value)}
                  maxLength={5000}
                  required
                  aria-label="Full mailing address"
                />
                <textarea
                  className="withdraw__textarea"
                  rows={2}
                  placeholder="Delivery note (optional)"
                  value={cashNote}
                  onChange={(e) => setCashNote(e.target.value)}
                  maxLength={255}
                  aria-label="Delivery note"
                />
                <p className="auth__hint">
                  Use the recipient’s legal name and a complete address. Cash is sent by mail after your request is reviewed.
                </p>
              </div>
            )}

            <button type="submit" className="btn btn--green">
              Continue
            </button>
          </form>

          {message && (
            <p className={`subscribe__status${error ? ' is-error' : ''}`} role={error ? 'alert' : 'status'}>
              {message}
            </p>
          )}

          <p className="auth__hint">
            <Link to="/transactions">View transactions</Link>
          </p>
        </div>
      </div>

      {receipt && (
        <div
          className={`modal-backdrop${closingReceipt ? ' is-closing' : ''}`}
          onMouseDown={closeReceipt}
        >
          <div
            ref={dialogRef}
            className="modal withdraw-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdraw-status-title"
            tabIndex={-1}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal__close"
              aria-label="Close"
              onClick={closeReceipt}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>

            <div className="withdraw-status__icon" aria-hidden="true">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
                <path className="withdraw-status__check" d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <h3 id="withdraw-status-title" className="modal__title">Withdrawal submitted</h3>
            <p className="modal__hint">
              Status: <strong className="withdraw-status__badge">Pending review</strong> — an admin will review and set the final status.
            </p>

            <div className="modal__summary">
              <div className="modal__summary-row">
                <span>Amount</span>
                <strong>{receipt.amount}</strong>
              </div>
              <div className="modal__summary-row">
                <span>Method</span>
                <strong>{receipt.method}</strong>
              </div>
              {receipt.rows.map((row) => (
                <div
                  key={row.label}
                  className={`modal__summary-row${row.label === 'Mailing address' || row.label === 'Address' ? ' modal__summary-row--addr' : ''}`}
                >
                  <span>{row.label}</span>
                  <strong className={row.label === 'Mailing address' || row.label === 'Address' ? 'modal__addr' : undefined}>
                    {row.value}
                  </strong>
                </div>
              ))}
            </div>

            <div className="withdraw-modal__actions">
              <button type="button" className="btn btn--ghost" onClick={closeReceipt}>Exit</button>
              <button type="button" className="btn btn--green" onClick={goToDashboard}>Back to dashboard</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
