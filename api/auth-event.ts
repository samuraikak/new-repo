import { Resend } from 'resend'

interface AuthEventBody {
  event: 'signup' | 'login'
  email: string
  name?: string
  plan?: string | null
  timestamp?: string
}

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? process.env.RESEND_TO_EMAIL ?? 'you@example.com'

function buildHtml(i: AuthEventBody): string {
  const label = i.event === 'signup' ? 'New account created' : 'User signed in'
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 8px">🔔 ${label}</h2>
    <p style="color:#333">A user just ${i.event === 'signup' ? 'signed up on' : 'logged in to'} Stock Navigators.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      <tr><td style="padding:8px 0;color:#888">Name</td><td style="padding:8px 0;font-weight:600">${i.name ?? '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Email</td><td style="padding:8px 0;font-weight:600">${i.email}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Plan</td><td style="padding:8px 0;font-weight:600">${i.plan ?? 'No plan yet'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Time (UTC)</td><td style="padding:8px 0">${i.timestamp ?? new Date().toISOString()}</td></tr>
    </table>
  </div>`
}

export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => null)) as AuthEventBody | null
    if (!body) {
      return Response.json({ message: 'Invalid request body.' }, { status: 400 })
    }
    const event = body.event
    const email = body.email?.trim()

    if (event !== 'signup' && event !== 'login') {
      return Response.json({ message: 'Invalid or missing event.' }, { status: 400 })
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ message: 'A valid email is required.' }, { status: 400 })
    }

    if (ADMIN_EMAIL === 'you@example.com') {
      // Dev mode: no admin email configured.
      console.info(`[auth-event] ${event} :: ${email} (${body.name ?? 'n/a'})`)
      return Response.json({ ok: true, message: 'Logged (dev mode). Set ADMIN_EMAIL to receive email notifications.' })
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.info(`[auth-event] RESEND_API_KEY missing - logged ${event} for ${email}`)
      return Response.json({ ok: true, message: 'Logged (dev mode). Add RESEND_API_KEY to send email notifications.' })
    }

    const resend = new Resend(apiKey)
    const subject =
      body.event === 'signup'
        ? `🆕 New signup: ${body.name ?? email}`
        : `🔐 Signed in: ${body.name ?? email}`

    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? 'Stock Navigators <onboarding@resend.dev>',
      to: [ADMIN_EMAIL],
      subject,
      html: buildHtml(body),
    })

    if (error) {
      console.error('[auth-event] resend failed', error)
      return Response.json({ message: 'Email send failed.' }, { status: 500 })
    }

    return Response.json({ ok: true, message: 'Notification sent.' })
  } catch (err) {
    console.error('[auth-event] request failed', err)
    return Response.json({ message: 'Request failed.' }, { status: 500 })
  }
}