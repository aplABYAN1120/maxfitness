import { motion } from 'framer-motion'
import type { BodyWeightEntry, CalorieEntry, Phase, Profile, Supplement, Workout } from '../types'
import { daysBetween, formatDate, todayISO } from '../storage'
import { Button, Card, Pill, StatCard, itemVariants } from './ui'
import type { Tab } from './Nav'
import { Insights } from './Insights'
import { Icon } from './Icon'

interface Props {
  profile: Profile
  phases: Phase[]
  supplements: Supplement[]
  calories: CalorieEntry[]
  workouts: Workout[]
  bodyWeights: BodyWeightEntry[]
  aiAvailable: boolean
  onJump: (t: Tab) => void
  onOpenSnap: () => void
  getIdToken?: () => Promise<string | null>
}

export function Dashboard({
  profile,
  phases,
  supplements,
  calories,
  workouts,
  bodyWeights,
  aiAvailable,
  onJump,
  onOpenSnap,
  getIdToken,
}: Props) {
  const activePhase = phases.find((p) => !p.endDate)
  const todayLog = calories.find((c) => c.date === todayISO())
  const activeSupps = supplements.filter((s) => s.active)
  const lastWorkout = workouts[0]
  const target = activePhase?.targetCalories ?? 0
  const intake = todayLog?.calories ?? 0
  const intakePct = target > 0 ? Math.min(100, Math.round((intake / target) * 100)) : 0

  // First-run checklist: the three things that make the app useful. Hidden once all are done.
  const steps = [
    { done: workouts.length > 0, label: 'Get your first workout', hint: 'AI builds it for your goal and equipment.', action: () => onJump('plan'), cta: 'Build it' },
    { done: workouts.some((w) => w.session), label: 'Log your sets', hint: 'Open the workout and tap Start. Sets, reps, rest timer.', action: () => onJump(workouts.length ? 'history' : 'plan'), cta: 'Start' },
    { done: calories.length > 0, label: 'Log a meal', hint: 'Snap a photo and the AI estimates calories and protein.', action: onOpenSnap, cta: 'Snap' },
  ]
  const doneCount = steps.filter((x) => x.done).length
  const isNew = workouts.length === 0 && calories.length === 0
  const hasData = workouts.length + calories.length >= 3

  return (
    <>
      <motion.div className="hero" variants={itemVariants}>
        <div className="hero__copy">
          <span className="hero__eyebrow">
            <span className="hero__dot" /> {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </span>
          <h1>
            {greeting()}{profile.name ? `, ${profile.name}` : ''}.
          </h1>
          <p className="hero__lead">
            {lastWorkout
              ? `Last session: ${lastWorkout.name}, ${daysBetween(lastWorkout.date) === 0 ? 'today' : daysBetween(lastWorkout.date) === 1 ? 'yesterday' : `${daysBetween(lastWorkout.date)} days ago`}.`
              : "Let's get your first workout in."}
          </p>
          <div className="hero__cta">
            <Button onClick={() => onJump('plan')}>Generate today's workout</Button>
            <Button variant="ghost" onClick={onOpenSnap}>
              <Icon name="camera" size={18} /> Snap a meal
            </Button>
            <Button variant="ghost" onClick={() => onJump('phases')}>
              {activePhase ? 'Manage phase' : 'Start a phase'}
            </Button>
          </div>
        </div>
        {(activePhase || intake > 0) && (
        <motion.div className="hero__panel" variants={itemVariants}>
          <div className="hero__panel-row">
            <span className="hero__panel-label">Phase</span>
            {activePhase ? (
              <Pill tone={activePhase.type === 'cutting' ? 'rose' : activePhase.type === 'bulking' ? 'lime' : 'cyan'}>
                {activePhase.type}
              </Pill>
            ) : (
              <Pill>none</Pill>
            )}
          </div>
          <div className="hero__panel-row">
            <span className="hero__panel-label">Day</span>
            <span className="hero__panel-value">
              {activePhase ? `${daysBetween(activePhase.startDate)}` : '—'}
            </span>
          </div>
          <div className="hero__panel-row">
            <span className="hero__panel-label">Target kcal</span>
            <span className="hero__panel-value">
              {target ? target.toLocaleString() : '—'}
            </span>
          </div>
          <div className="hero__panel-row">
            <span className="hero__panel-label">Today</span>
            <span className="hero__panel-value">
              {intake ? `${intake.toLocaleString()} kcal` : 'not logged'}
            </span>
          </div>
          {target > 0 && (
            <div className="hero__progress" aria-label={`${intakePct}% of daily target`}>
              <motion.span
                className="hero__progress-fill"
                initial={{ width: 0 }}
                animate={{ width: `${intakePct}%` }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          )}
        </motion.div>
        )}
      </motion.div>

      {doneCount < steps.length && (
        <motion.div variants={itemVariants}>
          <Card className="start-here">
            <div className="start-here__head">
              <h3>Start here</h3>
              <span className="start-here__count">{doneCount} of {steps.length}</span>
            </div>
            <div className="start-here__bar" aria-hidden="true"><span style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
            <ol className="start-here__list">
              {steps.map((x) => (
                <li key={x.label} className={x.done ? 'is-done' : ''}>
                  <span className="start-here__check" aria-hidden="true">{x.done ? <Icon name="check" size={16} /> : null}</span>
                  <span className="start-here__text">
                    <strong>{x.label}</strong>
                    {!x.done && <span>{x.hint}</span>}
                  </span>
                  {!x.done && (
                    <button type="button" className="start-here__go" onClick={x.action}>{x.cta}</button>
                  )}
                </li>
              ))}
            </ol>
          </Card>
        </motion.div>
      )}

      {aiAvailable && hasData && (
        <Insights
          profile={profile}
          phases={phases}
          supplements={supplements}
          workouts={workouts}
          calories={calories}
          bodyWeights={bodyWeights}
          getIdToken={getIdToken}
        />
      )}

      {!isNew && (
      <motion.div className="grid grid--stats" variants={itemVariants}>
        <StatCard
          label="Streak"
          value={`${currentStreak({ workouts, calories })} ${currentStreak({ workouts, calories }) === 1 ? 'day' : 'days'}`}
          hint="consecutive days with a workout or meal logged"
          accent="lime"
        />
        <StatCard label="Workouts logged" value={workouts.length} hint="all-time" accent="accent" />
        <StatCard
          label="This week"
          value={workouts.filter((w) => daysBetween(w.date) <= 6).length}
          hint="last 7 days"
          accent="cyan"
        />
        <StatCard
          label="Active supplements"
          value={activeSupps.length}
          hint={activeSupps.slice(0, 3).map((s) => s.name).join(' • ') || '—'}
          accent="amber"
        />
      </motion.div>
      )}

      {!isNew && (
      <motion.div className="grid grid--two" variants={itemVariants}>
        <Card className="card--feature">
          <div className="card__header">
            <h3>Last workout</h3>
            {lastWorkout ? <Pill tone="accent">{lastWorkout.split}</Pill> : null}
          </div>
          {lastWorkout ? (
            <>
              <p className="card__lede">
                <strong>{lastWorkout.name}</strong> · {formatDate(lastWorkout.date)}
              </p>
              <ul className="card__list">
                {lastWorkout.exercises.slice(0, 5).map((ex, i) => (
                  <li key={i}>
                    <span>{ex.name}{ex.rpe ? ` · ${ex.rpe} RPE` : ''}</span>
                    <span className="muted">{ex.sets} × {ex.reps}</span>
                  </li>
                ))}
                {lastWorkout.exercises.length > 5 && (
                  <li className="muted">+ {lastWorkout.exercises.length - 5} more</li>
                )}
              </ul>
              <div className="card__footer">
                <Button variant="ghost" onClick={() => onJump('history')}>View all workouts</Button>
              </div>
            </>
          ) : (
            <>
              <p className="card__lede">No workouts yet. Generate your first one below.</p>
              <div className="card__footer">
                <Button onClick={() => onJump('plan')}>Generate now</Button>
              </div>
            </>
          )}
        </Card>

        <Card className="card--feature">
          <div className="card__header">
            <h3>Active supplements</h3>
            <Pill>{activeSupps.length}</Pill>
          </div>
          {activeSupps.length > 0 ? (
            <ul className="card__list">
              {activeSupps.slice(0, 6).map((s) => (
                <li key={s.id}>
                  <span>{s.name}</span>
                  <span className="muted">{s.dosage} · {s.frequency}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card__lede">Track creatine, protein, vitamins, anything you take regularly.</p>
          )}
          <div className="card__footer">
            <Button variant="ghost" onClick={() => onJump('supplements')}>Manage</Button>
          </div>
        </Card>
      </motion.div>
      )}
    </>
  )
}

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Late night'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function currentStreak({
  workouts,
  calories,
}: {
  workouts: { date: string }[]
  calories: { date: string }[]
}): number {
  const dates = new Set<string>()
  for (const w of workouts) dates.add(w.date)
  for (const c of calories) dates.add(c.date)
  if (dates.size === 0) return 0

  // Count consecutive days back from today (or yesterday if today is empty,
  // so a missed today doesn't kill yesterday's streak immediately)
  const today = new Date()
  const cursor = new Date(today)
  let streak = 0
  let allowedSkipsRemaining = 1 // grace day for "haven't logged today yet"

  while (true) {
    const yyyy = cursor.getFullYear()
    const mm = String(cursor.getMonth() + 1).padStart(2, '0')
    const dd = String(cursor.getDate()).padStart(2, '0')
    const key = `${yyyy}-${mm}-${dd}`
    if (dates.has(key)) {
      streak++
      allowedSkipsRemaining = 0 // grace only applies on day 1
    } else if (streak === 0 && allowedSkipsRemaining > 0) {
      allowedSkipsRemaining--
    } else {
      break
    }
    cursor.setDate(cursor.getDate() - 1)
    if (streak > 365) break // safety
  }
  return streak
}
