import { notifyQuota } from './pro'
import type { ActivityLevel, BiologicalSex, BodyWeightEntry, CalorieEntry, Phase, PlannerInput, Profile, Supplement, WeightUnit, Workout } from '../types'
import { fmtWeight } from './liveWorkout'
import { loadFromStorage } from '../storage'
import { ageFromBirthDate, bmi as computeBmi, bmrMifflinStJeor, tdee as computeTdee } from './body'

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

export interface BackendUserContextBody {
  sex?: BiologicalSex
  age?: number
  heightCm?: number
  currentWeightKg?: number
  goalWeightKg?: number
  activityLevel?: ActivityLevel
  bmi?: number
  bmrKcal?: number
  tdeeKcal?: number
}

export interface BackendUserContext {
  phase?: {
    type: 'cutting' | 'bulking' | 'maintenance'
    startDate: string
    targetCalories: number
    notes?: string
  }
  body?: BackendUserContextBody
  supplements: { name: string; dosage: string; frequency: string; notes?: string }[]
  recentWorkouts: {
    date: string
    name: string
    duration: number
    exercises: { name: string; sets: number; reps: string; rpe?: number; done?: string }[]
  }[]
  recentCalories: { date: string; calories: number; protein: number }[]
}

/** Logged sets as compact text for the AI, in the user's unit: "135lb×10, 135lb×9". */
function performedText(e: Workout['exercises'][number], unit: WeightUnit): string | undefined {
  const sets = (e.log ?? []).filter((s) => s.done && s.reps)
  if (!sets.length) return undefined
  return sets
    .slice(0, 8)
    .map((s) => (s.weightKg ? `${fmtWeight(s.weightKg, unit)}${unit}×${s.reps}` : `${s.reps}`))
    .join(', ')
}

export function buildUserContext(args: {
  phases: Phase[]
  supplements: Supplement[]
  workouts: Workout[]
  calories: CalorieEntry[]
  profile?: Profile
  bodyWeights?: BodyWeightEntry[]
}): BackendUserContext {
  const unit = loadFromStorage<WeightUnit>('weightUnit', 'lb')
  const activePhase = args.phases.find((p) => !p.endDate)
  const body = buildBodyContext(args.profile, args.bodyWeights)
  return {
    phase: activePhase
      ? {
          type: activePhase.type,
          startDate: activePhase.startDate,
          targetCalories: activePhase.targetCalories,
          notes: activePhase.notes,
        }
      : undefined,
    body,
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
        rpe: typeof e.rpe === 'number' ? e.rpe : undefined,
        done: performedText(e, unit),
      })),
    })),
    recentCalories: args.calories.slice(0, 14).map((c) => ({
      date: c.date,
      calories: c.calories,
      protein: c.protein,
    })),
  }
}

function buildBodyContext(profile?: Profile, bodyWeights?: BodyWeightEntry[]): BackendUserContextBody | undefined {
  if (!profile) return undefined
  const latestWeight = bodyWeights && bodyWeights.length
    ? [...bodyWeights].sort((a, b) => (a.date < b.date ? 1 : -1))[0].weightKg
    : profile.startWeightKg
  const age = profile.birthDate ? ageFromBirthDate(profile.birthDate) : undefined
  const bmrKcal = bmrMifflinStJeor({
    sex: profile.sex,
    age,
    heightCm: profile.heightCm,
    weightKg: latestWeight,
  })
  const tdeeKcal = computeTdee(bmrKcal, profile.activityLevel)
  const bmiVal = latestWeight && profile.heightCm ? computeBmi(latestWeight, profile.heightCm) : 0
  const out: BackendUserContextBody = {
    sex: profile.sex,
    age,
    heightCm: profile.heightCm,
    currentWeightKg: latestWeight,
    goalWeightKg: profile.goalWeightKg,
    activityLevel: profile.activityLevel,
    bmi: bmiVal > 0 ? bmiVal : undefined,
    bmrKcal: bmrKcal > 0 ? bmrKcal : undefined,
    tdeeKcal: tdeeKcal > 0 ? tdeeKcal : undefined,
  }
  const hasAny = Object.values(out).some((v) => v !== undefined)
  return hasAny ? out : undefined
}

// Empty on the web (same origin). The native app sets VITE_API_BASE to the full site URL.
export const API_BASE: string = import.meta.env.VITE_API_BASE ?? ''

export async function authHeader(getIdToken?: () => Promise<string | null>): Promise<HeadersInit> {
  const headers: HeadersInit = { 'Content-Type': 'application/json' }
  if (getIdToken) {
    const token = await getIdToken()
    if (token) (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`
  }
  return headers
}

export interface AdminMetrics {
  serverStart: string
  uptimeSec: number
  totals: {
    requests: number
    successes: number
    errors: number
    inputTokens: number
    outputTokens: number
    costUsd: number
    uniqueUidsSeen: number
  }
  perEndpoint: Record<string, {
    requests: number
    successes: number
    errors: number
    errorRate: number
    inputTokens: number
    outputTokens: number
    costUsd: number
    avgLatencyMs: number
    p95LatencyMs: number
  }>
}

export interface AdminActivityEntry {
  ts: string
  uid: string
  email?: string
  endpoint: string
  status: number
  latencyMs: number
  tokens?: number
  costUsd?: number
  model?: string
}

export interface AdminErrorEntry {
  ts: string
  endpoint: string
  uid: string
  email?: string
  message: string
  stack?: string
}

export interface AdminUserView {
  uid: string
  email?: string
  displayName?: string
  photoURL?: string
  providerIds: string[]
  emailVerified: boolean
  disabled: boolean
  createdAt: string
  lastSignIn?: string
}

async function adminFetch<T>(path: string, getIdTokenFn?: () => Promise<string | null>): Promise<T> {
  const r = await fetch(`${API_BASE}${path}`, { headers: await authHeader(getIdTokenFn) })
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    notifyQuota(r.status, err)
    throw new Error((err as { error?: string }).error || `${path} failed (${r.status})`)
  }
  return (await r.json()) as T
}

export function fetchAdminMetrics(getIdTokenFn?: () => Promise<string | null>) {
  return adminFetch<AdminMetrics>('/api/admin/metrics', getIdTokenFn)
}

export function fetchAdminActivity(getIdTokenFn?: () => Promise<string | null>) {
  return adminFetch<{ activity: AdminActivityEntry[] }>('/api/admin/activity?limit=100', getIdTokenFn)
}

export function fetchAdminErrors(getIdTokenFn?: () => Promise<string | null>) {
  return adminFetch<{ errors: AdminErrorEntry[] }>('/api/admin/errors?limit=50', getIdTokenFn)
}

export function fetchAdminUsers(getIdTokenFn?: () => Promise<string | null>) {
  return adminFetch<{ users: AdminUserView[]; totalSeen: number }>('/api/admin/users?limit=1000', getIdTokenFn)
}

export async function checkBackend(): Promise<{ ok: boolean }> {
  try {
    const r = await fetch(`${API_BASE}/api/health`)
    if (!r.ok) return { ok: false }
    return { ok: true }
  } catch {
    return { ok: false }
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
    notifyQuota(r.status, err)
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
    notifyQuota(r.status, err)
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
    notifyQuota(r.status, err)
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
    notifyQuota(r.status, err)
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
    notifyQuota(r.status, err)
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
    notifyQuota(r.status, err)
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

// ---------- Account: plan, AI quota, deletion ----------

export interface AccountInfo {
  uid: string
  plan: 'free' | 'pro'
  usedToday: number
  limit: number
  remaining: number
  billing?: {
    enabled: boolean
    status: string | null
    hasCustomer: boolean
    monthlyCents: number
    yearlyCents: number
    currency: string
  }
}

export async function fetchAccount(getIdTokenFn?: () => Promise<string | null>): Promise<AccountInfo> {
  const r = await fetch(`${API_BASE}/api/me`, { headers: await authHeader(getIdTokenFn) })
  if (!r.ok) throw new Error(`Could not load account (${r.status})`)
  return (await r.json()) as AccountInfo
}

/** Permanently deletes the account and all cloud data. */
export async function deleteAccount(getIdTokenFn?: () => Promise<string | null>): Promise<void> {
  const r = await fetch(`${API_BASE}/api/account`, { method: 'DELETE', headers: await authHeader(getIdTokenFn) })
  if (!r.ok) {
    const err = await r.json().catch(() => ({ error: r.statusText }))
    notifyQuota(r.status, err)
    throw new Error((err as { error?: string }).error || `Delete failed (${r.status})`)
  }
}
