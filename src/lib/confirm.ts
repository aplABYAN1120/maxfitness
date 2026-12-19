import { useSyncExternalStore } from 'react'

/** In-app replacement for window.confirm: `if (await askConfirm({...})) doIt()`. */
export interface ConfirmRequest {
  title: string
  body?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

interface Pending extends ConfirmRequest {
  resolve: (ok: boolean) => void
}

let pending: Pending | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function askConfirm(req: ConfirmRequest): Promise<boolean> {
  pending?.resolve(false) // a new question cancels an unanswered one
  return new Promise((resolve) => {
    pending = { ...req, resolve }
    emit()
  })
}

export function answerConfirm(ok: boolean) {
  const p = pending
  pending = null
  emit()
  p?.resolve(ok)
}

export function useConfirmRequest(): ConfirmRequest | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => pending,
  )
}
