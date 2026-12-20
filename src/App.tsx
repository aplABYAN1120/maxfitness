import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import './App.css'
import { saveToStorage, todayISO, useLocalStorage } from './storage'
import { startSync, stopSync } from './lib/cloudSync'
import { isNative } from './lib/platform'
import { App as CapApp } from '@capacitor/app'
import type {
  BodyWeightEntry,
  CalorieEntry,
  Meal,
  Phase,
  PlannerLog,
  Profile,
  Supplement,
  WeightUnit,
  Workout,
} from './types'
import { Nav, type Tab } from './components/Nav'
import { BottomNav } from './components/BottomNav'
import { Dashboard } from './components/Dashboard'
import { Planner } from './components/Planner'
import { History } from './components/History'
import { Progress } from './components/Progress'
import { Phases } from './components/Phases'
import { Supplements } from './components/Supplements'
import { Calories } from './components/Calories'
import { Body } from './components/Body'
import { RequestLog } from './components/RequestLog'
import { Coach, type CoachMessage } from './components/Coach'
import { Settings, type UsageStats } from './components/Settings'
import { Landing } from './components/Landing'
import { SnapMeal } from './components/SnapMeal'
import { Onboarding } from './components/Onboarding'
import { ErrorBoundary } from './components/ErrorBoundary'
import { InstallPrompt } from './components/InstallPrompt'
import { Admin } from './components/Admin'
import { useIsAdmin } from './hooks/useIsAdmin'
import { sectionVariants } from './components/ui'
import { useAuth } from './hooks/useAuth'
import { ConfirmDialog } from './components/ConfirmDialog'
import { askConfirm } from './lib/confirm'
import { UpgradeSheet } from './components/UpgradeSheet'
import { clearAccount, refreshAccount, useProState, useUpgradeReason, waitForPro } from './lib/pro'
import { maybeShowInterstitial, setBanner } from './lib/ads'
import { firebaseEnabled, getIdToken } from './lib/firebase'
import { checkBackend, type UsageInfo } from './lib/api'
import { uid } from './storage'
import { LiveWorkout } from './components/LiveWorkout'
import { type LiveDraft, loadDraft, saveDraft, startFrom } from './lib/liveWorkout'

// Captured once at module load. If the app first paints in a background tab
// there is no requestAnimationFrame loop to run entrance animations, so sections
// have to render at their final state instead of waiting at opacity 0.
const documentHiddenAtMount = typeof document !== 'undefined' && document.hidden

const EMPTY_USAGE: UsageStats = {
  totalRequests: 0,
  totalInputTokens: 0,
  totalOutputTokens: 0,
  totalCostUsd: 0,
  byKind: { workout: 0, coach: 0, insights: 0, meal: 0 },
}

const EXPORT_VERSION = 1
const EXPORT_KEYS = [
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

function App() {
  const auth = useAuth()
  const adminCheck = useIsAdmin()
  const [tab, setTab] = useState<Tab>('dashboard')
  const [profile, setProfile] = useLocalStorage<Profile>('profile', { name: '', goal: '' })
  const [phases, setPhases] = useLocalStorage<Phase[]>('phases', [])
  const [supplements, setSupplements] = useLocalStorage<Supplement[]>('supplements', [])
  const [calories, setCalories] = useLocalStorage<CalorieEntry[]>('calories', [])
  const [workouts, setWorkouts] = useLocalStorage<Workout[]>('workouts', [])
  const [logs, setLogs] = useLocalStorage<PlannerLog[]>('plannerLogs', [])
  const [coachMessages, setCoachMessages] = useLocalStorage<CoachMessage[]>('coachMessages', [])
  const [usage, setUsage] = useLocalStorage<UsageStats>('usageStats', EMPTY_USAGE)
  const [bodyWeights, setBodyWeights] = useLocalStorage<BodyWeightEntry[]>('bodyWeights', [])
  const [weightUnit, setWeightUnit] = useLocalStorage<WeightUnit>('weightUnit', 'lb')
  const [backendStatus, setBackendStatus] = useState<{ ok: boolean }>({ ok: false })
  const [snapOpen, setSnapOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  // Live workout draft: persisted on every change so it survives the app being killed.
  const [live, setLiveState] = useState<LiveDraft | null>(() => loadDraft())
  const [liveMin, setLiveMin] = useState(false)
  const setLive = (d: LiveDraft | null) => {
    saveDraft(d)
    setLiveState(d)
  }
  async function startWorkout(plan: Workout) {
    if (
      live &&
      !(await askConfirm({
        title: 'Replace your workout in progress?',
        body: 'Sets you logged in it so far will be lost.',
        confirmLabel: 'Replace',
        cancelLabel: 'Keep it',
        danger: true,
      }))
    ) {
      setLiveMin(false)
      return
    }
    setLive(startFrom(plan, uid()))
    setLiveMin(false)
  }

  // Android back button: go back to Dashboard, then exit the app.
  useEffect(() => {
    if (!isNative) return
    const sub = CapApp.addListener('backButton', () => {
      if (snapOpen) setSnapOpen(false)
      else if (live && !liveMin) setLiveMin(true)
      else if (moreOpen) setMoreOpen(false)
      else if (tab !== 'dashboard') setTab('dashboard')
      else void CapApp.exitApp()
    })
    return () => {
      void sub.then((h) => h.remove())
    }
  }, [tab, snapOpen, moreOpen, live, liveMin])

  // Ads (app only, free plan only): a banner above the tab bar, hidden while a workout, the meal
  // camera, the More sheet or the upgrade sheet is open so it never covers controls.
  const proState = useProState()
  const upgradeOpen = useUpgradeReason() !== null
  const showAds = isNative && proState === 'free' && !!auth.user && !!profile.onboardedAt
  const bannerVisible = showAds && !live && !snapOpen && !moreOpen && !upgradeOpen
  useEffect(() => {
    if (!isNative) return
    const navH = document.querySelector('.bottom-nav')?.getBoundingClientRect().height ?? 0
    void setBanner(bannerVisible, navH)
  }, [bannerVisible])

  // Plan (free/pro) for the signed-in account.
  useEffect(() => {
    if (!firebaseEnabled) {
      if (import.meta.env.DEV) void refreshAccount(undefined)
      return
    }
    if (auth.user) void refreshAccount(getIdToken)
    else if (!auth.loading) clearAccount()
  }, [auth.user?.uid, auth.loading])

  // Back from Stripe Checkout: confirm the upgrade once the webhook has landed.
  const [proToast, setProToast] = useState<string | null>(null)
  const [returnedFromCheckout] = useState(() => {
    const q = new URLSearchParams(window.location.search)
    const flag = q.get('upgraded') === '1'
    if (flag || q.get('upgrade')) window.history.replaceState(null, '', window.location.pathname)
    return flag
  })
  const checkoutHandled = useRef(false)
  useEffect(() => {
    if (!returnedFromCheckout || checkoutHandled.current || (firebaseEnabled && !auth.user)) return
    checkoutHandled.current = true
    void (async () => {
      setProToast('Confirming your payment…')
      const ok = await waitForPro(getIdToken)
      setProToast(ok ? 'Welcome to Pro. Everything is unlocked.' : 'Payment received. Pro unlocks within a minute; reopen the app if it has not yet.')
    })()
  }, [returnedFromCheckout, auth.user])
  useEffect(() => {
    if (!proToast || proToast.startsWith('Confirming')) return
    const t = setTimeout(() => setProToast(null), 7000)
    return () => clearTimeout(t)
  }, [proToast])

  // Cloud sync: on sign-in pull/merge this account's data; on sign-out stop.
  useEffect(() => {
    if (!firebaseEnabled) return
    if (auth.user) void startSync(auth.user.uid, getIdToken)
    else if (!auth.loading) stopSync()
  }, [auth.user?.uid, auth.loading])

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
    setProfile({ name: profile.name, goal: profile.goal }) // keep onboarding state but reset other data? Actually wipe onboarding too:
    setProfile({ name: '', goal: '' })
    setPhases([])
    setSupplements([])
    setCalories([])
    setWorkouts([])
    setLogs([])
    setCoachMessages([])
    setUsage(EMPTY_USAGE)
    setBodyWeights([])
    setLive(null)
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
    const next = [...calories]
    if (updated.calories === 0 && remainingMeals.length === 0 && !updated.notes) {
      next.splice(idx, 1)
    } else {
      next[idx] = updated
    }
    setCalories(next)
  }

  function exportAll() {
    const blob: Record<string, unknown> = { version: EXPORT_VERSION, exportedAt: new Date().toISOString() }
    for (const k of EXPORT_KEYS) {
      try {
        const raw = localStorage.getItem(`maxfit:${k}`)
        if (raw !== null) blob[k] = JSON.parse(raw)
      } catch {
        // skip
      }
    }
    const filename = `maxfitness-backup-${todayISO()}.json`
    const url = URL.createObjectURL(new Blob([JSON.stringify(blob, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  async function importAll(file: File) {
    const text = await file.text()
    const parsed = JSON.parse(text) as Record<string, unknown>
    if (typeof parsed.version !== 'number') {
      throw new Error('File is not a MAXfitness backup.')
    }
    if (
      !(await askConfirm({
        title: 'Restore this backup?',
        body: 'It replaces the data currently in the app. This cannot be undone.',
        confirmLabel: 'Restore',
        danger: true,
      }))
    ) {
      return
    }
    for (const k of EXPORT_KEYS) {
      if (parsed[k] !== undefined) {
        saveToStorage(k, parsed[k]) // marks it as edited so cloud sync uploads it
      }
    }
    window.location.reload()
  }

  const activePhase = phases.find((p) => !p.endDate)
  // Newest day first; within a day, logged sessions (latest first) before plans.
  const sortedWorkouts = [...workouts].sort(
    (a, b) => b.date.localeCompare(a.date) || (b.session?.finishedAt ?? '').localeCompare(a.session?.finishedAt ?? ''),
  )
  const aiAvailable = backendStatus.ok
  const tokenGetter = firebaseEnabled ? getIdToken : undefined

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

  const previewLanding = import.meta.env.DEV && new URLSearchParams(window.location.search).has('landing')
  if ((auth.enabled && !auth.user) || previewLanding) {
    return <Landing />
  }

  // First-run onboarding gate: profile.onboardedAt is set by Onboarding.onComplete.
  if (!profile.onboardedAt) {
    return (
      <Onboarding
        initialName={auth.user?.displayName?.split(' ')[0]}
        onComplete={({ profile: p, phase, initialWeight, weightUnit: u }) => {
          setProfile(p)
          if (phase) setPhases([phase, ...phases])
          if (initialWeight) setBodyWeights([initialWeight, ...bodyWeights])
          if (u) setWeightUnit(u)
        }}
      />
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app">
        <Nav tab={tab} setTab={setTab} isAdmin={adminCheck.isAdmin} />
      <main className="main">
        <div className="container">
          <AnimatePresence mode="wait">
            <motion.section
              key={tab}
              variants={sectionVariants}
              /* A tab loaded while hidden would otherwise sit at opacity 0 with
                 no frame loop to animate it in, i.e. a blank app. */
              initial={documentHiddenAtMount ? false : 'hidden'}
              animate="show"
              exit={documentHiddenAtMount ? undefined : 'exit'}
              className="section"
            >
              {tab === 'dashboard' && (
                <Dashboard
                  unit={weightUnit}
                  profile={profile}
                  phases={phases}
                  supplements={supplements}
                  calories={calories}
                  workouts={sortedWorkouts}
                  bodyWeights={bodyWeights}
                  aiAvailable={aiAvailable}
                  onJump={setTab}
                  onOpenSnap={() => setSnapOpen(true)}
                  onStartWorkout={startWorkout}
                  getIdToken={tokenGetter}
                />
              )}
              {tab === 'plan' && (
                <Planner
                  aiAvailable={aiAvailable}
                  profile={profile}
                  phases={phases}
                  supplements={supplements}
                  workouts={sortedWorkouts}
                  calories={calories}
                  bodyWeights={bodyWeights}
                  onSaveWorkout={(w) => setWorkouts([w, ...workouts])}
                  onStartWorkout={startWorkout}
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
                  profile={profile}
                  phases={phases}
                  supplements={supplements}
                  workouts={sortedWorkouts}
                  calories={calories}
                  bodyWeights={bodyWeights}
                  onJump={setTab}
                  recordUsage={recordUsage}
                  getIdToken={tokenGetter}
                />
              )}
              {tab === 'progress' && (
                <Progress workouts={workouts} unit={weightUnit} onStartTraining={() => setTab('plan')} />
              )}
              {tab === 'history' && (
                <History
                  workouts={sortedWorkouts}
                  unit={weightUnit}
                  onStart={startWorkout}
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
                  bodyWeights={bodyWeights}
                  unit={weightUnit}
                  onSetTarget={(kcal) =>
                    activePhase &&
                    setPhases(phases.map((p) => (p.id === activePhase.id ? { ...p, targetCalories: kcal } : p)))
                  }
                />
              )}
              {tab === 'body' && (
                <Body
                  profile={profile}
                  setProfile={setProfile}
                  entries={bodyWeights}
                  onUpsert={(e) => {
                    const idx = bodyWeights.findIndex((b) => b.date === e.date)
                    if (idx >= 0) {
                      const next = [...bodyWeights]
                      next[idx] = e
                      setBodyWeights(next)
                    } else {
                      setBodyWeights([e, ...bodyWeights])
                    }
                  }}
                  onDelete={(id) => setBodyWeights(bodyWeights.filter((b) => b.id !== id))}
                  unit={weightUnit}
                  setUnit={setWeightUnit}
                />
              )}
              {tab === 'admin' && adminCheck.isAdmin && (
                <Admin getIdToken={tokenGetter} adminEmail={adminCheck.email} />
              )}
              {tab === 'logs' && (
                <RequestLog
                  logs={logs}
                  onUpdate={(updated) =>
                    setLogs(logs.map((l) => (l.id === updated.id ? updated : l)))
                  }
                  onDelete={(id) => setLogs(logs.filter((l) => l.id !== id))}
                  onClear={() => setLogs([])}
                  aiAvailable={aiAvailable}
                  profile={profile}
                  phases={phases}
                  supplements={supplements}
                  workouts={sortedWorkouts}
                  calories={calories}
                  bodyWeights={bodyWeights}
                  recordUsage={recordUsage}
                  getIdToken={tokenGetter}
                />
              )}
              {tab === 'settings' && (
                <Settings
                  user={auth.user}
                  authEnabled={auth.enabled}
                  backendOk={backendStatus.ok}
                  geminiOk={backendStatus.ok}
                  usage={usage}
                  onResetUsage={() => setUsage(EMPTY_USAGE)}
                  onClearAll={clearAllData}
                  onExport={exportAll}
                  onImport={importAll}
                  isAdmin={adminCheck.isAdmin}
                />
              )}
            </motion.section>
          </AnimatePresence>
        </div>
      </main>
      <AnimatePresence>
        {live && (
          <LiveWorkout
            key={live.workout.id}
            draft={live}
            setDraft={setLive}
            minimized={liveMin}
            setMinimized={setLiveMin}
            history={workouts}
            unit={weightUnit}
            onFinish={(w) => {
              setWorkouts([w, ...workouts])
              setLiveMin(false)
              setTab('history')
              if (showAds) void maybeShowInterstitial()
            }}
          />
        )}
      </AnimatePresence>
      <BottomNav tab={tab} setTab={setTab} isAdmin={adminCheck.isAdmin} moreOpen={moreOpen} setMoreOpen={setMoreOpen} onSnap={() => setSnapOpen(true)} />
      <UpgradeSheet getIdToken={tokenGetter} />
      <ConfirmDialog />
      {proToast && (
        <div className="pro-toast" role="status" aria-live="polite">
          <span>{proToast}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setProToast(null)}>×</button>
        </div>
      )}
      <SnapMeal
        open={snapOpen}
        onClose={() => setSnapOpen(false)}
        onAdd={addMeal}
        recordUsage={recordUsage}
        getIdToken={tokenGetter}
      />
      {!isNative && <InstallPrompt />}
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
    </MotionConfig>
  )
}

export default function AppWithBoundary() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  )
}
