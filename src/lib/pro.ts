// Pro plan state shared across the app: account info from /api/me, the upgrade sheet, checkout.
import { useSyncExternalStore } from 'react'
import { API_BASE, authHeader, fetchAccount, type AccountInfo } from './api'
import { firebaseEnabled } from './firebase'
import { isNative } from './platform'

type Getter = (() => Promise<string | null>) | undefined

let account: AccountInfo | null = null
let upgradeReason: string | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

// Dev builds without Firebase still read /api/me from the local backend (auth bypass) so the
// free/pro paths can be tested. Production demo builds stay fully unlocked.
const accountsOn = firebaseEnabled || import.meta.env.DEV

export async function refreshAccount(getIdToken: Getter) {
  if (!accountsOn) return null
  try {
    account = await fetchAccount(getIdToken)
  } catch {
    /* keep the last known state */
  }
  emit()
  return account
}

export function clearAccount() {
  account = null
  emit()
}

export function useAccount() {
  return useSyncExternalStore(subscribe, () => account)
}

/**
 * 'pro' | 'free' | 'unknown'. Without accounts (local/demo builds) everything is unlocked.
 * 'unknown' while loading: callers show content rather than flash a lock at Pro users.
 */
export type ProState = 'pro' | 'free' | 'unknown'
export function proStateOf(a: AccountInfo | null): ProState {
  if (!a) return accountsOn ? 'unknown' : 'pro'
  // Nothing is locked until the server can actually sell Pro (Stripe keys configured).
  if (!a.billing?.enabled) return 'pro'
  return a.plan === 'pro' ? 'pro' : 'free'
}
export function useProState(): ProState {
  return proStateOf(useAccount())
}

// ---------- upgrade sheet ----------
export function openUpgrade(reason: string) {
  upgradeReason = reason
  emit()
}
export function closeUpgrade() {
  upgradeReason = null
  emit()
}
export function useUpgradeReason() {
  return useSyncExternalStore(subscribe, () => upgradeReason)
}

/** Called by API helpers on error responses: a 429 quota error opens the upgrade sheet. */
export function notifyQuota(status: number, body: unknown) {
  if (status !== 429) return
  const code = (body as { code?: string } | null)?.code
  if (code !== 'quota_exceeded') return
  if ((body as { plan?: string }).plan === 'pro') return
  if (!account?.billing?.enabled) return // can't buy yet: keep the plain error message
  if (account) account = { ...account, remaining: 0 }
  openUpgrade("You've used today's free AI requests.")
}

/** Web checkout only: store rules require in-app purchase inside the iOS/Android apps. */
export const canBuyHere = !isNative

export async function startCheckout(interval: 'month' | 'year', getIdToken: Getter): Promise<void> {
  const r = await fetch(`${API_BASE}/api/billing/checkout`, {
    method: 'POST',
    headers: await authHeader(getIdToken),
    body: JSON.stringify({ interval }),
  })
  const data = (await r.json().catch(() => ({}))) as { url?: string; error?: string }
  if (!r.ok || !data.url) throw new Error(data.error || 'Could not start checkout. Try again.')
  window.location.assign(data.url)
}

export async function openBillingPortal(getIdToken: Getter): Promise<void> {
  const r = await fetch(`${API_BASE}/api/billing/portal`, { method: 'POST', headers: await authHeader(getIdToken) })
  const data = (await r.json().catch(() => ({}))) as { url?: string; error?: string }
  if (!r.ok || !data.url) throw new Error(data.error || 'Could not open billing. Try again.')
  window.location.assign(data.url)
}

/**
 * After Stripe redirects back with ?upgraded=1 the webhook may land a moment later.
 * Poll /api/me briefly until the plan flips. Returns true once Pro.
 */
export async function waitForPro(getIdToken: Getter, tries = 8): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    const a = await refreshAccount(getIdToken)
    if (a?.plan === 'pro') return true
    await new Promise((r) => setTimeout(r, 1500))
  }
  return false
}

/** True once Stripe is configured on the server. */
export function proOnSale(a: AccountInfo | null) {
  return !!a?.billing?.enabled
}

export function fmtPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`
}
