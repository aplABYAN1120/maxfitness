// Light haptic tick on navigation and key actions (native app only; no-op on web).
import { isNative } from './platform'

let mod: typeof import('@capacitor/haptics') | null = null
if (isNative) {
  void import('@capacitor/haptics').then((m) => {
    mod = m
  })
}

export function tapHaptic() {
  if (!mod) return
  mod.Haptics.impact({ style: mod.ImpactStyle.Light }).catch(() => {})
}

export function successHaptic() {
  if (!mod) return
  mod.Haptics.notification({ type: mod.NotificationType.Success }).catch(() => {})
}
