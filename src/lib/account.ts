import { useEffect, useState } from 'react'
import { apiFetch, getToken } from './api'
import { getSession } from './auth'

export type TransactionType = 'Deposit' | 'Withdrawal' | 'Profit' | 'Investment'
export type TransactionStatus = 'Completed' | 'Pending' | 'Rejected'
export type WithdrawalMethod = 'Crypto' | 'Cash Mailing'

export interface Transaction {
  id: string
  type: TransactionType
  description: string
  amount: number
  status: TransactionStatus
  createdAt: string
  method?: WithdrawalMethod
  coin?: string
  network?: string
  address?: string
  cashRecipient?: string
  cashPhone?: string
  cashAddress?: string
  cashCountry?: string
  cashNote?: string
  narration?: string
}

export interface Account {
  balance: number
  profit: number
  transactions: Transaction[]
}

export const ACCOUNT_EVENT = 'sn-account-changed'
const STORE_PREFIX = 'sn_account_'

/* ---------- Backend DTO mappings ---------- */

export interface BackendTx {
  id?: number
  type: string
  description: string
  amount: number
  status: string
  method?: string | null
  coin?: string | null
  network?: string | null
  address?: string | null
  cash_recipient?: string | null
  cash_phone?: string | null
  cash_address?: string | null
  cash_country?: string | null
  cash_note?: string | null
  narration?: string | null
  created_at?: string | null
}

function toUiTx(tx: BackendTx): Transaction {
  return {
    id: tx.id != null ? String(tx.id) : makeId(),
    type: (tx.type as TransactionType) ?? 'Deposit',
    description: tx.description ?? '',
    amount: tx.amount ?? 0,
    status: (tx.status as TransactionStatus) ?? 'Completed',
    createdAt: tx.created_at ?? new Date().toISOString(),
    method: (tx.method as WithdrawalMethod | undefined) ?? undefined,
    coin: tx.coin ?? undefined,
    network: tx.network ?? undefined,
    address: tx.address ?? undefined,
    cashRecipient: tx.cash_recipient ?? undefined,
    cashPhone: tx.cash_phone ?? undefined,
    cashAddress: tx.cash_address ?? undefined,
    cashCountry: tx.cash_country ?? undefined,
    cashNote: tx.cash_note ?? undefined,
    narration: tx.narration ?? undefined,
  }
}

function toApiTx(tx: Transaction): BackendTx {
  const numericId = /^\d+$/.test(tx.id) ? Number(tx.id) : undefined
  return {
    id: numericId,
    type: tx.type,
    description: tx.description ?? '',
    amount: tx.amount ?? 0,
    status: tx.status ?? 'Completed',
    method: tx.method ?? null,
    coin: tx.coin ?? null,
    network: tx.network ?? null,
    address: tx.address ?? null,
    cash_recipient: tx.cashRecipient ?? null,
    cash_phone: tx.cashPhone ?? null,
    cash_address: tx.cashAddress ?? null,
    cash_country: tx.cashCountry ?? null,
    cash_note: tx.cashNote ?? null,
    narration: tx.narration ?? null,
    created_at: tx.createdAt ?? new Date().toISOString(),
  }
}

/* ---------- Internals ---------- */

function accountKey(email: string): string {
  return `${STORE_PREFIX}${email.trim().toLowerCase()}`
}

export function seedAccount(): Account {
  return {
    balance: 25000,
    profit: 1842.5,
    transactions: [
      { id: 'seed1', type: 'Deposit', description: 'Growth plan deposit', amount: 5000, status: 'Completed', createdAt: new Date(Date.now() - 2 * 864e5).toISOString() },
      { id: 'seed2', type: 'Profit', description: 'Monthly profit payout', amount: 842.5, status: 'Completed', createdAt: new Date(Date.now() - 5 * 864e5).toISOString() },
      { id: 'seed3', type: 'Deposit', description: 'Funds added', amount: 1000, status: 'Completed', createdAt: new Date(Date.now() - 12 * 864e5).toISOString() },
      { id: 'seed4', type: 'Withdrawal', description: 'Manual withdrawal', amount: 500, status: 'Pending', createdAt: new Date(Date.now() - 15 * 864e5).toISOString() },
    ],
  }
}

export function loadAccount(email: string | null | undefined): Account {
  if (!email) return seedAccount()
  try {
    const raw = localStorage.getItem(accountKey(email))
    if (raw) {
      const parsed = JSON.parse(raw) as Account
      if (parsed && typeof parsed.balance === 'number') return parsed
    }
  } catch {
    // fall through to seed
  }
  const seeded = seedAccount()
  try {
    localStorage.setItem(accountKey(email), JSON.stringify(seeded))
  } catch {
    // storage unavailable
  }
  return seeded
}

export function hasStoredAccount(email: string | null | undefined): boolean {
  if (!email) return false
  try {
    return localStorage.getItem(accountKey(email)) !== null
  } catch {
    return false
  }
}

export function initAccount(email: string | null | undefined, seed?: Partial<Account>): Account {
  if (!email) return seedAccount()
  if (hasStoredAccount(email)) return loadAccount(email)
  const initial: Account = {
    balance: seed?.balance ?? seedAccount().balance,
    profit: seed?.profit ?? seedAccount().profit,
    transactions: seed?.transactions ?? [],
  }
  try {
    localStorage.setItem(accountKey(email), JSON.stringify(initial))
  } catch {
    // storage unavailable
  }
  return initial
}

function emit() {
  window.dispatchEvent(new CustomEvent(ACCOUNT_EVENT))
}

function saveAccount(email: string, account: Account) {
  try {
    localStorage.setItem(accountKey(email), JSON.stringify(account))
  } catch {
    // storage unavailable
  }
  void syncAccountToBackend(account)
  emit()
}

function makeId(): string {
  return `txn_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

/* ---------- Backend sync ---------- */

async function syncAccountToBackend(account: Account) {
  const session = getSession()
  if (!session || session.demo || !getToken()) return
  try {
    await apiFetch('/api/account/sync', {
      method: 'POST',
      body: JSON.stringify({
        balance: account.balance,
        profit: account.profit,
        transactions: account.transactions.map(toApiTx),
      }),
    })
  } catch {
    // best-effort; never block client UX
  }
}

async function fetchRemoteAccount(email: string): Promise<Account | null> {
  const session = getSession()
  if (!session || session.demo || !getToken()) return null
  try {
    const data = await apiFetch<{ balance: number; profit: number; transactions: BackendTx[] }>('/api/account')
    const account: Account = {
      balance: data.balance,
      profit: data.profit,
      transactions: (data.transactions ?? []).map(toUiTx),
    }
    try {
      localStorage.setItem(accountKey(email), JSON.stringify(account))
    } catch {
      // storage unavailable
    }
    return account
  } catch {
    return null
  }
}

/* ---------- Public actions ---------- */

export function recordDeposit(
  email: string,
  opts: {
    amount: number
    description?: string
    coin?: string
    network?: string
    address?: string
    narration?: string
  },
): Account {
  const account = loadAccount(email)
  const value = Math.round(opts.amount * 100) / 100
  account.balance = Math.round((account.balance + value) * 100) / 100
  account.transactions.unshift({
    id: makeId(),
    type: 'Deposit',
    description: opts.description ?? (opts.coin ? `${opts.coin} deposit` : 'Funds added'),
    amount: value,
    status: 'Completed',
    createdAt: new Date().toISOString(),
    coin: opts.coin,
    network: opts.network,
    address: opts.address,
    narration: opts.narration,
  })
  saveAccount(email, account)
  return account
}

export function recordWithdrawal(
  email: string,
  opts: {
    amount: number
    method?: WithdrawalMethod
    coin?: string
    network?: string
    address?: string
    cashRecipient?: string
    cashPhone?: string
    cashAddress?: string
    cashCountry?: string
    cashNote?: string
    description?: string
    serverTx?: BackendTx
  },
): { ok: boolean; account: Account; reason?: 'insufficient' | 'invalid' } {
  const account = loadAccount(email)
  const value = Math.round(opts.amount * 100) / 100
  if (!value || value <= 0) {
    return { ok: false, account, reason: 'invalid' }
  }
  if (!opts.serverTx && value > account.balance) {
    return { ok: false, account, reason: 'insufficient' }
  }
  account.balance = Math.round((account.balance - value) * 100) / 100
  const transaction = opts.serverTx
    ? toUiTx(opts.serverTx)
    : {
        id: makeId(),
        type: 'Withdrawal' as TransactionType,
        description: opts.description ?? (
          opts.method === 'Cash Mailing'
            ? `Cash mailing withdrawal to ${opts.cashRecipient ?? 'recipient'}`
            : opts.coin ? `${opts.coin} withdrawal` : 'Manual withdrawal'
        ),
        amount: value,
        status: 'Pending' as TransactionStatus,
        createdAt: new Date().toISOString(),
        method: opts.method ?? 'Crypto',
        coin: opts.coin,
        network: opts.network,
        address: opts.address,
        cashRecipient: opts.cashRecipient,
        cashPhone: opts.cashPhone,
        cashAddress: opts.cashAddress,
        cashCountry: opts.cashCountry,
        cashNote: opts.cashNote,
      }
  account.transactions.unshift(transaction)
  saveAccount(email, account)
  return { ok: true, account }
}

export function recordInvestment(
  email: string,
  opts: { amount: number; planName: string; description?: string },
): Account {
  const account = loadAccount(email)
  const value = Math.round(opts.amount * 100) / 100
  account.balance = Math.round((account.balance - value) * 100) / 100
  account.transactions.unshift({
    id: makeId(),
    type: 'Investment',
    description: opts.description ?? `Allocated to the ${opts.planName} plan (live trade)`,
    amount: value,
    status: 'Completed',
    createdAt: new Date().toISOString(),
  })
  saveAccount(email, account)
  return account
}

/** Credit a matured live trade: principal + gain back to balance, gain to profit. */
export function settleMature(
  email: string,
  opts: { principal: number; gain: number; description: string },
): Account {
  const account = loadAccount(email)
  const gain = Math.round(opts.gain * 100) / 100
  account.balance = Math.round((account.balance + opts.principal + gain) * 100) / 100
  account.profit = Math.round((account.profit + gain) * 100) / 100
  account.transactions.unshift({
    id: makeId(),
    type: 'Profit',
    description: opts.description,
    amount: gain,
    status: 'Completed',
    createdAt: new Date().toISOString(),
  })
  saveAccount(email, account)
  return account
}

/* ---------- React hook ---------- */

export function useAccount(email: string | null | undefined): Account {
  const [account, setAccount] = useState<Account>(() => loadAccount(email))

  useEffect(() => {
    let cancelled = false
    void load()

    async function load() {
      const local = loadAccount(email)
      if (!cancelled) setAccount(local)
      const remote = await fetchRemoteAccount(email ?? '')
      if (!cancelled && remote) setAccount(remote)
    }

    const onChange = () => {
      setAccount(loadAccount(email))
      void fetchRemoteAccount(email ?? '').then((remote) => {
        if (!cancelled && remote) setAccount(remote)
      })
    }
    window.addEventListener(ACCOUNT_EVENT, onChange)
    // Poll so server-side changes (e.g. an admin approving/rejecting a
    // withdrawal) are reflected on the user side without a manual reload.
    const poll = window.setInterval(() => {
      void fetchRemoteAccount(email ?? '').then((remote) => {
        if (!cancelled && remote) setAccount(remote)
      })
    }, 30000)
    return () => {
      cancelled = true
      window.removeEventListener(ACCOUNT_EVENT, onChange)
      window.clearInterval(poll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email])

  return account
}