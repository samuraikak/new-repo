import { useState, type FormEvent } from 'react'
import { apiFetch } from '../lib/api'
import EmailInput from './EmailInput'

export default function Subscribe() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!email.trim()) return

    setStatus(null)
    try {
      const data = await apiFetch<{ message?: string }>('/api/notify/subscribe', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ email: email.trim() }),
      })
      setStatus({
        ok: true,
        message: data.message ?? 'You\u2019re subscribed. Check your inbox to confirm.',
      })
      setEmail('')
    } catch {
      setStatus({
        ok: false,
        message:
          'Something went wrong while subscribing. Please try again or email us directly.',
      })
    }
  }

  return (
    <section className="subscribe section" aria-label="Subscribe to our daily email list">
      <div className="container">
        <div className="subscribe__row">
          <div className="subscribe__info">
            <h2>Subscribe to Our Daily Email List Today</h2>
            <p>Get daily market insights, trading tips, and strategies straight to your inbox!</p>

            <form className="subscribe__form" onSubmit={onSubmit}>
              <EmailInput
                placeholder="Email"
                value={email}
                onChange={setEmail}
                required
                aria-label="Email address"
              />
              <button type="submit" className="btn btn--green">
                Subscribe →
              </button>
            </form>

            {status && (
              <p className={`subscribe__status${status.ok ? '' : ' is-error'}`} role="status">
                {status.message}
              </p>
            )}
          </div>

          <div className="subscribe__art">
            <img
              src="/assets/Z2YQbowoTRZvJNSeKMOVkWxSUKE.png"
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  )
}