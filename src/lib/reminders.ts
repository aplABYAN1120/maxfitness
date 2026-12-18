// Daily workout reminder (native app only), via Capacitor Local Notifications.
// The setting is per-device on purpose, so it is not cloud-synced.
import { LocalNotifications } from '@capacitor/local-notifications'

const KEY = 'maxfit:reminder'
const NOTIF_ID = 1001

export interface ReminderSetting {
  enabled: boolean
  hour: number // 0-23
  minute: number
}

export function loadReminder(): ReminderSetting {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null') as ReminderSetting | null
    if (r && typeof r.hour === 'number') return r
  } catch {
    /* ignore */
  }
  return { enabled: false, hour: 18, minute: 0 }
}

/** Saves the setting and (re)schedules the notification. Returns false if permission was denied. */
export async function applyReminder(r: ReminderSetting): Promise<boolean> {
  localStorage.setItem(KEY, JSON.stringify(r))
  await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] }).catch(() => {})
  if (!r.enabled) return true
  let perm = await LocalNotifications.checkPermissions()
  if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions()
  if (perm.display !== 'granted') return false
  await LocalNotifications.schedule({
    notifications: [
      {
        id: NOTIF_ID,
        title: 'Time to train 💪',
        body: "Your MAXfitness workout is waiting. Keep the streak alive.",
        schedule: { on: { hour: r.hour, minute: r.minute }, allowWhileIdle: false },
      },
    ],
  })
  return true
}
