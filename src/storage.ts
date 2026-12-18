import { useEffect, useState } from 'react'
import { noteLocalWrite, REMOTE_UPDATE_EVENT } from './lib/cloudSync'

const PREFIX = 'maxfit:'

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function saveToStorage<T>(key: string, value: T) {
  try {
    const next = JSON.stringify(value)
    const prev = localStorage.getItem(PREFIX + key)
    noteLocalWrite(key, prev, next)
    if (prev !== next) localStorage.setItem(PREFIX + key, next)
  } catch {
    // Quota or unavailable — silently ignore.
  }
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => loadFromStorage<T>(key, initial))
  useEffect(() => {
    saveToStorage(key, value)
  }, [key, value])
  // Cloud sync (or account switch) replaced this key: re-read it.
  useEffect(() => {
    const onRemote = (e: Event) => {
      if ((e as CustomEvent<{ key: string }>).detail?.key === key) {
        setValue(loadFromStorage<T>(key, initial))
      }
    }
    window.addEventListener(REMOTE_UPDATE_EVENT, onRemote)
    return () => window.removeEventListener(REMOTE_UPDATE_EVENT, onRemote)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return [value, setValue] as const
}

export function uid() {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4)
}

export function todayISO() {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export function formatDate(iso: string) {
  if (!iso) return ''
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''))
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function daysBetween(aISO: string, bISO?: string) {
  const a = new Date(aISO + (aISO.length === 10 ? 'T00:00:00' : ''))
  const b = bISO ? new Date(bISO + (bISO.length === 10 ? 'T00:00:00' : '')) : new Date()
  return Math.max(0, Math.round((+b - +a) / (1000 * 60 * 60 * 24)))
}
