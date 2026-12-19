// Phone navigation: a bottom tab bar with 4 primary destinations + "More".
// "More" opens a sheet with the secondary screens. Shown only on small screens (CSS).
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import type { Tab } from './Nav'
import { Icon, type IconName } from './Icon'
import { tapHaptic } from '../lib/haptics'

const PRIMARY: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Home', icon: 'home' },
  { id: 'plan', label: 'Train', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'coach' },
  { id: 'calories', label: 'Food', icon: 'food' },
]

const SECONDARY: { id: Tab; label: string; hint: string; icon: IconName }[] = [
  { id: 'progress', label: 'Progress', hint: 'Strength trends', icon: 'chart' },
  { id: 'history', label: 'History', hint: 'Past workouts', icon: 'history' },
  { id: 'body', label: 'Body', hint: 'Weight trend', icon: 'scale' },
  { id: 'phases', label: 'Phases', hint: 'Cut or bulk', icon: 'phases' },
  { id: 'supplements', label: 'Supplements', hint: 'Your stack', icon: 'pill' },
  { id: 'logs', label: 'Logs', hint: 'Edit & improve', icon: 'logs' },
  { id: 'settings', label: 'Settings', hint: 'Account & data', icon: 'settings' },
]

interface Props {
  tab: Tab
  setTab: (t: Tab) => void
  isAdmin?: boolean
  moreOpen: boolean
  setMoreOpen: (open: boolean) => void
  onSnap?: () => void
}

export function BottomNav({ tab, setTab, isAdmin, moreOpen, setMoreOpen, onSnap }: Props) {
  const secondary = isAdmin
    ? [...SECONDARY, { id: 'admin' as Tab, label: 'Admin', hint: 'Owner tools', icon: 'shield' as IconName }]
    : SECONDARY
  const onSecondary = secondary.some((s) => s.id === tab)

  function go(t: Tab) {
    if (t !== tab) tapHaptic()
    setTab(t)
    setMoreOpen(false)
    window.scrollTo({ top: 0 })
  }

  // Escape closes the sheet (keyboard / desktop testing).
  useEffect(() => {
    if (!moreOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMoreOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen, setMoreOpen])

  return (
    <>
      <nav className="bottom-nav" aria-label="Primary">
        {PRIMARY.map((p) => {
          const active = tab === p.id && !moreOpen
          return (
            <button
              key={p.id}
              type="button"
              className={`bottom-nav__item ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => go(p.id)}
            >
              <span className="bottom-nav__icon">
                {active && (
                  <motion.span layoutId="bottom-nav-pill" className="bottom-nav__pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />
                )}
                <Icon name={p.icon} />
              </span>
              <span className="bottom-nav__label">{p.label}</span>
            </button>
          )
        })}
        <button
          type="button"
          className={`bottom-nav__item ${onSecondary || moreOpen ? 'is-active' : ''}`}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
          onClick={() => {
            tapHaptic()
            setMoreOpen(!moreOpen)
          }}
        >
          <span className="bottom-nav__icon">
            {(onSecondary || moreOpen) && (
              <motion.span layoutId="bottom-nav-pill" className="bottom-nav__pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />
            )}
            <Icon name="more" />
          </span>
          <span className="bottom-nav__label">More</span>
        </button>
      </nav>
      {onSnap && (
        <button
          type="button"
          className="bottom-fab"
          aria-label="Log a meal"
          onClick={() => {
            tapHaptic()
            onSnap()
          }}
        >
          <Icon name="camera" size={26} />
        </button>
      )}

      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.div
              className="sheet-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              className="sheet"
              role="dialog"
              aria-modal="true"
              aria-label="More"
              initial={{ y: '100%' }}
              animate={{ y: 0, transition: { type: 'spring', stiffness: 420, damping: 40 } }}
              exit={{ y: '100%', transition: { duration: 0.18, ease: 'easeIn' } }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 80 || info.velocity.y > 500) setMoreOpen(false)
              }}
            >
              <div className="sheet__grabber" aria-hidden="true" />
              <div className="sheet__head">
                <h2>More</h2>
                <button type="button" className="sheet__close" aria-label="Close" onClick={() => setMoreOpen(false)}>
                  <Icon name="close" size={20} />
                </button>
              </div>
              <ul className="ios-list ios-list--sheet">
                {secondary.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`ios-list__row ios-list__row--btn ${tab === s.id ? 'is-active' : ''}`}
                      onClick={() => go(s.id)}
                    >
                      <span className={`ios-list__icon ios-list__icon--${s.id}`} aria-hidden="true"><Icon name={s.icon} size={17} /></span>
                      <span className="ios-list__text">
                        <strong>{s.label}</strong>
                        <span>{s.hint}</span>
                      </span>
                      <Icon name="chevron" size={15} className="ios-list__chev" />
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
