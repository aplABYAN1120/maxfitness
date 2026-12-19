import { motion } from 'framer-motion'
import type { BodyWeightEntry, CalorieEntry, Phase, Profile, Supplement, WeightUnit, Workout } from '../types'
import { daysBetween, todayISO } from '../storage'
import { kgToLb } from '../lib/body'
import { Card, itemVariants } from './ui'
import type { Tab } from './Nav'
import { Insights } from './Insights'
import { Icon, type IconName } from './Icon'

interface Props {
  profile: Profile
  phases: Phase[]
  supplements: Supplement[]
  calories: CalorieEntry[]
  workouts: Workout[]
  bodyWeights: BodyWeightEntry[]
  aiAvailable: boolean
  unit?: WeightUnit
  onJump: (t: Tab) => void
  onOpenSnap: () => void
  onStartWorkout?: (w: Workout) => void
  getIdToken?: () => Promise<string | null>
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function Dashboard({
  profile,
  phases,
  supplements,
  calories,
  workouts,
  bodyWeights,
  aiAvailable,
  unit = 'lb',
  onJump,
  onOpenSnap,
  onStartWorkout,
  getIdToken,
}: Props) {
  const today = todayISO()
  const now = new Date()
  const activePhase = phases.find((p) => !p.endDate)
  const todayLog = calories.find((c) => c.date === today)
  const lastDone = workouts.find((w) => w.session)
  const plannedToday = workouts.find((w) => w.date === today && !w.session)
  const trainedToday = workouts.some((w) => w.date === today && w.session)
  const streak = currentStreak({ workouts, calories })

  // Today's numbers
  const target = activePhase?.targetCalories ?? 0
  const eaten = todayLog?.calories ?? 0
  const left = target - eaten
  const weights = [...bodyWeights].sort((a, b) => b.date.localeCompare(a.date))
  const latestKg = weights[0]?.weightKg ?? profile.startWeightKg ?? 0
  // Simple, defensible targets: ~1.8 g/kg protein, 25% of calories from fat, rest carbs.
  const proteinT = latestKg ? Math.round(latestKg * 1.8) : 0
  const fatT = target ? Math.round((target * 0.25) / 9) : 0
  const carbT = target ? Math.max(0, Math.round((target - proteinT * 4 - fatT * 9) / 4)) : 0
  const protein = todayLog?.protein ?? 0

  const rings = [
    { key: 'eat', label: 'Eat', v: eaten, t: target, unit: 'kcal' },
    { key: 'protein', label: 'Protein', v: Math.round(protein), t: proteinT, unit: 'g' },
    { key: 'train', label: 'Train', v: trainedToday ? 1 : 0, t: 1, unit: trainedToday ? 'done' : 'workout' },
  ]

  // Weight change over the last 7 days
  const weekAgo = new Date(now)
  weekAgo.setDate(now.getDate() - 7)
  const older = weights.find((w) => w.date <= iso(weekAgo))
  const showW = (kg: number) => (unit === 'kg' ? kg : kgToLb(kg))
  const weightDelta = weights[0] && older ? showW(weights[0].weightKg) - showW(older.weightKg) : null

  // This week, Monday first: each day gets a small ring (food vs goal) and a dot if trained
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7))
  const trainedDays = new Set(workouts.filter((w) => w.session).map((w) => w.date))
  const kcalByDay = new Map(calories.map((c) => [c.date, c.calories]))
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const key = iso(d)
    const kcal = kcalByDay.get(key) ?? 0
    return {
      key,
      dow: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      pct: target ? Math.min(1, kcal / target) : kcal ? 1 : 0,
      trained: trainedDays.has(key),
      isToday: key === today,
      future: key > today,
    }
  })

  // Recent activity: workouts + meals, newest first
  type Row = { id: string; when: string; title: string; sub: string; kind: 'workout' | 'meal' }
  const rows: Row[] = [
    ...workouts
      .filter((w) => w.session)
      .slice(0, 4)
      .map((w) => ({
        id: w.id,
        when: w.session?.finishedAt ?? w.date,
        title: w.name,
        sub: `${w.session?.setsDone ?? 0} sets · ${w.exercises.length} exercises`,
        kind: 'workout' as const,
      })),
    ...calories
      .flatMap((c) => c.meals ?? [])
      .map((m) => ({
        id: m.id,
        when: m.ts,
        title: m.name,
        sub: `${m.calories} kcal · ${m.protein}g protein`,
        kind: 'meal' as const,
      })),
  ]
    .sort((a, b) => b.when.localeCompare(a.when))
    .slice(0, 4)

  // First-run checklist: the three things that make the app useful. Hidden once all are done.
  const steps = [
    { done: workouts.length > 0, label: 'Get your first workout', hint: 'AI builds it for your goal and equipment.', action: () => onJump('plan'), cta: 'Build it' },
    { done: workouts.some((w) => w.session), label: 'Log your sets', hint: 'Open the workout and tap Start. Sets, reps, rest timer.', action: () => onJump(workouts.length ? 'history' : 'plan'), cta: 'Start' },
    { done: calories.length > 0, label: 'Log a meal', hint: 'Snap a photo and the AI estimates calories and protein.', action: onOpenSnap, cta: 'Snap' },
  ]
  const doneCount = steps.filter((x) => x.done).length
  const hasData = workouts.length + calories.length >= 3
  const ago = (d: string) => {
    const n = daysBetween(d)
    return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : `${n} days ago`
  }
  const initial = (profile.name || 'M').trim().charAt(0).toUpperCase()

  const workoutTile = trainedToday
    ? { value: 'Done', sub: 'Trained today. Eat and recover.', act: () => onJump('history') }
    : plannedToday
      ? {
          value: plannedToday.name,
          sub: `${plannedToday.exercises.length} exercises · ${plannedToday.duration} min`,
          act: () => (onStartWorkout ? onStartWorkout(plannedToday) : onJump('history')),
        }
      : {
          value: lastDone ? lastDone.name : 'Build one',
          sub: lastDone ? `Last done ${ago(lastDone.date).toLowerCase()}` : 'AI plans it for you',
          act: () => onJump('plan'),
        }

  return (
    <div className="sum">
      <motion.header className="sum__head" variants={itemVariants}>
        <div>
          <p className="sum__date">
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="sum__title">Summary</h1>
        </div>
        <button type="button" className="sum__avatar" aria-label="Settings" onClick={() => onJump('settings')}>
          {initial}
        </button>
      </motion.header>

      <motion.ol className="sum__week" variants={itemVariants} aria-label="This week">
        {week.map((d) => (
          <li
            key={d.key}
            className={`sum__day ${d.isToday ? 'is-today' : ''} ${d.future ? 'is-future' : ''}`}
            aria-label={`${d.key}${d.trained ? ', trained' : ''}${d.pct ? ', food logged' : ''}`}
          >
            <span className="sum__dow">{d.dow}</span>
            <MiniRing pct={d.future ? 0 : d.pct} trained={d.trained} />
          </li>
        ))}
      </motion.ol>

      <motion.div variants={itemVariants}>
        <Card className="sum__card sum__today">
          <div className="sum__rings">
            <RingStack values={rings.map((r) => (r.t ? r.v / r.t : 0))} />
            <dl className="sum__legend">
              {rings.map((r) => (
                <div key={r.key} className={`sum__lg sum__lg--${r.key}`}>
                  <dt>{r.label}</dt>
                  <dd>
                    {r.key === 'train' ? (
                      <>{r.v}<span>/1 {r.unit === 'done' ? 'workout' : r.unit}</span></>
                    ) : r.t ? (
                      <>
                        {r.v.toLocaleString()}
                        <span>/{r.t.toLocaleString()} {r.unit}</span>
                      </>
                    ) : (
                      <>
                        {r.v.toLocaleString()}
                        <span> {r.unit}</span>
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="sum__foot">
            {target > 0 ? (
              <p>
                <strong>{Math.abs(left).toLocaleString()} kcal</strong> {left >= 0 ? 'left today' : 'over today'}
              </p>
            ) : (
              <button type="button" className="sum__link" onClick={() => onJump('phases')}>
                Set a calorie goal <Icon name="chevron" size={14} />
              </button>
            )}
            <button type="button" className="sum__snap" onClick={onOpenSnap}>
              <Icon name="camera" size={17} /> Log meal
            </button>
          </div>
        </Card>
      </motion.div>

      <motion.h2 className="sum__section" variants={itemVariants}>Highlights</motion.h2>
      <motion.div className="sum__tiles" variants={itemVariants}>
        <Tile icon="dumbbell" tone="train" label="Workout" value={workoutTile.value} sub={workoutTile.sub} onClick={workoutTile.act} />
        <Tile icon="flame" tone="eat" label="Streak" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} sub="Logging in a row" onClick={() => onJump('history')} />
        <Tile
          icon="scale"
          tone="protein"
          label="Weight"
          value={latestKg ? `${showW(latestKg).toFixed(1)} ${unit}` : 'Add one'}
          sub={weightDelta == null ? 'Weigh in to see a trend' : `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} ${unit} this week`}
          onClick={() => onJump('body')}
        />
        <Tile
          icon="food"
          tone="carbs"
          label="Carbs · Fat"
          value={`${Math.round(todayLog?.carbs ?? 0)} · ${Math.round(todayLog?.fat ?? 0)} g`}
          sub={target ? `Goal ${carbT} · ${fatT} g` : 'Set a goal for targets'}
          onClick={() => onJump('calories')}
        />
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

      {rows.length > 0 && (
        <motion.section variants={itemVariants}>
          <div className="sum__sechead">
            <h2 className="sum__section">Recent</h2>
            <button type="button" className="sum__link" onClick={() => onJump('history')}>Show all</button>
          </div>
          <ul className="ios-list">
            {rows.map((r) => (
              <li key={r.kind + r.id} className="ios-list__row">
                <span className={`ios-list__icon ios-list__icon--${r.kind}`} aria-hidden="true">
                  <Icon name={r.kind === 'workout' ? 'dumbbell' : 'food'} size={17} />
                </span>
                <span className="ios-list__text">
                  <strong>{r.title}</strong>
                  <span>{r.sub}</span>
                </span>
                <span className="ios-list__detail">{ago(r.when.includes('T') ? iso(new Date(r.when)) : r.when)}</span>
              </li>
            ))}
          </ul>
        </motion.section>
      )}
    </div>
  )
}

function Tile({
  icon,
  tone,
  label,
  value,
  sub,
  onClick,
}: {
  icon: IconName
  tone: string
  label: string
  value: string
  sub: string
  onClick: () => void
}) {
  return (
    <button type="button" className={`sum__tile sum__tile--${tone}`} onClick={onClick}>
      <span className="sum__tile-head">
        <span className="sum__tile-label">
          <Icon name={icon} size={15} /> {label}
        </span>
        <Icon name="chevron" size={14} className="sum__tile-chev" />
      </span>
      <span className="sum__tile-value">{value}</span>
      <span className="sum__tile-sub">{sub}</span>
    </button>
  )
}

/** Three concentric progress rings: eat, protein, train. */
function RingStack({ values }: { values: number[] }) {
  const size = 132
  const stroke = 13
  const gap = 3
  return (
    <svg className="ringstack" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {values.map((v, i) => {
        const r = size / 2 - stroke / 2 - i * (stroke + gap)
        const c = 2 * Math.PI * r
        const pct = Math.max(0, Math.min(1, v))
        return (
          <g key={i} className={`ringstack__ring ringstack__ring--${i}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            <circle className="ringstack__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
            <motion.circle
              className="ringstack__fill"
              cx={size / 2}
              cy={size / 2}
              r={r}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - pct) }}
              transition={{ duration: 1, delay: 0.1 * i, ease: [0.16, 1, 0.3, 1] }}
              style={{ opacity: pct > 0 ? 1 : 0 }}
            />
          </g>
        )
      })}
    </svg>
  )
}

function MiniRing({ pct, trained }: { pct: number; trained: boolean }) {
  const size = 30
  const stroke = 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="miniring">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="miniring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        {pct > 0 && (
          <circle
            className="miniring__fill"
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      {trained && <span className="miniring__dot" />}
    </span>
  )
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
  const cursor = new Date()
  let streak = 0
  let allowedSkipsRemaining = 1 // grace day for "haven't logged today yet"

  while (true) {
    const key = iso(cursor)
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
