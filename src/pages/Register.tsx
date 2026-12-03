import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApiStatus } from '../lib/api'
import { reportAuthEvent } from '../lib/notify'
import { isServerError, registerWithBackend, registerWithDemo } from '../lib/auth'
import ProBadge from '../components/ProBadge'
import EmailInput from '../components/EmailInput'

export default function Register() {
  const navigate = useNavigate()
  const api = useApiStatus()
  const offline = api === 'offline'
  const demoMode = offline
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 6) {
      setError(true)
      setMessage('Password must be at least 6 characters.')
      return
    }

    if (offline) {
      const user = registerWithDemo(name, email, password)
      if (!user) {
        setError(true)
        setMessage('An account with that email already exists. Try logging in instead.')
        return
      }
      reportAuthEvent('signup', { email: user.email, name: user.name, plan: user.plan })
      setError(false)
      setMessage(`Welcome aboard, ${user.name.split(' ')[0]}! Redirecting…`)
      setTimeout(() => navigate('/overview'), 700)
      return
    }

    setLoading(true)
    setMessage(null)

    try {
      const { user } = await registerWithBackend(name, email, password)
      reportAuthEvent('signup', { email: user.email, name: user.name, plan: user.plan })
      setError(false)
      setMessage(`Welcome aboard, ${user.name.split(' ')[0] || 'trader'}! Redirecting…`)
      setTimeout(() => navigate('/overview'), 500)
    } catch (err) {
      if (isServerError(err)) {
        setError(true)
        setMessage(err instanceof Error ? err.message : 'Unable to create account. Please try again.')
        return
      }
      const user = registerWithDemo(name, email, password)
      if (!user) {
        setError(true)
        setMessage('Could not reach the server. Please try again or check your connection.')
        return
      }
      reportAuthEvent('signup', { email: user.email, name: user.name, plan: user.plan })
      setError(false)
      setMessage(`Welcome aboard, ${user.name.split(' ')[0]}! Redirecting…`)
      setTimeout(() => navigate('/overview'), 700)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <ProBadge />
          <h1 className="display">Get Started</h1>
          <p className="auth__hint">Create your Stock Navigators Pro account and begin your 25-years-of-experience journey.</p>

          {demoMode && (
            <p className="subscribe__status" role="status">
              API is offline — accounts will be stored locally in demo mode.
            </p>
          )}

          <form className="auth__form" onSubmit={onSubmit}>
            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              aria-label="Full name"
            />
            <EmailInput
              placeholder="Email"
              value={email}
              onChange={setEmail}
              required
              aria-label="Email address"
            />
            <div className="auth__pwd">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password (min 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                aria-label="Password"
              />
              <button
                type="button"
                className="auth__pwd-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((s) => !s)}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M1 1l22 22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                )}
              </button>
            </div>
            <button type="submit" className="btn btn--green" disabled={loading}>
              {loading ? 'Creating account...' : 'Create Account'}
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
            Already registered? <Link to="/login">Log In</Link>
          </p>
        </div>
      </div>
    </section>
  )
}