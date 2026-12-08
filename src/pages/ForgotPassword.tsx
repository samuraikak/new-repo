import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import {
  isSupabaseConfigured,
  requestSupabasePasswordReset,
} from '../lib/supabase'
import EmailInput from '../components/EmailInput'

interface ForgotResult {
  ok?: boolean
  message?: string
  reset_url?: string | null
  dev?: boolean
}

const GENERIC_MESSAGE =
  'If that email is registered, a password reset link has been sent.'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [resetUrl, setResetUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    setError(null)
    setResetUrl(null)

    let supabaseSent = false
    let supabaseError: string | null = null
    let backendResult: ForgotResult | null = null
    let backendError: string | null = null

    if (isSupabaseConfigured()) {
      try {
        await requestSupabasePasswordReset(email.trim())
        supabaseSent = true
      } catch (err) {
        supabaseError = err instanceof Error ? err.message : 'Supabase could not send the reset email.'
      }
    }

    try {
      backendResult = await apiFetch<ForgotResult>('/api/auth/forgot-password', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ email: email.trim() }),
      })
    } catch (err) {
      backendError =
        err instanceof Error ? err.message : 'Could not request a reset link. Please try again.'
    }

    if (backendResult) {
      setMessage(backendResult.message || GENERIC_MESSAGE)
      if (backendResult.reset_url) setResetUrl(backendResult.reset_url)
    } else if (supabaseSent) {
      setMessage(GENERIC_MESSAGE)
    } else {
      setError(backendError || supabaseError || 'Could not request a reset link. Please try again.')
    }

    setLoading(false)
  }

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <h1 className="display">Forgot Password</h1>
          <p className="auth__hint">Enter your account email and we&rsquo;ll send you a secure reset link.</p>

          <form className="auth__form" onSubmit={onSubmit}>
            <EmailInput
              placeholder="Email"
              value={email}
              onChange={setEmail}
              required
              aria-label="Email address"
            />
            <button type="submit" className="btn btn--green" disabled={loading}>
              {loading ? 'Sending link...' : 'Send Reset Link'}
            </button>
          </form>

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
          {resetUrl && (
            <div className="auth__dev-link" role="status">
              <span className="auth__dev-tag">Dev link</span>
              <a href={resetUrl}>{resetUrl}</a>
              <p>Email isn&rsquo;t configured, so open this link directly to reset your password.</p>
            </div>
          )}

          <p className="auth__hint">
            Remembered it? <Link to="/login">Back to Log In</Link>
          </p>
        </div>
      </div>
    </section>
  )
}
