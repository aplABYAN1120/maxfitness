import type { ActivityLevel, BiologicalSex } from '../types'

export const CM_PER_INCH = 2.54
export const KG_PER_LB = 0.45359237
export const INCHES_PER_FOOT = 12

export function cmToFeetInches(cm: number): { ft: number; inches: number } {
  const totalInches = cm / CM_PER_INCH
  const ft = Math.floor(totalInches / INCHES_PER_FOOT)
  const inches = Math.round(totalInches - ft * INCHES_PER_FOOT)
  if (inches === 12) return { ft: ft + 1, inches: 0 }
  return { ft, inches }
}

export function feetInchesToCm(ft: number, inches: number): number {
  return Math.round((ft * INCHES_PER_FOOT + inches) * CM_PER_INCH * 10) / 10
}

export function lbToKg(lb: number): number {
  return Math.round(lb * KG_PER_LB * 100) / 100
}

export function kgToLb(kg: number): number {
  return Math.round((kg / KG_PER_LB) * 100) / 100
}

export function ageFromBirthDate(birthDate: string, asOf: Date = new Date()): number | undefined {
  const d = new Date(birthDate)
  if (Number.isNaN(d.getTime())) return undefined
  let age = asOf.getFullYear() - d.getFullYear()
  const m = asOf.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && asOf.getDate() < d.getDate())) age--
  return age >= 0 && age < 130 ? age : undefined
}

export function bmi(weightKg: number, heightCm: number): number {
  if (!weightKg || !heightCm) return 0
  const m = heightCm / 100
  return Math.round((weightKg / (m * m)) * 10) / 10
}

export function bmiCategory(b: number): 'underweight' | 'healthy' | 'overweight' | 'obese' | 'unknown' {
  if (!b) return 'unknown'
  if (b < 18.5) return 'underweight'
  if (b < 25) return 'healthy'
  if (b < 30) return 'overweight'
  return 'obese'
}

// Mifflin-St Jeor BMR (kcal/day). Returns 0 if any input missing.
export function bmrMifflinStJeor(args: {
  sex?: BiologicalSex
  age?: number
  heightCm?: number
  weightKg?: number
}): number {
  const { sex, age, heightCm, weightKg } = args
  if (!sex || !age || !heightCm || !weightKg) return 0
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age
  if (sex === 'male') return Math.round(base + 5)
  if (sex === 'female') return Math.round(base - 161)
  return Math.round(base - 78)
}

const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

export function tdee(bmrKcal: number, activity?: ActivityLevel): number {
  if (!bmrKcal) return 0
  const mult = activity ? ACTIVITY_MULTIPLIER[activity] : 1.2
  return Math.round(bmrKcal * mult)
}

export function targetCaloriesFromTDEE(tdeeKcal: number, phase: 'cutting' | 'bulking' | 'maintenance'): number {
  if (!tdeeKcal) return 0
  if (phase === 'cutting') return Math.round(tdeeKcal - 500)
  if (phase === 'bulking') return Math.round(tdeeKcal + 300)
  return tdeeKcal
}
