import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Button } from './ui'

// Chrome/Edge/Android fire beforeinstallprompt. iOS Safari doesn't —
// we show a manual hint there using userAgent + display-mode detection.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const DISMISS_KEY = 'maxfit:installPromptDismissedAt'
const DISMISS_TTL_DAYS = 14

function recentlyDismissed(): boolean {
  try {
    const at = localStorage.getItem(DISMISS_KEY)
    if (!at) return false
    const age = Date.now() - Number(at)
    return age < DISMISS_TTL_DAYS * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari
    'standalone' in window.navigator && (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

export function InstallPrompt() {
  const [chromeEvent, setChromeEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [iosHint, setIosHint] = useState(false)

  useEffect(() => {
    if (isStandalone()) return
    if (recentlyDismissed()) return

    const handler = (e: Event) => {
      e.preventDefault()
      setChromeEvent(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)

    // iOS doesn't fire beforeinstallprompt — show a manual hint after a delay
    // so it doesn't slam the first-paint UX.
    if (isIos()) {
      const t = setTimeout(() => setIosHint(true), 8000)
      return () => {
        clearTimeout(t)
        window.removeEventListener('beforeinstallprompt', handler)
      }
    }

    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {
      // ignore
    }
    setChromeEvent(null)
    setIosHint(false)
  }

  async function install() {
    if (!chromeEvent) return
    await chromeEvent.prompt()
    const choice = await chromeEvent.userChoice
    if (choice.outcome === 'accepted') {
      setChromeEvent(null)
    } else {
      dismiss()
    }
  }

  const visible = chromeEvent != null || iosHint

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="install-prompt"
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        >
          <div className="install-prompt__icon" aria-hidden="true">📱</div>
          <div className="install-prompt__body">
            <strong>Install MAXfitness</strong>
            <span className="muted">
              {chromeEvent
                ? 'Add to your home screen for one-tap access.'
                : 'Tap the Share button, then "Add to Home Screen" to install.'}
            </span>
          </div>
          <div className="install-prompt__actions">
            {chromeEvent && <Button onClick={install}>Install</Button>}
            <button type="button" className="link-btn" onClick={dismiss}>
              Not now
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
