import type { PlannerInput, Workout, WorkoutExercise } from '../types'
import { exercises, type MuscleGroup, type Exercise } from '../data/exercises'
import { uid, todayISO } from '../storage'

const splitTargets: Record<PlannerInput['split'], MuscleGroup[]> = {
  push: ['chest', 'shoulders', 'triceps'],
  pull: ['back', 'biceps'],
  legs: ['quads', 'hamstrings', 'glutes', 'calves'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'],
  lower: ['quads', 'hamstrings', 'glutes', 'calves'],
  full: ['chest', 'back', 'quads', 'shoulders', 'core'],
}

// Working sets only — user does 1-2 warmup sets at ~70% of working weight on top.
const intensityScheme = {
  light: { compoundSets: 3, compoundReps: '12-15', isoSets: 2, isoReps: '15-20', rest: '90s' },
  moderate: { compoundSets: 3, compoundReps: '8-12', isoSets: 3, isoReps: '12-15', rest: '150s' },
  heavy: { compoundSets: 3, compoundReps: '4-6', isoSets: 3, isoReps: '8-10', rest: '240s' },
} as const

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function pickBalanced(pool: Exercise[], targets: MuscleGroup[], count: number): Exercise[] {
  const byMuscle = new Map<MuscleGroup, Exercise[]>()
  for (const m of targets) byMuscle.set(m, shuffle(pool.filter((e) => e.primary === m)))

  const picked: Exercise[] = []
  let safety = 0
  while (picked.length < count && safety < 200) {
    safety++
    let added = false
    for (const m of targets) {
      const list = byMuscle.get(m)!
      const next = list.shift()
      if (next) {
        picked.push(next)
        added = true
        if (picked.length >= count) break
      }
    }
    if (!added) break
  }
  return picked
}

export function generateWorkout(input: PlannerInput): Workout {
  const targets = splitTargets[input.split]
  const pool = exercises.filter(
    (e) => e.equipment.includes(input.equipment) && targets.includes(e.primary),
  )

  // Cap at 7 — longer durations mean more sets/longer rest, not more exercises.
  const exCount =
    input.duration <= 35 ? 4 : input.duration <= 50 ? 5 : input.duration <= 70 ? 6 : 7

  const compoundCount = Math.max(2, Math.ceil(exCount * 0.55))
  const isolationCount = Math.max(0, exCount - compoundCount)

  const compounds = pickBalanced(
    pool.filter((e) => e.compound),
    targets,
    compoundCount,
  )

  const isolations = pickBalanced(
    pool.filter((e) => !e.compound),
    targets,
    isolationCount,
  )

  const scheme = intensityScheme[input.intensity]
  const workoutExercises: WorkoutExercise[] = []

  for (const ex of compounds) {
    workoutExercises.push({
      name: ex.name,
      sets: scheme.compoundSets,
      reps: scheme.compoundReps,
      rest: scheme.rest,
    })
  }
  for (const ex of isolations) {
    workoutExercises.push({
      name: ex.name,
      sets: scheme.isoSets,
      reps: scheme.isoReps,
      rest: scheme.rest,
    })
  }

  return {
    id: uid(),
    date: todayISO(),
    name: `${capitalize(input.split)} • ${capitalize(input.intensity)}`,
    split: input.split,
    duration: input.duration,
    exercises: workoutExercises,
    notes:
      'Add 1-2 warmup sets per exercise at ~70% of your working weight. Those are on top of the prescribed working sets below.' +
      (input.notes ? `\n\nYour notes: ${input.notes}` : ''),
  }
}
