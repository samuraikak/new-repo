import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useApiStatus } from '../lib/api'
import { adminLoginWithPin } from '../lib/auth'
import { isAdminEmail, isAdminSession } from '../lib/admin'
import { getSession } from '../lib/auth'
import EmailInput from '../components/EmailInput'

export default function AdminLogin() {
  const navigate = useNavigate()
  const api = useApiStatus()
  const session = getSession()

  const [email, setEmail] = useState('')
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(false)

  if (isAdminSession(session)) return <Navigate to="/admin" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()

    if (!isAdminEmail(email)) {
      setError(true)
      setMessage('Access restricted. This console is private to the platform owner.')
      return
    }

    if (api === 'offline') {
      setError(true)
      setMessage('The API is offline, so the admin console is unavailable right now. Start the Python API and try again.')
      return
    }

    setLoading(true)
    setMessage(null)
    try {
      const { user } = await adminLoginWithPin(email, pin)
      if (!user.isAdmin) {
        setError(true)
        setMessage('This email is not registered as an administrator. Only the platform owner can sign in here.')
        return
      }
      setError(false)
      setMessage(`Welcome back. Opening the admin console...`)
      setTimeout(() => navigate('/admin', { replace: true }), 400)
    } catch (err) {
      setError(true)
      setMessage(err instanceof Error ? err.message : 'Sign-in failed. Check your PIN and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <div className="pro-badge">Admin Console</div>
          <h1 className="display">Owner Sign In</h1>
          <p className="auth__hint">Restricted area — enter your owner email and the admin PIN.</p>

          <form className="auth__form" onSubmit={onSubmit}>
            <EmailInput
              placeholder="Owner email"
              value={email}
              onChange={setEmail}
              required
              aria-label="Owner email address"
            />
            <input
              type="password"
              placeholder="Admin PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              required
              autoComplete="off"
              aria-label="Admin PIN"
            />
            <button type="submit" className="btn btn--green" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {message && (
            <p
              className={`subscribe__status${error ? ' is-error' : ''}`}
              role={error ? 'alert' : 'status'}
            >
              {message}
            </p>
          )}

          <p className="auth__hint">
            The admin PIN is set on the server (<code>ADMIN_PIN</code> in <code>backend/.env</code>).
          </p>
          <p className="auth__hint">
            <Link to="/login">Regular member login</Link>
          </p>
        </div>
      </div>
    </section>
  )
}