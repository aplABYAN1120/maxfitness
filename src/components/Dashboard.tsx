import { motion } from 'framer-motion'
import type { BodyWeightEntry, CalorieEntry, Phase, Profile, Supplement, Workout } from '../types'
import { daysBetween, todayISO } from '../storage'
import { Button, Card, itemVariants } from './ui'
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
  onJump,
  onOpenSnap,
  onStartWorkout,
  getIdToken,
}: Props) {
  const today = todayISO()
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
  const latestKg =
    [...bodyWeights].sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg ?? profile.startWeightKg ?? 0
  // Simple, defensible targets: ~1.8 g/kg protein, 25% of calories from fat, rest carbs.
  const proteinT = latestKg ? Math.round(latestKg * 1.8) : 0
  const fatT = target ? Math.round((target * 0.25) / 9) : 0
  const carbT = target ? Math.max(0, Math.round((target - proteinT * 4 - fatT * 9) / 4)) : 0
  const macros = [
    { key: 'protein', label: 'Protein', v: todayLog?.protein ?? 0, t: proteinT },
    { key: 'carbs', label: 'Carbs', v: todayLog?.carbs ?? 0, t: carbT },
    { key: 'fat', label: 'Fat', v: todayLog?.fat ?? 0, t: fatT },
  ]

  // This week, Monday first
  const now = new Date()
  const monday = new Date(now)
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7))
  const trainedDays = new Set(workouts.filter((w) => w.session).map((w) => w.date))
  const fedDays = new Set(calories.map((c) => c.date))
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const key = iso(d)
    return {
      key,
      dow: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      num: d.getDate(),
      trained: trainedDays.has(key),
      fed: fedDays.has(key),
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
    return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`
  }

  return (
    <div className="home">
      <motion.header className="home__head" variants={itemVariants}>
        <div>
          <p className="home__date">
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="home__hello">{profile.name ? `Hi, ${profile.name}` : 'Today'}</h1>
        </div>
        <span className={`home__streak ${streak ? '' : 'is-zero'}`} title="Days in a row with a workout or meal logged">
          <Icon name="flame" size={16} />
          {streak}
        </span>
      </motion.header>

      <motion.ol className="week" variants={itemVariants} aria-label="This week">
        {week.map((d) => (
          <li
            key={d.key}
            className={`week__day ${d.isToday ? 'is-today' : ''} ${d.future ? 'is-future' : ''}`}
            aria-label={`${d.key}${d.trained ? ', trained' : ''}${d.fed ? ', food logged' : ''}`}
          >
            <span className="week__dow">{d.dow}</span>
            <span className={`week__num ${d.trained ? 'is-trained' : d.fed ? 'is-fed' : ''}`}>{d.num}</span>
          </li>
        ))}
      </motion.ol>

      <motion.div variants={itemVariants}>
        <Card className="today">
          {target > 0 ? (
            <div className="today__kcal">
              <div>
                <p className="today__big">
                  {Math.abs(left).toLocaleString()}
                </p>
                <p className="today__label">{left >= 0 ? 'Calories left' : 'Calories over'}</p>
                <p className="today__sub">
                  {eaten.toLocaleString()} eaten · {target.toLocaleString()} goal
                </p>
              </div>
              <Ring value={eaten} max={target} over={left < 0}>
                <Icon name="flame" size={22} />
              </Ring>
            </div>
          ) : (
            <div className="today__kcal">
              <div>
                <p className="today__label">No calorie goal yet</p>
                <p className="today__sub">Start a cut, bulk or maintenance phase to get a daily number.</p>
              </div>
              <Button variant="ghost" onClick={() => onJump('phases')}>Set goal</Button>
            </div>
          )}
          <div className="macros">
            {macros.map((m) => (
              <div key={m.key} className={`macro macro--${m.key}`}>
                <p className="macro__val">
                  {Math.round(m.v)}
                  {m.t > 0 && <span>/{m.t}g</span>}
                </p>
                <p className="macro__label">{m.label}</p>
                <div className="macro__bar" aria-hidden="true">
                  <span style={{ width: `${m.t ? Math.min(100, (m.v / m.t) * 100) : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="today__snap" onClick={onOpenSnap}>
            <Icon name="camera" size={18} /> Log a meal
          </button>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card className="train">
          <div className="train__icon" aria-hidden="true">
            <Icon name={trainedToday ? 'check' : 'dumbbell'} size={22} />
          </div>
          <div className="train__text">
            {trainedToday ? (
              <>
                <p className="train__title">Trained today</p>
                <p className="train__sub">Nice. Log your food and recover.</p>
              </>
            ) : plannedToday ? (
              <>
                <p className="train__title">{plannedToday.name}</p>
                <p className="train__sub">
                  {plannedToday.exercises.length} exercises · about {plannedToday.duration} min
                </p>
              </>
            ) : (
              <>
                <p className="train__title">Today's workout</p>
                <p className="train__sub">
                  {lastDone ? `Last: ${lastDone.name}, ${ago(lastDone.date)}` : 'Nothing logged yet'}
                </p>
              </>
            )}
          </div>
          {!trainedToday &&
            (plannedToday && onStartWorkout ? (
              <Button onClick={() => onStartWorkout(plannedToday)}>
                <Icon name="play" size={14} /> Start
              </Button>
            ) : (
              <Button onClick={() => onJump('plan')}>Build</Button>
            ))}
        </Card>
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
        <motion.section className="recent" variants={itemVariants}>
          <div className="recent__head">
            <h2>Recent</h2>
            <button type="button" className="link-btn" onClick={() => onJump('history')}>See all</button>
          </div>
          <ul className="recent__list">
            {rows.map((r) => (
              <li key={r.kind + r.id} className="recent__row">
                <span className={`recent__icon recent__icon--${r.kind}`} aria-hidden="true">
                  <Icon name={r.kind === 'workout' ? 'dumbbell' : 'food'} size={20} />
                </span>
                <span className="recent__text">
                  <strong>{r.title}</strong>
                  <span>{r.sub}</span>
                </span>
                <span className="recent__when">{ago(r.when.includes('T') ? iso(new Date(r.when)) : r.when)}</span>
              </li>
            ))}
          </ul>
        </motion.section>
      )}
    </div>
  )
}

function Ring({ value, max, over, children }: { value: number; max: number; over?: boolean; children?: React.ReactNode }) {
  const size = 104
  const stroke = 9
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div className={`ring ${over ? 'is-over' : ''}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <motion.circle
          className="ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ring__center">{children}</span>
    </div>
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
