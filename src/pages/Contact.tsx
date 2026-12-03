import { useState, type FormEvent } from 'react'
import EmailInput from '../components/EmailInput'

export default function Contact() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState<string | null>(null)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSent(`Thanks, ${name.trim().split(' ')[0] || 'trader'}! Your message has been received and we'll get back to you soon.`)
    setName('')
    setEmail('')
    setMessage('')
  }

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <h1 className="display">Contact Us</h1>
          <p className="auth__hint">
            Questions about the course, the strategy, or your account? Send us a message.
          </p>

          <form className="auth__form" onSubmit={onSubmit}>
            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              aria-label="Your name"
            />
            <EmailInput
              placeholder="Email"
              value={email}
              onChange={setEmail}
              required
              aria-label="Your email"
            />
            <textarea
              placeholder="Your message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              rows={5}
              aria-label="Your message"
            />
            <button type="submit" className="btn btn--green">
              Send Message
            </button>
          </form>

          {sent && (
            <p className="subscribe__status" role="status">
              {sent}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}