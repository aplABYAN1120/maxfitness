export type PhaseType = 'cutting' | 'bulking' | 'maintenance'
export type SplitType = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full'
export type Equipment = 'gym' | 'dumbbells' | 'bodyweight'
export type Intensity = 'light' | 'moderate' | 'heavy'

export interface Phase {
  id: string
  type: PhaseType
  startDate: string
  endDate?: string
  targetCalories: number
  notes?: string
}

export interface Supplement {
  id: string
  name: string
  dosage: string
  frequency: string
  startDate: string
  active: boolean
  notes?: string
}

export interface Meal {
  id: string
  date: string
  ts: string
  name: string
  description?: string
  calories: number
  protein: number
  carbs: number
  fat: number
  confidence?: 'low' | 'medium' | 'high'
  servingNote?: string
  source: 'photo' | 'manual'
  thumbnailDataUrl?: string
}

export interface CalorieEntry {
  id: string
  date: string
  calories: number
  protein: number
  carbs: number
  fat: number
  notes?: string
  meals?: Meal[]
}

/** One logged set. Weight is stored in kg (displayed in the user's unit). */
export interface SetLog {
  weightKg: number | null
  reps: number | null
  done: boolean
}

export interface WorkoutExercise {
  name: string
  sets: number
  reps: string
  rest: string
  notes?: string
  rpe?: number
  /** What was actually lifted (present once the workout was done in Live mode). */
  log?: SetLog[]
}

export interface WorkoutSession {
  startedAt: string
  finishedAt: string
  setsDone: number
  volumeKg: number
  /** Exercise names that set a new estimated-1RM record. */
  prs: string[]
}

export interface Workout {
  id: string
  date: string
  name: string
  split: SplitType
  duration: number
  exercises: WorkoutExercise[]
  notes?: string
  /** Present when the workout was actually performed and logged. */
  session?: WorkoutSession
}

export interface PlannerInput {
  split: SplitType
  equipment: Equipment
  duration: number
  intensity: Intensity
  notes?: string
}

export interface PlannerLog {
  id: string
  timestamp: string
  input: PlannerInput
  output: Workout
}

export type BiologicalSex = 'female' | 'male' | 'other' | 'prefer_not_to_say'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'

export interface Profile {
  name: string
  goal: string
  sex?: BiologicalSex
  birthDate?: string
  heightCm?: number
  startWeightKg?: number
  goalWeightKg?: number
  activityLevel?: ActivityLevel
  onboardedAt?: string
}

export interface BodyWeightEntry {
  id: string
  date: string
  weightKg: number
  weightLb?: number
  notes?: string
}

export type WeightUnit = 'kg' | 'lb'
