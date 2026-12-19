// Progress analytics from data the user already logs: per-exercise strength
// trends, plate math for barbell lifts, adaptive maintenance calories, swaps.
import type { BodyWeightEntry, CalorieEntry, PhaseType, WeightUnit, Workout } from '../types'
import { exercises, type Exercise } from '../data/exercises'
import { e1rm } from './liveWorkout'
import { kgToLb, targetCaloriesFromTDEE } from './body'

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

export interface ProgressPoint {
  date: string
  e1rmKg: number
  best: { weightKg: number; reps: number }
}

export interface ExerciseProgress {
  name: string
  points: ProgressPoint[] // oldest → newest, one per session
  bestE1rmKg: number
  lastDate: string
  sessions: number
}

/** One point per logged session per exercise: that session's best estimated 1RM. */
export function exerciseProgress(workouts: Workout[]): ExerciseProgress[] {
  const map = new Map<string, ExerciseProgress>()
  const sessions = workouts
    .filter((w) => w.session)
    .sort((a, b) => (a.session!.finishedAt).localeCompare(b.session!.finishedAt))
  for (const w of sessions) {
    for (const ex of w.exercises) {
      let best: ProgressPoint | null = null
      for (const s of ex.log ?? []) {
        if (!s.done || !s.reps || !s.weightKg) continue
        const v = e1rm(s.weightKg, s.reps)
        if (!best || v > best.e1rmKg) best = { date: w.date, e1rmKg: v, best: { weightKg: s.weightKg, reps: s.reps } }
      }
      if (!best) continue
      const key = norm(ex.name)
      const entry = map.get(key) ?? { name: ex.name, points: [], bestE1rmKg: 0, lastDate: '', sessions: 0 }
      entry.points.push(best)
      entry.bestE1rmKg = Math.max(entry.bestE1rmKg, best.e1rmKg)
      entry.lastDate = best.date
      entry.sessions += 1
      map.set(key, entry)
    }
  }
  return [...map.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.sessions - a.sessions)
}

// ---- Plates ----

const BARBELL = /barbell|bench press|back squat|front squat|deadlift|overhead press|military press|barbell row|hip thrust/i
const NOT_BARBELL = /dumbbell|\bdb\b|cable|machine|smith|kettlebell|band|trap bar/i

export const isBarbell = (name: string) => BARBELL.test(name) && !NOT_BARBELL.test(name)

const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] }
export const BAR = { lb: 45, kg: 20 }

/** Plates per side to load `weightKg` on a standard bar, in the user's unit.
 *  Returns null when the weight is at/below the bar; `leftover` > 0 when it can't be made exactly. */
export function platesPerSide(weightKg: number, unit: WeightUnit) {
  const total = unit === 'kg' ? weightKg : kgToLb(weightKg)
  let side = Math.round(((total - BAR[unit]) / 2) * 100) / 100
  if (side <= 0) return null
  const plates: number[] = []
  for (const p of PLATES[unit]) {
    while (side >= p - 1e-6) {
      plates.push(p)
      side = Math.round((side - p) * 100) / 100
    }
  }
  return { plates, leftover: side }
}

// ---- Adaptive maintenance (energy balance from the user's own logs) ----

const KCAL_PER_KG = 7700
const DAY = 86400000

export interface AdaptiveEstimate {
  tdee: number
  avgIntake: number
  days: number // food-logged days used
  weighIns: number
  trendKgPerWeek: number
  suggestedTarget: number
}

/** Least-squares slope of weight (kg/day) over the window. */
function slope(points: { t: number; y: number }[]) {
  const n = points.length
  const mx = points.reduce((s, p) => s + p.t, 0) / n
  const my = points.reduce((s, p) => s + p.y, 0) / n
  let num = 0
  let den = 0
  for (const p of points) {
    num += (p.t - mx) * (p.y - my)
    den += (p.t - mx) ** 2
  }
  return den ? num / den : 0
}

/**
 * Real maintenance = average intake − (weight trend × 7700 kcal/kg).
 * Needs ≥10 food-logged days and ≥4 weigh-ins spanning ≥10 days in the last 28 days;
 * otherwise returns null rather than guessing.
 */
export function adaptiveMaintenance(
  calories: CalorieEntry[],
  weights: BodyWeightEntry[],
  phase: PhaseType | undefined,
  today = new Date(),
): AdaptiveEstimate | null {
  const since = today.getTime() - 28 * DAY
  const food = calories.filter((c) => Date.parse(c.date) >= since && c.calories > 0)
  const w = weights
    .filter((x) => Date.parse(x.date) >= since && x.weightKg > 0)
    .map((x) => ({ t: Date.parse(x.date) / DAY, y: x.weightKg }))
  if (food.length < 10 || w.length < 4) return null
  const span = Math.max(...w.map((p) => p.t)) - Math.min(...w.map((p) => p.t))
  if (span < 10) return null
  const avgIntake = food.reduce((s, c) => s + c.calories, 0) / food.length
  const kgPerDay = slope(w)
  const tdee = Math.round((avgIntake - kgPerDay * KCAL_PER_KG) / 10) * 10
  if (tdee < 1200 || tdee > 5000) return null // implausible: logging gaps, not physiology
  return {
    tdee,
    avgIntake: Math.round(avgIntake),
    days: food.length,
    weighIns: w.length,
    trendKgPerWeek: kgPerDay * 7,
    suggestedTarget: targetCaloriesFromTDEE(tdee, phase ?? 'maintenance'),
  }
}

// ---- Swaps ----

function findExercise(name: string): Exercise | undefined {
  const n = norm(name)
  return (
    exercises.find((e) => norm(e.name) === n) ??
    exercises.find((e) => n.includes(norm(e.name)) || norm(e.name).includes(n))
  )
}

const KEYWORDS: [RegExp, Exercise['primary']][] = [
  [/bench|chest|fly|push-?up|dip|crossover/i, 'chest'],
  [/row|pull-?up|chin|pulldown|lat\b|deadlift/i, 'back'],
  [/overhead|shoulder|lateral|raise|military|arnold|face pull/i, 'shoulders'],
  [/curl/i, 'biceps'],
  [/tricep|pushdown|skull|extension|close-grip/i, 'triceps'],
  [/squat|leg press|lunge|leg extension|split/i, 'quads'],
  [/romanian|rdl|hamstring|leg curl|good morning/i, 'hamstrings'],
  [/glute|hip thrust|bridge/i, 'glutes'],
  [/calf/i, 'calves'],
  [/plank|crunch|ab\b|core|twist|leg raise/i, 'core'],
]

/** Alternatives that train the same main muscle, compound-for-compound when known. */
export function swapOptions(name: string, exclude: string[] = []): string[] {
  const known = findExercise(name)
  const muscle = known?.primary ?? KEYWORDS.find(([re]) => re.test(name))?.[1]
  if (!muscle) return []
  const skip = new Set([norm(name), ...exclude.map(norm), ...(known ? [norm(known.name)] : [])])
  const pool = exercises.filter((e) => e.primary === muscle && !skip.has(norm(e.name)))
  const same = known ? pool.filter((e) => e.compound === known.compound) : pool
  return (same.length >= 3 ? same : pool).slice(0, 8).map((e) => e.name)
}
