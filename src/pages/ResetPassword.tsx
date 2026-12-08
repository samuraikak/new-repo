import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import {
  isSupabaseConfigured,
  onSupabaseAuthChange,
  restoreSupabaseRecoverySession,
  signOutSupabase,
  supabaseHashError,
  updateSupabasePassword,
} from '../lib/supabase'

const MIN_PASSWORD = 6

export default function ResetPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(isSupabaseConfigured())
  const [supabaseReady, setSupabaseReady] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(() => supabaseHashError())

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return
    }

    let active = true

    function detect(sessionFound: boolean) {
      if (!active || !sessionFound) return
      setSupabaseReady(true)
      setLinkError(null)
      setChecking(false)
      if (typeof window !== 'undefined' && window.location.hash) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
      }
    }

    void restoreSupabaseRecoverySession()
      .then((session) => detect(Boolean(session)))
      .finally(() => {
        if (active) setChecking(false)
      })

    const unsubscribe = onSupabaseAuthChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        detect(true)
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabaseReady && !token) {
      setError('Missing reset token. Use the link from your reset email.')
      return
    }
    if (password.length < MIN_PASSWORD) {
      setError(`Password must be at least ${MIN_PASSWORD} characters.`)
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    setMessage(null)
    setError(null)

    try {
      if (supabaseReady) {
        const session = await updateSupabasePassword(password)
        try {
          const data = await apiFetch<{ ok?: boolean; message?: string }>(
            '/api/auth/reset-password-supabase',
            {
              method: 'POST',
              auth: false,
              body: JSON.stringify({
                access_token: session.access_token,
                new_password: password,
              }),
            },
          )
          await signOutSupabase()
          setMessage(data.message || 'Password updated. Redirecting to sign in...')
          window.setTimeout(() => navigate('/login'), 1400)
        } catch (syncErr) {
          setError(
            syncErr instanceof Error
              ? `Your recovery password was updated, but it could not be synced to your login: ${syncErr.message}`
              : 'Your recovery password was updated, but it could not be synced to your login. Please try again.',
          )
        }
        return
      }

      const data = await apiFetch<{ ok?: boolean; message?: string }>('/api/auth/reset-password', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ token, new_password: password }),
      })
      setMessage(data.message || 'Password updated. Redirecting to sign in...')
      window.setTimeout(() => navigate('/login'), 1400)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const toggle = (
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
  )

  const hasResetLink = checking || supabaseReady || Boolean(token)

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <h1 className="display">Reset Password</h1>
          <p className="auth__hint">Choose a new password for your account.</p>

          {checking ? (
            <p className="subscribe__status" role="status">
              Verifying your secure reset link...
            </p>
          ) : !hasResetLink ? (
            <p className="subscribe__status is-error" role="alert">
              {linkError || 'This link is missing its reset token. Request a new one below.'}
            </p>
          ) : (
            <form className="auth__form" onSubmit={onSubmit}>
              {supabaseReady && (
                <p className="subscribe__status" role="status">
                  Secure Supabase recovery verified. Set your new password below.
                </p>
              )}
              <div className="auth__pwd">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="New password (min 6 characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={MIN_PASSWORD}
                  required
                  aria-label="New password"
                />
                {toggle}
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Confirm new password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                minLength={MIN_PASSWORD}
                required
                aria-label="Confirm new password"
              />
              <button type="submit" className="btn btn--green" disabled={loading}>
                {loading ? 'Saving...' : 'Update Password'}
              </button>
            </form>
          )}

          {message && (
            <p className="subscribe__status" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="subscribe__status is-error" role="alert">
              {error}
            </p>
          )}

          <p className="auth__hint">
            <Link to="/forgot-password">Request a new link</Link> &middot; <Link to="/login">Back to Log In</Link>
          </p>
        </div>
      </div>
    </section>
  )
}
