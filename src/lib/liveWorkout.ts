// Live workout: the in-gym logging session (sets, weights, rest timer, PRs).
// The in-progress draft lives in its own localStorage key, outside cloud sync,
// so a half-finished session survives the app being killed and never syncs
// partial data. Only the finished workout goes into `workouts` (which syncs).
import type { SetLog, WeightUnit, Workout, WorkoutExercise } from '../types'
import { kgToLb, lbToKg } from './body'

const DRAFT_KEY = 'maxfit-live:draft'

export interface LiveDraft {
  workout: Workout
  startedAt: string
  /** Rest timer end (epoch ms) — a timestamp, so it stays right after backgrounding. */
  restEndsAt: number | null
  restTotalSec: number
}

export function loadDraft(): LiveDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const d = JSON.parse(raw) as LiveDraft
    return d && d.workout && Array.isArray(d.workout.exercises) ? d : null
  } catch {
    return null
  }
}

export function saveDraft(d: LiveDraft | null) {
  try {
    if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
    else localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* storage full: the session still works in memory */
  }
}

/** "90s" · "150s" · "3min" · "2-3 min" · "60-90s" · "1:30" → seconds (upper bound of a range). */
export function parseRestSeconds(rest: string | undefined, fallback = 90): number {
  if (!rest) return fallback
  const s = rest.toLowerCase().replace(/\s+/g, '')
  const mmss = s.match(/(\d+):(\d{2})/)
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2])
  const nums = [...s.matchAll(/\d+(\.\d+)?/g)].map((m) => Number(m[0]))
  if (!nums.length) return fallback
  const n = Math.max(...nums)
  const isMin = /m(in)?/.test(s) && !/ms/.test(s)
  const sec = isMin ? n * 60 : n
  return sec >= 10 && sec <= 900 ? Math.round(sec) : fallback
}

/** "8-12" → {min:8,max:12}; "10" → {min:10,max:10}; "AMRAP"/"30s" → null. */
export function parseRepRange(reps: string): { min: number; max: number } | null {
  if (/s(ec)?\b|amrap|min/i.test(reps)) return null
  const nums = [...reps.matchAll(/\d+/g)].map((m) => Number(m[0]))
  if (!nums.length) return null
  return { min: Math.min(...nums), max: Math.max(...nums) }
}

/** Epley estimated one-rep max. */
export function e1rm(weightKg: number, reps: number) {
  if (reps <= 0 || weightKg <= 0) return 0
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30)
}

const norm = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')

const doneSets = (ex: WorkoutExercise) =>
  (ex.log ?? []).filter((s) => s.done && s.reps != null && s.reps > 0) as (SetLog & { reps: number })[]

/** Most recent logged performance of an exercise (by name), excluding `excludeId`. */
export function lastPerformance(name: string, workouts: Workout[], excludeId?: string) {
  const key = norm(name)
  const sorted = [...workouts].sort((a, b) => (b.session?.finishedAt ?? b.date).localeCompare(a.session?.finishedAt ?? a.date))
  for (const w of sorted) {
    if (w.id === excludeId || !w.session) continue
    const ex = w.exercises.find((e) => norm(e.name) === key)
    if (!ex) continue
    const sets = doneSets(ex)
    if (sets.length) return { date: w.date, sets, target: ex.reps }
  }
  return null
}

/** Best estimated 1RM ever logged for an exercise, excluding `excludeId`. */
export function bestE1rm(name: string, workouts: Workout[], excludeId?: string) {
  const key = norm(name)
  let best = 0
  for (const w of workouts) {
    if (w.id === excludeId || !w.session) continue
    for (const ex of w.exercises) {
      if (norm(ex.name) !== key) continue
      for (const s of doneSets(ex)) best = Math.max(best, e1rm(s.weightKg ?? 0, s.reps))
    }
  }
  return best
}

/** Suggest a small jump when every set last time hit the top of the rep range. */
export function overloadHint(
  last: ReturnType<typeof lastPerformance>,
  targetReps: string,
  unit: WeightUnit,
): number | null {
  if (!last) return null
  const range = parseRepRange(targetReps)
  if (!range) return null
  const weighted = last.sets.filter((s) => (s.weightKg ?? 0) > 0)
  if (weighted.length < last.sets.length || !weighted.length) return null
  if (!weighted.every((s) => s.reps >= range.max)) return null
  const top = Math.max(...weighted.map((s) => s.weightKg ?? 0))
  // +5 lb or +2.5 kg, returned in kg.
  return unit === 'lb' ? lbToKg(roundTo(kgToLb(top) + 5, 2.5)) : roundTo(top + 2.5, 1.25)
}

export const roundTo = (v: number, step: number) => Math.round(v / step) * step

/** Display a kg value in the user's unit, trimmed ("135", "61.5"). */
export function fmtWeight(kg: number | null | undefined, unit: WeightUnit) {
  if (kg == null) return ''
  const v = unit === 'kg' ? kg : kgToLb(kg)
  const r = Math.round(v * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}

export function toKg(value: number, unit: WeightUnit) {
  return unit === 'kg' ? value : lbToKg(value)
}

/** New session from a planned workout: empty set rows sized to the plan. */
export function startFrom(plan: Workout, newId: string): LiveDraft {
  return {
    workout: {
      ...plan,
      id: newId,
      session: undefined,
      exercises: plan.exercises.map((ex) => ({
        name: ex.name,
        sets: ex.sets,
        reps: ex.reps,
        rest: ex.rest,
        notes: ex.notes,
        log: Array.from({ length: Math.max(1, ex.sets) }, () => ({ weightKg: null, reps: null, done: false })),
      })),
    },
    startedAt: new Date().toISOString(),
    restEndsAt: null,
    restTotalSec: 0,
  }
}

/** Finalize: keep only completed sets, compute volume + PRs. */
export function finish(draft: LiveDraft, history: Workout[], date: string): Workout {
  let setsDone = 0
  let volumeKg = 0
  const prs: string[] = []
  const exercises = draft.workout.exercises
    .map((ex) => {
      const log = (ex.log ?? []).filter((s) => s.done)
      setsDone += log.length
      let sessionBest = 0
      for (const s of log) {
        volumeKg += (s.weightKg ?? 0) * (s.reps ?? 0)
        sessionBest = Math.max(sessionBest, e1rm(s.weightKg ?? 0, s.reps ?? 0))
      }
      const prev = bestE1rm(ex.name, history, draft.workout.id)
      if (prev > 0 && sessionBest > prev + 0.01) prs.push(ex.name)
      return { ...ex, sets: log.length || ex.sets, log }
    })
    .filter((ex) => ex.log.length > 0)

  const finishedAt = new Date().toISOString()
  const mins = Math.max(1, Math.round((Date.parse(finishedAt) - Date.parse(draft.startedAt)) / 60000))
  return {
    ...draft.workout,
    date,
    duration: mins,
    exercises,
    session: { startedAt: draft.startedAt, finishedAt, setsDone, volumeKg: Math.round(volumeKg * 100) / 100, prs },
  }
}

export function fmtClock(totalSec: number) {
  const s = Math.max(0, Math.round(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
