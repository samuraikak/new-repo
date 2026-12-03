import { Resend } from 'resend'

export interface DepositRequest {
  user?: { email?: string; name?: string }
  coin?: string
  network?: string
  amount?: number
  narration?: string
  receiptDataUrl?: string
  timestamp?: string
}

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? process.env.RESEND_TO_EMAIL ?? 'you@example.com'
const MAX_IMAGE_BYTES = 4 * 1024 * 1024 // 4MB

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildHtml(i: DepositRequest): string {
  const user = i.user ?? {}
  const email = escapeHtml(user.email ?? 'Unknown')
  const name = escapeHtml(user.name ?? '—')
  const coin = escapeHtml(i.coin ?? '—')
  const network = escapeHtml(i.network ?? '—')
  const amount = i.amount ?? 0
  const narration = i.narration ? escapeHtml(i.narration) : '—'
  const time = i.timestamp ?? new Date().toISOString()
  const image = i.receiptDataUrl

  const rows = `
    <tr><td style="padding:8px 0;color:#888">Name</td><td style="padding:8px 0;font-weight:600">${name}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Email</td><td style="padding:8px 0;font-weight:600">${email}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Currency</td><td style="padding:8px 0;font-weight:600">${coin}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Network</td><td style="padding:8px 0;font-weight:600">${network}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Amount</td><td style="padding:8px 0;font-weight:700">$${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Narration</td><td style="padding:8px 0">${narration}</td></tr>
    <tr><td style="padding:8px 0;color:#888">Submitted (UTC)</td><td style="padding:8px 0">${time}</td></tr>
  `

  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 8px">💰 New deposit awaiting review</h2>
    <p style="color:#333;margin:0 0 16px">A client submitted a proof of payment. Please review the details and receipt below.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>
    ${
      image
        ? `<h3 style="color:#053e29;margin:24px 0 8px">Payment receipt</h3>
           <img src="${image}" alt="Payment receipt" style="max-width:100%;border:1px solid #e2e8f0;border-radius:12px;display:block" />`
        : `<p style="color:#888;margin-top:20px">No receipt image was uploaded by the client.</p>`
    }
  </div>`
}

export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => null)) as DepositRequest | null

    if (!body || !body.amount || body.amount <= 0) {
      return Response.json({ message: 'A valid deposit amount is required.' }, { status: 400 })
    }

    if (body.receiptDataUrl && body.receiptDataUrl.length > MAX_IMAGE_BYTES * 1.4) {
      return Response.json({ message: 'Receipt image is too large.' }, { status: 413 })
    }

    if (ADMIN_EMAIL === 'you@example.com') {
      console.info('[deposit] logged (dev):', JSON.stringify(body, null, 2))
      return Response.json({ ok: true, message: 'Logged (dev mode). Set ADMIN_EMAIL to receive deposit emails.' })
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.info('[deposit] RESEND_API_KEY missing - logged:', JSON.stringify(body, null, 2))
      return Response.json({ ok: true, message: 'Logged (dev mode). Add RESEND_API_KEY to send deposit emails.' })
    }

    const subject = `💰 New ${(body.coin ?? 'crypto').toUpperCase()} deposit: $${(body.amount ?? 0).toLocaleString()}`
    const resend = new Resend(apiKey)
    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? 'Stock Navigators <onboarding@resend.dev>',
      to: [ADMIN_EMAIL],
      subject,
      html: buildHtml(body),
    })

    if (error) {
      console.error('[deposit] resend failed', error)
      return Response.json({ message: 'Email send failed.' }, { status: 500 })
    }

    return Response.json({ ok: true, message: 'Deposit submitted and emailed for review.' })
  } catch (err) {
    console.error('[deposit] request failed', err)
    return Response.json({ message: 'Request failed.' }, { status: 500 })
  }
}