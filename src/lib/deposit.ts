import { apiFetch } from './api'

export interface DepositPayload {
  user?: { email?: string; name?: string }
  coin?: string
  network?: string
  amount?: number
  narration?: string
  receiptDataUrl?: string
  timestamp?: string
}

export async function submitDeposit(payload: DepositPayload): Promise<{ ok: boolean; message: string }> {
  try {
    const data = await apiFetch<{ ok?: boolean; message?: string }>('/api/notify/deposit', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    })
    return { ok: Boolean(data.ok), message: data.message ?? 'Deposit submitted.' }
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' }
  }
}