import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { demoAccounts } from '../data'
import { useApiStatus } from '../lib/api'
import { reportAuthEvent } from '../lib/notify'
import {
  isServerError,
  loginWithBackend,
  signInDemoAccount,
} from '../lib/auth'
import ProBadge from '../components/ProBadge'
import EmailInput from '../components/EmailInput'

export default function Login() {
  const navigate = useNavigate()
  const api = useApiStatus()
  const offline = api === 'offline'
  const allowDemo = import.meta.env.DEV || import.meta.env.VITE_ALLOW_DEMO === 'true'
  const demoMode = allowDemo && offline
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()

    if (offline) {
      if (!allowDemo) {
        setError(true)
        setMessage('Sign-in is unavailable right now. Please try again.')
        return
      }
      const user = signInDemoAccount(email, password)
      if (!user) {
        setError(true)
        setMessage('Invalid email or password. Try one of the demo accounts below.')
        return
      }
      reportAuthEvent('login', { email: user.email, name: user.name, plan: user.plan })
      setError(false)
      setMessage(`Welcome back, ${user.name.split(' ')[0]}! Redirecting...`)
      setTimeout(() => navigate('/overview'), 700)
      return
    }

    setLoading(true)
    setMessage(null)

    try {
      const { user } = await loginWithBackend(email, password)
      reportAuthEvent('login', { email: user.email, name: user.name, plan: user.plan })
      setError(false)
      setMessage(`Welcome back, ${user.name.split(' ')[0]}! Redirecting...`)
      setTimeout(() => navigate('/overview'), 400)
    } catch (err) {
      if (isServerError(err)) {
        setError(true)
        setMessage(err instanceof Error ? err.message : 'Invalid email or password.')
        return
      }
      if (!allowDemo) {
        setError(true)
        setMessage(err instanceof Error ? err.message : 'Sign-in failed. Please try again.')
        return
      }
      const user = signInDemoAccount(email, password)
      if (!user) {
        setError(true)
        setMessage('Could not reach the server and no demo account matched. Please try again.')
        return
      }
      reportAuthEvent('login', { email: user.email, name: user.name, plan: user.plan })
      setError(false)
      setMessage(`Welcome back, ${user.name.split(' ')[0]}! Redirecting...`)
      setTimeout(() => navigate('/overview'), 700)
    } finally {
      setLoading(false)
    }
  }

  function fillDemo(d: (typeof demoAccounts)[number]) {
    setEmail(d.email)
    setPassword(d.password)
    setMessage(null)
    setError(false)
    if (demoMode) {
      const user = signInDemoAccount(d.email, d.password)
      if (user) {
        reportAuthEvent('login', { email: user.email, name: user.name, plan: user.plan })
        navigate('/overview')
      }
    }
  }

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <ProBadge />
          <h1 className="display">Log In</h1>
          <p className="auth__hint">Welcome back to Stock Navigators Pro.</p>

          {demoMode && (
            <p className="subscribe__status" role="status">
              API is offline — demo accounts give instant access.
            </p>
          )}

          <form className="auth__form" onSubmit={onSubmit}>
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
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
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
              {loading ? 'Logging in...' : demoMode ? 'Log In (Demo)' : 'Log In'}
            </button>
          </form>

          <p className="auth__hint auth__forgot">
            <Link to="/forgot-password">Forgot password?</Link>
          </p>

          {message && (
            <p
              className={`subscribe__status${error ? ' is-error' : ''}`}
              role={error ? 'alert' : 'status'}
            >
              {message}
            </p>
          )}

          {allowDemo && (
            <div className="auth__demo">
              <p className="auth__demo-title">Demo accounts — click to enter instantly</p>
              {demoAccounts.map((d) => (
                <button
                  type="button"
                  key={d.email}
                  className="auth__demo-row"
                  onClick={() => fillDemo(d)}
                >
                  <span>{d.name}</span>
                  <span className="auth__demo-creds">
                    {d.email} · {d.password}
                  </span>
                </button>
              ))}
            </div>
          )}

          <p className="auth__hint">
            Don&rsquo;t have an account? <Link to="/register">Get Started</Link>
          </p>

          <div className="auth__admin-link">
            <Link to="/admin/login">Admin login</Link>
          </div>
        </div>
      </div>
    </section>
  )
}