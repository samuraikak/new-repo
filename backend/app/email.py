"""Email sending via Resend API (HTTP, no SDK dependency) + HTML templates."""

from __future__ import annotations

import logging

import httpx

from .config import settings

logger = logging.getLogger("stocknav.email")

RESEND_API = "https://api.resend.com/emails"


def _esc(s: str | None) -> str:
    if s is None:
        return ""
    return (
        s.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


async def send_email(to: str, subject: str, html: str) -> bool:
    if not settings.RESEND_API_KEY:
        logger.info("[email] RESEND_API_KEY missing - logged subject=%r to=%r", subject, to)
        return False  # did not actually send

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(
                RESEND_API,
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.RESEND_FROM_EMAIL,
                    "to": [to],
                    "subject": subject,
                    "html": html,
                },
            )
        if resp.status_code >= 400:
            logger.error("[email] resend failed status=%s body=%s", resp.status_code, resp.text)
            return False
        return True
    except Exception:  # noqa: BLE001
        logger.exception("[email] request failed")
        return False


# ---------- Templates ----------

def confirm_email_html(confirm_url: str) -> str:
    return f"""
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 12px">Confirm your Stock Navigators account</h2>
    <p style="color:#333;line-height:1.6">Thanks for signing up. Tap the button below to confirm your email address and activate your account.</p>
    <p style="text-align:center;margin:24px 0">
      <a href="{_esc(confirm_url)}" style="display:inline-block;background:linear-gradient(135deg,#0fae7a,#0a7a54);color:#fff;text-decoration:none;padding:12px 28px;border-radius:100px;font-weight:700">Confirm email</a>
    </p>
    <p style="color:#888;font-size:12px">If the button doesn't work, open this link: {_esc(confirm_url)}</p>
    <p style="color:#888;font-size:12px">If you didn't create this account, you can safely ignore this email.</p>
  </div>"""


def reset_password_html(reset_url: str) -> str:
    return f"""
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 12px">Reset your password</h2>
    <p style="color:#333;line-height:1.6">We received a request to reset your Stock Navigators account password. Tap the button below to choose a new one.</p>
    <p style="text-align:center;margin:24px 0">
      <a href="{_esc(reset_url)}" style="display:inline-block;background:linear-gradient(135deg,#0fae7a,#0a7a54);color:#fff;text-decoration:none;padding:12px 28px;border-radius:100px;font-weight:700">Reset password</a>
    </p>
    <p style="color:#888;font-size:12px">If the button doesn't work, open this link: {_esc(reset_url)}</p>
    <p style="color:#888;font-size:12px">The link expires in 30 minutes. If you didn't request this, you can safely ignore this email.</p>
  </div>"""


def auth_event_html(event: str, email: str, name: str | None, plan: str | None, timestamp: str | None) -> str:
    label = "New account created" if event == "signup" else "User signed in"
    return f"""
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 8px">🔔 {label}</h2>
    <p style="color:#333">A user just {'signed up on' if event == 'signup' else 'logged in to'} Stock Navigators.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      <tr><td style="padding:8px 0;color:#888">Name</td><td style="padding:8px 0;font-weight:600">{_esc(name) or '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Email</td><td style="padding:8px 0;font-weight:600">{_esc(email)}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Plan</td><td style="padding:8px 0;font-weight:600">{_esc(plan) or 'No plan yet'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Time (UTC)</td><td style="padding:8px 0">{_esc(timestamp)}</td></tr>
    </table>
  </div>"""


def chat_notify_html(name: str | None, email: str | None, message: str, page: str | None, timestamp: str | None,
                     image: str | None = None) -> str:
    message_block = (
        f"""<div style="margin-top:20px;border-left:4px solid #0d8f63;background:#f4faf7;border-radius:10px;padding:16px 18px;color:#333;font-size:15px;line-height:1.5">{_esc(message)}</div>"""
        if message.strip()
        else "<h3 style='color:#053e29;margin:20px 0 8px'>Photo attachment</h3>"
    )
    image_block = (
        f"""<img src="{image}" alt="Chat attachment" style="max-width:100%;border:1px solid #e2e8f0;border-radius:12px;display:block;margin-top:14px" />"""
        if image
        else ""
    )
    return f"""
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 8px">💬 New live chat message</h2>
    <p style="color:#333;margin:0 0 16px">A visitor sent you a message from the website chat widget.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      <tr><td style="padding:8px 0;color:#888">Name</td><td style="padding:8px 0;font-weight:600">{_esc(name) or '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Email</td><td style="padding:8px 0;font-weight:600">{_esc(email) or 'Unknown'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Page</td><td style="padding:8px 0;font-weight:600">{_esc(page) or '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Sent (UTC)</td><td style="padding:8px 0">{_esc(timestamp)}</td></tr>
    </table>
    {message_block}
    {image_block}
    <p style="color:#888;font-size:12px;margin-top:20px">Open the admin inbox to reply and keep the conversation going.</p>
  </div>"""


def chat_reply_html(message: str, visitor_name: str | None, timestamp: str | None) -> str:
    name = _esc(visitor_name) or "there"
    return f"""
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 8px">You have a new support reply</h2>
    <p style="color:#333;margin:0 0 16px">Hi {name}, our support team replied to your live chat message.</p>
    <div style="margin-top:20px;border-left:4px solid #0d8f63;background:#f4faf7;border-radius:10px;padding:16px 18px;color:#333;font-size:15px;line-height:1.5">{_esc(message)}</div>
    <p style="color:#888;font-size:12px;margin-top:20px">You can reply from the live chat widget on the site. Sent (UTC): {_esc(timestamp)}</p>
  </div>"""


def deposit_html(coin: str | None, network: str | None, amount: float | None, narration: str | None,
                 name: str | None, email: str | None, timestamp: str | None, receipt_data_url: str | None) -> str:
    rows = f"""
      <tr><td style="padding:8px 0;color:#888">Name</td><td style="padding:8px 0;font-weight:600">{_esc(name) or '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Email</td><td style="padding:8px 0;font-weight:600">{_esc(email) or 'Unknown'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Currency</td><td style="padding:8px 0;font-weight:600">{_esc(coin) or '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Network</td><td style="padding:8px 0;font-weight:600">{_esc(network) or '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Amount</td><td style="padding:8px 0;font-weight:700">${amount:,.2f}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Narration</td><td style="padding:8px 0">{_esc(narration) or '—'}</td></tr>
      <tr><td style="padding:8px 0;color:#888">Submitted (UTC)</td><td style="padding:8px 0">{_esc(timestamp)}</td></tr>
    """
    image_block = (
        f"""<h3 style="color:#053e29;margin:24px 0 8px">Payment receipt</h3>
           <img src="{receipt_data_url}" alt="Payment receipt" style="max-width:100%;border:1px solid #e2e8f0;border-radius:12px;display:block" />"""
        if receipt_data_url
        else "<p style='color:#888;margin-top:20px'>No receipt image was uploaded by the client.</p>"
    )
    return f"""
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px">
    <h2 style="color:#053e29;margin:0 0 8px">💰 New deposit awaiting review</h2>
    <p style="color:#333;margin:0 0 16px">A client submitted a proof of payment. Please review the details and receipt below.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">{rows}</table>
    {image_block}
  </div>"""