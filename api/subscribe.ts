export interface SubscribeRequest {
  email: string
}

export async function POST(req: Request): Promise<Response> {
  try {
    const body = (await req.json().catch(() => null)) as SubscribeRequest | null
    const email = body?.email?.trim()

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ message: 'A valid email address is required.' }, { status: 400 })
    }

    const providerToken = process.env.EMAIL_PROVIDER_TOKEN

    if (providerToken) {
      const provider = (process.env.EMAIL_PROVIDER ?? 'resend') as string

      if (provider === 'mailchimp') {
        const res = await fetch(
          `https://us${process.env.MAILCHIMP_SERVER_PREFIX ?? '1'}.api.mailchimp.com/3.0/lists/${
            process.env.MAILCHIMP_LIST_ID
          }/members`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${providerToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email_address: email, status: 'pending' }),
          },
        )
        if (!res.ok) throw new Error(`Provider error ${res.status}`)
      } else if (process.env.RESEND_AUDIENCE_ID) {
        // resend (default)
        const res = await fetch(
          `https://api.resend.com/audiences/${process.env.RESEND_AUDIENCE_ID}/contacts`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${providerToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email, unsubscribed: false }),
          },
        )
        if (!res.ok) throw new Error(`Provider error ${res.status}`)
      } else {
        throw new Error('EMAIL_PROVIDER_TOKEN set but no RESEND_AUDIENCE_ID or MAILCHIMP_LIST_ID')
      }

      return Response.json({ ok: true, message: 'You\u2019re subscribed. Check your inbox to confirm.' })
    }

    // Dev mode: no provider token configured yet.
    console.info(`[subscribe] captured email (dev): ${email}`)
    return Response.json({ ok: true, message: 'You\u2019re subscribed. Check your inbox to confirm.' })
  } catch (err) {
    console.error('[subscribe] request failed', err)
    return Response.json({ message: 'Subscription failed. Please try again.' }, { status: 500 })
  }
}