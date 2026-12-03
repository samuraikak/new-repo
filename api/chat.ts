import { Resend } from 'resend'

export interface ChatRequest {
  user?: { email?: string; name?: string }
  message: string
  page?: string
  timestamp?: string
}

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? process.env.RESEND_TO_EMAIL ?? 'you@example.com'

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildHtml(i: ChatRequest): string {
  const user = i.user ?? {}
  const email = escapeHtml(user.email ?? 'Unknown')
  const name = escapeHtml(user.name ?? '—')
  const message = escapeHtml(i.message ?? '')
  const page = escapeHtml(i.page ?? '—')
  const time = i.timestamp ?? new Date().toISOString()

  const rows = `
    <tr><td style="padding:8px 0;color:#888">Name</td><td style="padding:8px 0;font-weight:600">${name}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Email</td><td style="padding:8px 0;font-weight:600">${email}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Page</td><td style="padding:8px 0;font-weight:600">${page}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Sent (UTC)</td><td style="padding:8px 0">${time}</td></tr>
  `

  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 8px">💬 New live chat message</h2>
    <p style="color:#333;margin:0 0 16px">A visitor sent you a message from the website chat widget.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>
    <div style="margin-top:20px;border-left:4px solid #0d8f63;background:#f4faf7;border-radius:10px;padding:16px 18px;color:#333;font-size:15px;line-height:1.5">${message}</div>
    <p style="color:#888;font-size:12px;margin-top:20px">Reply directly to this email to respond to the visitor.</p>
  </div>`
}

export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => null)) as ChatRequest | null

    if (!body || !body.message || !body.message.trim()) {
      return Response.json({ message: 'A message is required.' }, { status: 400 })
    }

    if (ADMIN_EMAIL === 'you@example.com') {
      console.info('[chat] logged (dev):', JSON.stringify(body, null, 2))
      return Response.json({ ok: true, message: 'Logged (dev mode). Set ADMIN_EMAIL to receive chat emails.' })
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.info('[chat] RESEND_API_KEY missing - logged:', JSON.stringify(body, null, 2))
      return Response.json({ ok: true, message: 'Logged (dev mode). Add RESEND_API_KEY to send chat emails.' })
    }

    const resend = new Resend(apiKey)
    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? 'Stock Navigators <onboarding@resend.dev>',
      to: [ADMIN_EMAIL],
      subject: `💬 New message from ${body.user?.name ?? 'website visitor'}`,
      html: buildHtml(body),
    })

    if (error) {
      console.error('[chat] resend failed', error)
      return Response.json({ message: 'Email send failed.' }, { status: 500 })
    }

    return Response.json({ ok: true, message: 'Message sent.' })
  } catch (err) {
    console.error('[chat] request failed', err)
    return Response.json({ message: 'Request failed.' }, { status: 500 })
  }
}