import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import './App.css'
import { todayISO, useLocalStorage } from './storage'
import type {
  CalorieEntry,
  Phase,
  PlannerLog,
  Profile,
  Supplement,
  Workout,
} from './types'
import { Nav, type Tab } from './components/Nav'
import { Dashboard } from './components/Dashboard'
import { Planner } from './components/Planner'
import { History } from './components/History'
import { Phases } from './components/Phases'
import { Supplements } from './components/Supplements'
import { Calories } from './components/Calories'
import { RequestLog } from './components/RequestLog'
import { Coach, type CoachMessage } from './components/Coach'
import { Settings, type UsageStats } from './components/Settings'
import { Login } from './components/Login'
import { SnapMeal } from './components/SnapMeal'
import { sectionVariants } from './components/ui'
import { useAuth } from './hooks/useAuth'
import { firebaseEnabled, getIdToken } from './lib/firebase'
import { checkBackend, type UsageInfo } from './lib/api'
import { uid } from './storage'
import type { Meal } from './types'

const EMPTY_USAGE: UsageStats = {
  totalRequests: 0,
  totalInputTokens: 0,
  totalOutputTokens: 0,
  totalCostUsd: 0,
  byKind: { workout: 0, coach: 0, insights: 0, meal: 0 },
}

function App() {
  const auth = useAuth()
  const [tab, setTab] = useState<Tab>('dashboard')
  const [profile] = useLocalStorage<Profile>('profile', { name: '', goal: '' })
  const [phases, setPhases] = useLocalStorage<Phase[]>('phases', [])
  const [supplements, setSupplements] = useLocalStorage<Supplement[]>('supplements', [])
  const [calories, setCalories] = useLocalStorage<CalorieEntry[]>('calories', [])
  const [workouts, setWorkouts] = useLocalStorage<Workout[]>('workouts', [])
  const [logs, setLogs] = useLocalStorage<PlannerLog[]>('plannerLogs', [])
  const [coachMessages, setCoachMessages] = useLocalStorage<CoachMessage[]>('coachMessages', [])
  const [usage, setUsage] = useLocalStorage<UsageStats>('usageStats', EMPTY_USAGE)
  const [backendStatus, setBackendStatus] = useState<{ ok: boolean; geminiConfigured: boolean }>(
    { ok: false, geminiConfigured: false },
  )
  const [snapOpen, setSnapOpen] = useState(false)

  // Ping backend on mount and when auth state changes (so a fresh sign-in re-checks).
  useEffect(() => {
    let cancelled = false
    const tick = async () => {
      const status = await checkBackend()
      if (!cancelled) setBackendStatus(status)
    }
    tick()
    const interval = setInterval(tick, 60_000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [auth.user?.uid])

  function recordUsage(kind: 'workout' | 'coach' | 'insights' | 'meal', u: UsageInfo) {
    setUsage({
      totalRequests: usage.totalRequests + 1,
      totalInputTokens: usage.totalInputTokens + u.inputTokens,
      totalOutputTokens: usage.totalOutputTokens + u.outputTokens,
      totalCostUsd: usage.totalCostUsd + u.costUsd,
      byKind: {
        ...usage.byKind,
        [kind]: usage.byKind[kind] + 1,
      },
      lastRequestAt: new Date().toISOString(),
    })
  }

  function clearAllData() {
    setPhases([])
    setSupplements([])
    setCalories([])
    setWorkouts([])
    setLogs([])
    setCoachMessages([])
    setUsage(EMPTY_USAGE)
  }

  function addMeal(meal: Meal) {
    const idx = calories.findIndex((c) => c.date === meal.date)
    if (idx >= 0) {
      const existing = calories[idx]
      const updated = {
        ...existing,
        calories: existing.calories + meal.calories,
        protein: existing.protein + meal.protein,
        carbs: existing.carbs + meal.carbs,
        fat: existing.fat + meal.fat,
        meals: [...(existing.meals ?? []), meal],
      }
      const next = [...calories]
      next[idx] = updated
      setCalories(next)
    } else {
      const fresh = {
        id: uid(),
        date: meal.date,
        calories: meal.calories,
        protein: meal.protein,
        carbs: meal.carbs,
        fat: meal.fat,
        meals: [meal],
      }
      setCalories([fresh, ...calories])
    }
  }

  function deleteMeal(entryId: string, mealId: string) {
    const idx = calories.findIndex((c) => c.id === entryId)
    if (idx < 0) return
    const entry = calories[idx]
    const meal = entry.meals?.find((m) => m.id === mealId)
    if (!meal) return
    const remainingMeals = (entry.meals ?? []).filter((m) => m.id !== mealId)
    const updated = {
      ...entry,
      calories: Math.max(0, entry.calories - meal.calories),
      protein: Math.max(0, entry.protein - meal.protein),
      carbs: Math.max(0, entry.carbs - meal.carbs),
      fat: Math.max(0, entry.fat - meal.fat),
      meals: remainingMeals,
    }
    // If both totals and meals are now empty, drop the entry
    const next = [...calories]
    if (updated.calories === 0 && remainingMeals.length === 0 && !updated.notes) {
      next.splice(idx, 1)
    } else {
      next[idx] = updated
    }
    setCalories(next)
  }

  const activePhase = phases.find((p) => !p.endDate)
  const sortedWorkouts = [...workouts].sort((a, b) => (a.date < b.date ? 1 : -1))
  const aiAvailable = backendStatus.ok && backendStatus.geminiConfigured
  const tokenGetter = firebaseEnabled ? getIdToken : undefined

  // Auth gate: if Firebase is configured and we're not signed in, show login.
  if (auth.loading) {
    return (
      <div className="app-loading">
        <div className="app-loading__brand">
          <span className="nav__brand-mark">MAX</span>
          <span className="nav__brand-rest">fitness</span>
        </div>
      </div>
    )
  }

  if (auth.enabled && !auth.user) {
    return <Login />
  }

  return (
    <div className="app">
      <Nav tab={tab} setTab={setTab} />
      <main className="main">
        <div className="container">
          <AnimatePresence mode="wait">
            <motion.section
              key={tab}
              variants={sectionVariants}
              initial="hidden"
              animate="show"
              exit="exit"
              className="section"
            >
              {tab === 'dashboard' && (
                <Dashboard
                  profile={
                    profile.name
                      ? profile
                      : { name: auth.user?.displayName?.split(' ')[0] ?? '', goal: '' }
                  }
                  phases={phases}
                  supplements={supplements}
                  calories={calories}
                  workouts={sortedWorkouts}
                  aiAvailable={aiAvailable}
                  onJump={setTab}
                  onOpenSnap={() => setSnapOpen(true)}
                  getIdToken={tokenGetter}
                />
              )}
              {tab === 'plan' && (
                <Planner
                  aiAvailable={aiAvailable}
                  phases={phases}
                  supplements={supplements}
                  workouts={sortedWorkouts}
                  calories={calories}
                  onSaveWorkout={(w) => setWorkouts([w, ...workouts])}
                  onLog={(l) => setLogs([l, ...logs].slice(0, 200))}
                  recordUsage={recordUsage}
                  getIdToken={tokenGetter}
                />
              )}
              {tab === 'coach' && (
                <Coach
                  aiAvailable={aiAvailable}
                  messages={coachMessages}
                  setMessages={setCoachMessages}
                  phases={phases}
                  supplements={supplements}
                  workouts={sortedWorkouts}
                  calories={calories}
                  onJump={setTab}
                  recordUsage={recordUsage}
                  getIdToken={tokenGetter}
                />
              )}
              {tab === 'history' && (
                <History
                  workouts={sortedWorkouts}
                  onDelete={(id) => setWorkouts(workouts.filter((w) => w.id !== id))}
                  onUpdate={(updated) =>
                    setWorkouts(workouts.map((w) => (w.id === updated.id ? updated : w)))
                  }
                />
              )}
              {tab === 'phases' && (
                <Phases
                  phases={phases}
                  onAdd={(p) => setPhases([p, ...phases])}
                  onEnd={(id) =>
                    setPhases(phases.map((p) => (p.id === id ? { ...p, endDate: todayISO() } : p)))
                  }
                  onDelete={(id) => setPhases(phases.filter((p) => p.id !== id))}
                />
              )}
              {tab === 'supplements' && (
                <Supplements
                  supplements={supplements}
                  onAdd={(s) => setSupplements([s, ...supplements])}
                  onToggle={(id) =>
                    setSupplements(
                      supplements.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
                    )
                  }
                  onDelete={(id) => setSupplements(supplements.filter((s) => s.id !== id))}
                />
              )}
              {tab === 'calories' && (
                <Calories
                  entries={calories}
                  activePhase={activePhase}
                  onUpsert={(e) => {
                    const idx = calories.findIndex((c) => c.date === e.date)
                    if (idx >= 0) {
                      const next = [...calories]
                      next[idx] = e
                      setCalories(next)
                    } else {
                      setCalories([e, ...calories])
                    }
                  }}
                  onDelete={(id) => setCalories(calories.filter((c) => c.id !== id))}
                  onDeleteMeal={deleteMeal}
                  onOpenSnap={() => setSnapOpen(true)}
                />
              )}
              {tab === 'logs' && (
                <RequestLog
                  logs={logs}
                  onUpdate={(updated) =>
                    setLogs(logs.map((l) => (l.id === updated.id ? updated : l)))
                  }
                  onDelete={(id) => setLogs(logs.filter((l) => l.id !== id))}
                  onClear={() => setLogs([])}
                />
              )}
              {tab === 'settings' && (
                <Settings
                  user={auth.user}
                  authEnabled={auth.enabled}
                  backendOk={backendStatus.ok}
                  geminiOk={backendStatus.geminiConfigured}
                  usage={usage}
                  onResetUsage={() => setUsage(EMPTY_USAGE)}
                  onClearAll={clearAllData}
                />
              )}
            </motion.section>
          </AnimatePresence>
        </div>
      </main>
      <SnapMeal
        open={snapOpen}
        onClose={() => setSnapOpen(false)}
        onAdd={addMeal}
        recordUsage={recordUsage}
        getIdToken={tokenGetter}
      />
      <footer className="footer">
        <span>
          MAXfitness ·{' '}
          {auth.user
            ? `signed in as ${auth.user.email || auth.user.displayName || 'you'}`
            : firebaseEnabled
              ? 'not signed in'
              : 'demo mode (data stored locally)'}
        </span>
      </footer>
    </div>
  )
}

export default App
