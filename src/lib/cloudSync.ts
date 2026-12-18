// Cloud sync: keeps localStorage (fast, offline) in step with the backend (/api/sync).
//
// Rules
// - Each synced key has a local updatedAt in META_KEY. It only changes on a REAL user
//   edit (the stored JSON actually changed). Writing defaults on first load = 0, so a
//   fresh device never overwrites the cloud with empty data.
// - On sign-in: pull; for each key the newer side wins (cloud -> local, or local -> push).
// - A different account signing in on this device clears the old account's local data first.
// - Edits push after a short debounce; failed pushes retry on the next edit / when back online.
import { API_BASE, authHeader } from './api'

export const SYNC_KEYS = [
  'profile',
  'phases',
  'supplements',
  'calories',
  'workouts',
  'plannerLogs',
  'coachMessages',
  'usageStats',
  'bodyWeights',
  'weightUnit',
] as const
type SyncKey = (typeof SYNC_KEYS)[number]

const PREFIX = 'maxfit:'
const META_KEY = PREFIX + '__syncMeta'
const UID_KEY = PREFIX + '__syncUid'
export const REMOTE_UPDATE_EVENT = 'maxfit:remote-update'

type Meta = Record<string, number>
type TokenFn = () => Promise<string | null>

let tokenFn: TokenFn | null = null
let currentUid: string | null = null
const dirty = new Set<SyncKey>()
let pushTimer: ReturnType<typeof setTimeout> | null = null

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline' | 'error'
let status: SyncStatus = 'off'
const listeners = new Set<(s: SyncStatus) => void>()
function setStatus(s: SyncStatus) {
  status = s
  listeners.forEach((l) => l(s))
}
export function getSyncStatus() {
  return status
}
export function onSyncStatus(cb: (s: SyncStatus) => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function isSyncKey(k: string): k is SyncKey {
  return (SYNC_KEYS as readonly string[]).includes(k)
}
function readMeta(): Meta {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) || '{}') as Meta
  } catch {
    return {}
  }
}
function writeMeta(m: Meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m))
  } catch {
    /* ignore */
  }
}

/**
 * Called by storage.saveToStorage BEFORE it writes. Returns nothing; records the edit time
 * and schedules a push only when the value really changed.
 */
export function noteLocalWrite(key: string, prevRaw: string | null, nextRaw: string) {
  if (!isSyncKey(key) || prevRaw === nextRaw) return
  const meta = readMeta()
  // First write of a default on a fresh device isn't a user edit.
  meta[key] = prevRaw === null && meta[key] === undefined ? 0 : Date.now()
  writeMeta(meta)
  if (meta[key] > 0) {
    dirty.add(key)
    schedulePush()
  }
}

function schedulePush() {
  if (!tokenFn) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => void flush(), 1500)
}

async function putKey(key: SyncKey): Promise<boolean> {
  const raw = localStorage.getItem(PREFIX + key)
  if (raw === null || !tokenFn) return true
  const updatedAt = readMeta()[key] || Date.now()
  const r = await fetch(`${API_BASE}/api/sync/${key}`, {
    method: 'PUT',
    headers: await authHeader(tokenFn),
    body: JSON.stringify({ value: raw, updatedAt }),
  })
  if (r.status === 413) return true // too big: keep local only, don't retry forever
  if (!r.ok) return false
  // Server may hold a newer copy (another device): adopt it.
  const { item } = (await r.json()) as { item: { value: string; updatedAt: number } }
  if (item && item.updatedAt > updatedAt) applyRemote(key, item.value, item.updatedAt)
  return true
}

/** Push every dirty key now. */
export async function flush() {
  if (!tokenFn || dirty.size === 0) return
  if (!navigator.onLine) return setStatus('offline')
  setStatus('syncing')
  let ok = true
  for (const key of [...dirty]) {
    try {
      if (await putKey(key)) dirty.delete(key)
      else ok = false
    } catch {
      ok = false
    }
  }
  setStatus(ok ? 'synced' : 'error')
}

function applyRemote(key: SyncKey, value: string, updatedAt: number) {
  try {
    localStorage.setItem(PREFIX + key, value)
  } catch {
    return
  }
  const meta = readMeta()
  meta[key] = updatedAt
  writeMeta(meta)
  window.dispatchEvent(new CustomEvent(REMOTE_UPDATE_EVENT, { detail: { key } }))
}

function clearLocalUserData() {
  for (const k of SYNC_KEYS) localStorage.removeItem(PREFIX + k)
  localStorage.removeItem(PREFIX + 'insightsCache')
  writeMeta({})
  for (const k of SYNC_KEYS) window.dispatchEvent(new CustomEvent(REMOTE_UPDATE_EVENT, { detail: { key: k } }))
}

/** Start syncing for a signed-in user. Safe to call repeatedly. */
export async function startSync(uid: string, getToken: TokenFn) {
  if (currentUid === uid && tokenFn) return
  tokenFn = getToken
  currentUid = uid

  const prevUid = localStorage.getItem(UID_KEY)
  if (prevUid && prevUid !== uid) clearLocalUserData() // a different account used this device
  localStorage.setItem(UID_KEY, uid)

  setStatus('syncing')
  try {
    const r = await fetch(`${API_BASE}/api/sync`, { headers: await authHeader(getToken) })
    if (!r.ok) throw new Error(String(r.status))
    const { items } = (await r.json()) as { items: Record<string, { value: string; updatedAt: number }> }
    const meta = readMeta()
    for (const key of SYNC_KEYS) {
      const remote = items[key]
      const localTs = meta[key] ?? 0
      const hasLocal = localStorage.getItem(PREFIX + key) !== null
      if (remote && remote.updatedAt > localTs) applyRemote(key, remote.value, remote.updatedAt)
      else if (hasLocal && localTs > (remote?.updatedAt ?? -1) && (localTs > 0 || !remote)) {
        // Local is newer, or this account has nothing in the cloud yet (first sign-in: upload).
        if (localTs === 0) {
          meta[key] = Date.now()
          writeMeta(meta)
        }
        dirty.add(key)
      }
    }
    if (dirty.size) await flush()
    else setStatus('synced')
  } catch {
    setStatus(navigator.onLine ? 'error' : 'offline')
  }
}

/** Stop syncing (sign-out). Local data stays until another account signs in. */
export function stopSync() {
  if (pushTimer) clearTimeout(pushTimer)
  tokenFn = null
  currentUid = null
  dirty.clear()
  setStatus('off')
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flush())
  // Best effort: push pending edits when the app is backgrounded/closed.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush()
  })
}

// Dev/test hook.
export const __test = { readMeta, dirty }
