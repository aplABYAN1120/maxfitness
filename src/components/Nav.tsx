import { motion } from 'framer-motion'

export type Tab =
  | 'dashboard'
  | 'plan'
  | 'coach'
  | 'history'
  | 'progress'
  | 'phases'
  | 'supplements'
  | 'calories'
  | 'body'
  | 'logs'
  | 'admin'
  | 'settings'

export const tabs: { id: Tab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'plan', label: 'Plan' },
  { id: 'coach', label: 'Coach' },
  { id: 'history', label: 'History' },
  { id: 'progress', label: 'Progress' },
  { id: 'phases', label: 'Phases' },
  { id: 'supplements', label: 'Supplements' },
  { id: 'calories', label: 'Calories' },
  { id: 'body', label: 'Body' },
  { id: 'logs', label: 'Logs' },
]

export function Nav({ tab, setTab, isAdmin }: { tab: Tab; setTab: (t: Tab) => void; isAdmin?: boolean }) {
  const visibleTabs = isAdmin ? [...tabs, { id: 'admin' as Tab, label: 'Admin' }] : tabs
  return (
    <header className="nav">
      <div className="nav__inner">
        <a className="nav__brand" href="#" onClick={(e) => { e.preventDefault(); setTab('dashboard') }}>
          <span className="nav__brand-mark">MAX</span>
          <span className="nav__brand-rest">fitness</span>
        </a>
        <nav className="nav__tabs" aria-label="Primary">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`nav__tab ${tab === t.id ? 'is-active' : ''} ${t.id === 'admin' ? 'nav__tab--admin' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {tab === t.id && (
                <motion.span layoutId="nav-pill" className="nav__pill" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />
              )}
              <span className="nav__tab-label">{t.label}</span>
            </button>
          ))}
        </nav>
        <button
          type="button"
          className={`nav__settings ${tab === 'settings' ? 'is-active' : ''}`}
          onClick={() => setTab('settings')}
          aria-label="Settings"
          title="Settings"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </header>
  )
}
