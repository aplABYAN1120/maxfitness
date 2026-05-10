import type { CalorieEntry, Phase, PlannerInput, Supplement, Workout } from '../types'

export interface UsageInfo {
  inputTokens: number
  outputTokens: number
  totalTokens: number
  costUsd: number
}

export interface InsightsResponse {
  headline: string
  observations: string[]
  recommendations: string[]
  nextAction: string
}

export interface MealAnalysis {
  name: string
  description: string
  calories: number
  protein: number
  carbs: number
  fat: number
  confidence: 'low' | 'medium' | 'high'
  servingNote: string
  warnings: string[]
}

export interface BackendUserContext {
  phase?: {
    type: 'cutting' | 'bulking' | 'maintenance'
    startDate: string
    targetCalories: number
    notes?: string
  }
  supplements: { name: string; dosage: string; frequency: string; notes?: string }[]
  recentWorkouts: {
    date: string
    name: string
    duration: number
    exercises: { name: string; sets: number; reps: string; rpe?: number }[]
  }[]
  recentCalories: { date: string; calories: number; protein: number }[]
}

export function buildUserContext(args: {
  phases: Phase[]
  supplements: Supplement[]
  workouts: Workout[]
  calories: CalorieEntry[]
}): BackendUserContext {
  const activePhase = args.phases.find((p) => !p.endDate)
  return {
    phase: activePhase
      ? {
          type: activePhase.type,
          startDate: activePhase.startDate,
          targetCalories: activePhase.targetCalories,
          notes: activePhase.notes,
        }
      : undefined,
    supplements: args.supplements
      .filter((s) => s.active)
      .map((s) => ({ name: s.name, dosage: s.dosage, frequency: s.frequency, notes: s.notes })),
    recentWorkouts: args.workouts.slice(0, 10).map((w) => ({
      date: w.date,
      name: w.name,
      duration: w.duration,
      exercises: w.exercises.map((e) => ({
        name: e.name,
        sets: e.sets,
        reps: e.reps,
        rpe: typeof (e as Workout['exercises'][number] & { rpe?: number }).rpe === 'number'
          ? (e as Workout['exercises'][number] & { rpe?: number }).rpe
          : undefined,
      })),
    })),
    recentCalories: args.calories.slice(0, 14).map((c) => ({
      date: c.date,
      calories: c.calories,
      protein: c.protein,
    })),
  }
}

const API_BASE = ''

async function authHeader(getIdToken?: () => Promise<string | null>): Promise<HeadersInit> {
  const headers: HeadersInit = { 'Content-Type': 'application/json' }
  if (getIdToken) {
    const token = await getIdToken()
    if (token) (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`
  }
  return headers
}

export async function checkBackend(): Promise<{ ok: boolean; geminiConfigured: boolean }> {
  try {
    const r = await fetch(`${API_BASE}/api/health`)
    if (!r.ok) return { ok: false, geminiConfigured: false }
    const data = (await r.json()) as { ok: boolean; geminiConfigured: boolean }
    return data
  } catch {
    return { ok: false, geminiConfigured: false }
  }
}

export async function generateAIWorkout(
  input: PlannerInput,
  context: BackendUserContext,
  getIdToken?: () => Promise<string | null>,
): Promise<{
  name: string
  duration: number
  notes: string
  exercises: Workout['exercises']
  usage: UsageInfo
}> {
  const r = await fetch(`${API_BASE}/api/workout`, {
    method: 'POST',
    headers: await authHeader(getIdToken),
    body: JSON.stringify({ input, context }),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    throw new Error((err as { error?: string }).error || `Workout request failed (${r.status})`)
  }
  const data = (await r.json()) as {
    workout: { name: string; duration: number; notes: string; exercises: Workout['exercises'] }
    usage: UsageInfo
  }
  return { ...data.workout, usage: data.usage }
}

export async function parseMealText(
  text: string,
  getIdToken?: () => Promise<string | null>,
): Promise<{ meal: MealAnalysis; usage: UsageInfo }> {
  const r = await fetch(`${API_BASE}/api/parse-meal`, {
    method: 'POST',
    headers: await authHeader(getIdToken),
    body: JSON.stringify({ text }),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    throw new Error((err as { error?: string }).error || `Meal parse failed (${r.status})`)
  }
  return (await r.json()) as { meal: MealAnalysis; usage: UsageInfo }
}

export async function improveWorkout(
  input: PlannerInput,
  current: { name: string; duration: number; notes?: string; exercises: Workout['exercises'] },
  guidance: string,
  context: BackendUserContext,
  getIdToken?: () => Promise<string | null>,
): Promise<{
  name: string
  duration: number
  notes: string
  exercises: Workout['exercises']
  usage: UsageInfo
}> {
  const r = await fetch(`${API_BASE}/api/improve-workout`, {
    method: 'POST',
    headers: await authHeader(getIdToken),
    body: JSON.stringify({ input, current, guidance, context }),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    throw new Error((err as { error?: string }).error || `Improve failed (${r.status})`)
  }
  const data = (await r.json()) as {
    workout: { name: string; duration: number; notes: string; exercises: Workout['exercises'] }
    usage: UsageInfo
  }
  return { ...data.workout, usage: data.usage }
}

export async function analyzeMeal(
  imageBase64: string,
  mimeType: string,
  note: string | undefined,
  getIdToken?: () => Promise<string | null>,
): Promise<{ meal: MealAnalysis; usage: UsageInfo }> {
  const r = await fetch(`${API_BASE}/api/snap-meal`, {
    method: 'POST',
    headers: await authHeader(getIdToken),
    body: JSON.stringify({ imageBase64, mimeType, note }),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    throw new Error((err as { error?: string }).error || `Meal analysis failed (${r.status})`)
  }
  return (await r.json()) as { meal: MealAnalysis; usage: UsageInfo }
}

export async function fetchInsights(
  context: BackendUserContext,
  getIdToken?: () => Promise<string | null>,
): Promise<{ insights: InsightsResponse; usage: UsageInfo }> {
  const r = await fetch(`${API_BASE}/api/insights`, {
    method: 'POST',
    headers: await authHeader(getIdToken),
    body: JSON.stringify({ context }),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    throw new Error((err as { error?: string }).error || `Insights request failed (${r.status})`)
  }
  return (await r.json()) as { insights: InsightsResponse; usage: UsageInfo }
}

export async function* streamCoach(
  history: { role: 'user' | 'assistant'; content: string }[],
  context: BackendUserContext,
  getIdToken?: () => Promise<string | null>,
): AsyncGenerator<{ delta?: string; usage?: UsageInfo }, void, unknown> {
  const r = await fetch(`${API_BASE}/api/coach`, {
    method: 'POST',
    headers: await authHeader(getIdToken),
    body: JSON.stringify({ history, context }),
  })

  if (!r.ok || !r.body) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    throw new Error((err as { error?: string }).error || `Coach request failed (${r.status})`)
  }

  const reader = r.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })

    let idx: number
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const event = buf.slice(0, idx).trim()
      buf = buf.slice(idx + 2)
      if (!event.startsWith('data: ')) continue
      const payload = event.slice(6).trim()
      if (payload === '[DONE]') return
      try {
        const obj = JSON.parse(payload) as { delta?: string; usage?: UsageInfo; error?: string }
        if (obj.error) throw new Error(obj.error)
        yield obj
      } catch (e) {
        if (e instanceof Error && e.message.startsWith('Coach')) throw e
        // Ignore parse errors on malformed events
      }
    }
  }
}
