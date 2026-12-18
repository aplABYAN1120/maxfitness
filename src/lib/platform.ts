import { Capacitor } from '@capacitor/core'

/** True inside the Android/iOS app (Capacitor), false on the website. */
export const isNative = Capacitor.isNativePlatform()
export const platform = Capacitor.getPlatform() // 'web' | 'android' | 'ios'
