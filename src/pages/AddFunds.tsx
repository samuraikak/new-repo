import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getSession } from '../lib/auth'
import { submitDeposit } from '../lib/deposit'
import { recordDeposit } from '../lib/account'
import { CRYPTO_CURRENCIES, getNetworkLabel, type CryptoCurrency } from '../lib/crypto'
import CryptoPicker from '../components/CryptoPicker'
import AmountPresets from '../components/AmountPresets'
import CurrencySelect from '../components/CurrencySelect'
import { formatFromUsd, useCurrency } from '../lib/currency'

export default function AddFunds() {
  const navigate = useNavigate()
  const [coin, setCoin] = useState<CryptoCurrency>(CRYPTO_CURRENCIES[0])
  const [networkId, setNetworkId] = useState(CRYPTO_CURRENCIES[0].networks[0].id)
  const [amount, setAmount] = useState('')
  const [currency, changeCurrency] = useCurrency()
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [copied, setCopied] = useState(false)
  const [addressOpen, setAddressOpen] = useState(false)

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [receipt, setReceipt] = useState<string | null>(null)
  const [receiptName, setReceiptName] = useState('')
  const [narration, setNarration] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const address = coin.addresses[networkId] ?? coin.addresses[coin.networks[0].id]
  const networkLabel = getNetworkLabel(coin, networkId)
  const user = getSession()
  const amountValue = parseFloat(amount) || 0

  function checkAuth() {
    if (!getSession()) navigate('/login')
  }

  function selectCoin(c: CryptoCurrency) {
    setCoin(c)
    setNetworkId(c.networks[0].id)
    setCopied(false)
    setAddressOpen(false)
  }

  async function copyAddress() {
    function fallbackCopy(value: string) {
      const el = document.createElement('textarea')
      el.value = value
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      let ok = false
      try {
        ok = document.execCommand('copy')
      } catch {
        ok = false
      }
      document.body.removeChild(el)
      return ok
    }

    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
    } catch {
      if (!fallbackCopy(address)) {
        setCopied(false)
        return
      }
      setCopied(true)
    }
    setTimeout(() => setCopied(false), 2000)
  }

  function generateAddress() {
    setCopied(false)
    setAddressOpen(true)
  }

  function closeAddress() {
    setAddressOpen(false)
  }

  function onAddFunds(e: FormEvent) {
    e.preventDefault()
    if (!amountValue || amountValue <= 0) {
      setError(true)
      setMessage('Please enter a valid amount.')
      return
    }
    setError(false)
    setMessage(null)
    setModalOpen(true)
  }

  function onReceiptChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError(true)
      setMessage('Please upload an image file (PNG, JPG, etc.).')
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setError(true)
      setMessage('The receipt image must be under 4MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setReceipt(reader.result as string)
      setReceiptName(file.name)
      setError(false)
      setMessage(null)
    }
    reader.readAsDataURL(file)
  }

  async function onConfirmProof() {
    if (!receipt) {
      setError(true)
      setMessage('Please upload a screenshot of your payment.')
      return
    }
    setError(false)
    setMessage(null)
    setSubmitting(true)

    await submitDeposit({
      user: user ? { email: user.email, name: user.name } : undefined,
      coin: coin.symbol,
      network: networkLabel,
      amount: amountValue,
      narration: narration.trim() || undefined,
      receiptDataUrl: receipt,
      timestamp: new Date().toISOString(),
    })

    if (user?.email) {
      recordDeposit(user.email, {
        amount: amountValue,
        description: `${coin.symbol} deposit${networkLabel ? ` (${networkLabel})` : ''}`,
        coin: coin.symbol,
        network: networkLabel,
        address,
        narration: narration.trim() || undefined,
      })
    }

    setSubmitting(false)
    setSuccess(true)
  }

  function closeModal() {
    setModalOpen(false)
  }

  function resetFlow() {
    setModalOpen(false)
    setReceipt(null)
    setReceiptName('')
    setNarration('')
    setSubmitting(false)
    setSuccess(false)
    setAmount('')
  }

  checkAuth()

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <h1 className="display">Add Funds</h1>
          <p className="auth__hint">Choose a cryptocurrency, select the network, and deposit to your Stock Navigators account.</p>

          <form className="auth__form" onSubmit={onAddFunds}>
            <CryptoPicker coin={coin} networkId={networkId} onCoin={selectCoin} onNetwork={setNetworkId} />

            <div className="crypto-field">
              <span className="crypto-label">Amount to deposit</span>
              <AmountPresets amount={amount} onSelect={(v) => setAmount(String(v))} />
              <input
                type="number"
                placeholder="Enter amount ($)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={0}
                step="0.01"
                required
                aria-label="Deposit amount"
              />
              {amountValue > 0 && currency !== 'USD' && (
                <p className="auth__hint">{formatFromUsd(amountValue, currency)}</p>
              )}
            </div>

            <CurrencySelect value={currency} onChange={changeCurrency} id="deposit-currency" />

            <div className="crypto-field">
              <span className="crypto-label">Deposit address</span>
              <p className="auth__hint" style={{ margin: 0 }}>Generate the {coin.symbol} ({networkLabel}) deposit address when you’re ready.</p>
              <button type="button" className="btn btn--outline" onClick={generateAddress}>Generate address</button>
            </div>

            <button type="submit" className="btn btn--green">Add Funds</button>
          </form>

          {message && !modalOpen && (
            <p className={`subscribe__status${error ? ' is-error' : ''}`} role={error ? 'alert' : 'status'}>
              {message}
            </p>
          )}

          <p className="auth__hint">
            <Link to="/transactions">View transactions</Link>
          </p>
        </div>
      </div>

      {addressOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Deposit address">
          <div className="modal">
            <button type="button" className="modal__close" aria-label="Close" onClick={closeAddress}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <h3 className="modal__title">Your deposit address</h3>
            <p className="modal__hint">Send only {coin.symbol} on the {networkLabel} network.</p>

            <div className="crypto-deposit">
              <div className="crypto-deposit__head">
                <span>Deposit address</span>
                <span className="crypto-deposit__net">{coin.symbol} • {networkLabel}</span>
              </div>
              <div className="crypto-deposit__row">
                <code className="crypto-deposit__addr">{address}</code>
                <button type="button" className="crypto-deposit__copy" onClick={copyAddress}>
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="auth__hint">
                Depositing other assets or using the wrong network may result in permanent loss.
              </p>
            </div>

            <button type="button" className="btn btn--green" onClick={closeAddress}>Done</button>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm payment">
          <div className="modal">
            {success ? (
              <>
                <button type="button" className="modal__close" aria-label="Close" onClick={resetFlow}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
                <div className="modal__success">
                  <span className="modal__success-icon">✓</span>
                  <h3>Deposit successful!</h3>
                  <p>
                    Your deposit of <strong>${amountValue.toLocaleString()}</strong> ({coin.symbol} • {networkLabel})
                    has been received and your payment proof confirmed. Your funds have been added to your account.
                  </p>
                  <button type="button" className="btn btn--green" onClick={resetFlow}>Done</button>
                </div>
              </>
            ) : (
              <>
                <button type="button" className="modal__close" aria-label="Close" onClick={closeModal}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
                <h3 className="modal__title">Confirm your payment</h3>
                <p className="modal__hint">You’re depositing {coin.symbol} — confirm you made the payment and upload proof.</p>

                <div className="modal__summary">
                  <div className="modal__summary-row">
                    <span>Amount</span>
                    <strong>${amountValue.toLocaleString()}</strong>
                  </div>
                  <div className="modal__summary-row">
                    <span>Network</span>
                    <strong>{networkLabel}</strong>
                  </div>
                  {currency !== 'USD' && (
                    <div className="modal__summary-row">
                      <span>Converted amount</span>
                      <strong>{formatFromUsd(amountValue, currency)}</strong>
                    </div>
                  )}
                  <div className="modal__summary-row">
                    <span>Address</span>
                    <code className="modal__addr">{address}</code>
                  </div>
                </div>

                <div className="modal__field">
                  <span className="crypto-label">Payment screenshot (receipt)</span>
                  <label className={`modal__upload${receipt ? ' has-image' : ''}`}>
                    <input type="file" accept="image/*" onChange={onReceiptChange} />
                    {receipt ? (
                      <>
                        <img src={receipt} alt="Uploaded payment receipt" className="modal__preview" />
                        <span className="modal__upload-name">{receiptName}</span>
                      </>
                    ) : (
                      <>
                        <span className="modal__upload-icon">↑</span>
                        <span>Click to upload your payment screenshot</span>
                      </>
                    )}
                  </label>
                </div>

                <div className="modal__field">
                  <span className="crypto-label">Transaction narration (optional)</span>
                  <textarea
                    className="modal__narration"
                    placeholder="Add a note about this deposit, e.g. transaction reference…"
                    value={narration}
                    onChange={(e) => setNarration(e.target.value)}
                    rows={3}
                  />
                </div>

                {message && (
                  <p className={`subscribe__status${error ? ' is-error' : ''}`} role={error ? 'alert' : 'status'}>
                    {message}
                  </p>
                )}

                <button
                  type="button"
                  className="btn btn--green"
                  onClick={onConfirmProof}
                  disabled={submitting}
                >
                  {submitting ? 'Submitting…' : 'Submit Payment Proof'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}