import { env } from '../env.js'

type MonnifyInitResult = {
  ok: true
  paymentReference: string
  accountNumber: string
  bankName: string
  accountName: string
  amount: number
  expiresAt: string | null
  raw: unknown
} | { ok: false; error: string }

let cachedToken: { token: string; expiresAt: number } | null = null

function configured() {
  return !!(env.MONNIFY_BASE_URL && env.MONNIFY_API_KEY && env.MONNIFY_SECRET_KEY && env.MONNIFY_CONTRACT_CODE)
}

async function getToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.token
  const basic = Buffer.from(`${env.MONNIFY_API_KEY}:${env.MONNIFY_SECRET_KEY}`).toString('base64')
  const res = await fetch(`${env.MONNIFY_BASE_URL.replace(/\/$/, '')}/api/v1/auth/login`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  const json = await res.json().catch(() => ({})) as any
  if (!res.ok || !json?.requestSuccessful) {
    throw new Error(json?.responseMessage || `Monnify auth failed (${res.status})`)
  }
  const token = String(json.responseBody?.accessToken || '')
  const expiresIn = Number(json.responseBody?.expiresIn ?? 0) // seconds
  if (!token) throw new Error('Monnify auth returned no token.')
  cachedToken = { token, expiresAt: Date.now() + (expiresIn > 0 ? expiresIn * 1000 : 300_000) }
  return token
}

export async function initMonnifyTransfer(args: {
  paymentReference: string
  amount: number
  customerName: string
  customerEmail?: string
  narration?: string
}): Promise<MonnifyInitResult> {
  if (!configured()) return { ok: false, error: 'Monnify is not configured.' }
  try {
    const token = await getToken()
    // Monnify expects amount as number; ensure integer naira.
    const amount = Math.round(args.amount)
    const res = await fetch(`${env.MONNIFY_BASE_URL.replace(/\/$/, '')}/api/v1/merchant/transactions/init-transaction`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount,
        customerName: args.customerName,
        customerEmail: args.customerEmail || `${args.paymentReference}@example.com`,
        paymentReference: args.paymentReference,
        paymentDescription: args.narration || 'Order payment',
        currencyCode: 'NGN',
        contractCode: env.MONNIFY_CONTRACT_CODE,
        paymentMethods: ['ACCOUNT_TRANSFER'],
      }),
    })
    const json = await res.json().catch(() => ({})) as any
    if (!res.ok || !json?.requestSuccessful) {
      return { ok: false, error: json?.responseMessage || `Monnify init failed (${res.status})` }
    }
    const b = json.responseBody ?? {}
    // Monnify account transfer details may be under b.bankAccountDetails / b.accounts / etc.
    // Handle common shapes defensively.
    const acct = b.bankAccountDetails ?? b.accountDetails ?? (Array.isArray(b.accounts) ? b.accounts[0] : null) ?? {}
    const accountNumber = String(acct.accountNumber ?? acct.account_number ?? '')
    const bankName = String(acct.bankName ?? acct.bank_name ?? '')
    const accountName = String(acct.accountName ?? acct.account_name ?? b.accountName ?? '')
    const expiresAt = b.expiresOn ?? b.expiryTime ?? b.accountDurationSeconds
      ? (typeof b.expiresOn === 'string' ? b.expiresOn : (typeof b.expiryTime === 'string' ? b.expiryTime : new Date(Date.now() + 40 * 60 * 1000).toISOString()))
      : new Date(Date.now() + 40 * 60 * 1000).toISOString()

    if (!accountNumber || !bankName) {
      // Some responses nest differently; return raw for debugging but mark as failure so we fall back.
      return { ok: false, error: 'Monnify did not return an account number/bank. Falling back to bank details.' }
    }

    return {
      ok: true,
      paymentReference: String(b.paymentReference ?? args.paymentReference),
      accountNumber,
      bankName,
      accountName: accountName || args.customerName,
      amount,
      expiresAt,
      raw: json,
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Monnify init failed.' }
  }
}

export async function getMonnifyTransactionStatus(paymentReference: string): Promise<{
  ok: true
  paymentStatus: string
  paid: boolean
  amountPaid: number | null
  raw: unknown
} | { ok: false; error: string }> {
  if (!configured()) return { ok: false, error: 'Monnify is not configured.' }
  try {
    const token = await getToken()
    const url = `${env.MONNIFY_BASE_URL.replace(/\/$/, '')}/api/v2/transactions/${encodeURIComponent(paymentReference)}`
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    const json = await res.json().catch(() => ({})) as any
    if (!res.ok || !json?.requestSuccessful) {
      return { ok: false, error: json?.responseMessage || `Monnify status check failed (${res.status})` }
    }
    const b = json.responseBody ?? {}
    const paymentStatus = String(b.paymentStatus ?? b.status ?? '')
    const paid = paymentStatus.toUpperCase() === 'PAID' || paymentStatus.toUpperCase() === 'OVERPAID'
    const amountPaid = b.amountPaid != null ? Number(b.amountPaid) : null
    return { ok: true, paymentStatus, paid, amountPaid, raw: json }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Monnify status check failed.' }
  }
}
