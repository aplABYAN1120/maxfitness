import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const stepTransition = { type: 'spring' as const, stiffness: 320, damping: 32, mass: 0.7 }
const stepVariants = {
  enter: { opacity: 0, x: 18, scale: 0.985 },
  center: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: -14, scale: 0.985 },
}
import type { ActivityLevel, BiologicalSex, BodyWeightEntry, Phase, PhaseType, Profile, WeightUnit } from '../types'
import { todayISO, uid } from '../storage'
import { Button, Field, Pill } from './ui'
import {
  ageFromBirthDate,
  bmrMifflinStJeor,
  cmToFeetInches,
  feetInchesToCm,
  kgToLb,
  lbToKg,
  targetCaloriesFromTDEE,
  tdee,
} from '../lib/body'

interface Props {
  initialName?: string
  onComplete: (data: { profile: Profile; phase?: Phase; initialWeight?: BodyWeightEntry; weightUnit?: WeightUnit }) => void
}

const PHASE_OPTS: { id: PhaseType; label: string; tone: 'rose' | 'lime' | 'cyan'; defaultKcal: number; desc: string }[] = [
  { id: 'cutting', label: 'Cutting', tone: 'rose', defaultKcal: 2200, desc: 'Lose fat in a calorie deficit' },
  { id: 'bulking', label: 'Bulking', tone: 'lime', defaultKcal: 3200, desc: 'Build muscle in a calorie surplus' },
  { id: 'maintenance', label: 'Maintenance', tone: 'cyan', defaultKcal: 2700, desc: 'Hold weight, dial in habits' },
]

const GOAL_OPTS = [
  'Get stronger',
  'Build muscle',
  'Lose fat',
  'Stay fit',
  'Train for an event',
]

const SEX_OPTS: { id: BiologicalSex; label: string }[] = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'other', label: 'Other' },
  { id: 'prefer_not_to_say', label: 'Prefer not to say' },
]

const ACTIVITY_OPTS: { id: ActivityLevel; label: string; desc: string }[] = [
  { id: 'sedentary', label: 'Sedentary', desc: 'Desk job, little walking' },
  { id: 'light', label: 'Light', desc: '1-3 workouts / week' },
  { id: 'moderate', label: 'Moderate', desc: '3-5 workouts / week' },
  { id: 'active', label: 'Active', desc: '6-7 workouts / week' },
  { id: 'very_active', label: 'Very active', desc: 'Daily, plus physical job' },
]

type Step = 1 | 2 | 3 | 4

export function Onboarding({ initialName, onComplete }: Props) {
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState(initialName ?? '')
  const [goal, setGoal] = useState('')

  // Step 3 — body
  const [sex, setSex] = useState<BiologicalSex | ''>('')
  const [birthDate, setBirthDate] = useState('')
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('ft') // matches the lb default
  const [heightCm, setHeightCm] = useState<string>('')
  const [heightFt, setHeightFt] = useState<string>('')
  const [heightIn, setHeightIn] = useState<string>('')
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('lb')
  const [currentWeight, setCurrentWeight] = useState<string>('')
  const [goalWeight, setGoalWeight] = useState<string>('')
  const [activity, setActivity] = useState<ActivityLevel>('moderate')

  // Step 4 — phase
  const [skipPhase, setSkipPhase] = useState(false)
  const [phaseType, setPhaseType] = useState<PhaseType>('maintenance')
  const [calories, setCalories] = useState<number>(0)
  const [caloriesTouched, setCaloriesTouched] = useState(false)

  const resolvedHeightCm = useMemo<number | undefined>(() => {
    if (heightUnit === 'cm') {
      const n = Number(heightCm)
      return Number.isFinite(n) && n > 0 ? n : undefined
    }
    const f = Number(heightFt)
    const i = Number(heightIn || '0')
    if (!Number.isFinite(f) || f <= 0) return undefined
    return feetInchesToCm(f, Number.isFinite(i) ? i : 0)
  }, [heightUnit, heightCm, heightFt, heightIn])

  const resolvedCurrentKg = useMemo<number | undefined>(() => {
    const n = Number(currentWeight)
    if (!Number.isFinite(n) || n <= 0) return undefined
    return weightUnit === 'kg' ? n : lbToKg(n)
  }, [currentWeight, weightUnit])

  const resolvedGoalKg = useMemo<number | undefined>(() => {
    const n = Number(goalWeight)
    if (!Number.isFinite(n) || n <= 0) return undefined
    return weightUnit === 'kg' ? n : lbToKg(n)
  }, [goalWeight, weightUnit])

  const age = useMemo(() => (birthDate ? ageFromBirthDate(birthDate) : undefined), [birthDate])
  const bmrKcal = useMemo(
    () =>
      bmrMifflinStJeor({
        sex: sex || undefined,
        age,
        heightCm: resolvedHeightCm,
        weightKg: resolvedCurrentKg,
      }),
    [sex, age, resolvedHeightCm, resolvedCurrentKg],
  )
  const tdeeKcal = useMemo(() => tdee(bmrKcal, activity), [bmrKcal, activity])

  const bodyComplete = Boolean(sex && birthDate && resolvedHeightCm && resolvedCurrentKg && age)
  const missingBody = [
    !sex && 'sex',
    !(birthDate && age) && 'date of birth',
    !resolvedHeightCm && 'height',
    !resolvedCurrentKg && 'current weight',
  ].filter(Boolean) as string[]

  function pickPhase(p: PhaseType) {
    setPhaseType(p)
    if (!caloriesTouched) {
      const target = tdeeKcal ? targetCaloriesFromTDEE(tdeeKcal, p) : PHASE_OPTS.find((o) => o.id === p)!.defaultKcal
      setCalories(target)
    }
  }

  function finish(skip = skipPhase) {
    const profile: Profile = {
      name: name.trim(),
      goal: goal.trim(),
      sex: (sex || undefined) as BiologicalSex | undefined,
      birthDate: birthDate || undefined,
      heightCm: resolvedHeightCm,
      startWeightKg: resolvedCurrentKg,
      goalWeightKg: resolvedGoalKg,
      activityLevel: activity,
      onboardedAt: new Date().toISOString(),
    }

    const opt = PHASE_OPTS.find((p) => p.id === phaseType)!
    const validKcal =
      Number.isFinite(calories) && calories >= 1000 && calories <= 6000
        ? calories
        : tdeeKcal
          ? targetCaloriesFromTDEE(tdeeKcal, phaseType)
          : opt.defaultKcal
    const phase: Phase | undefined = skip
      ? undefined
      : {
          id: uid(),
          type: phaseType,
          startDate: todayISO(),
          targetCalories: validKcal,
        }

    const initialWeight: BodyWeightEntry | undefined = resolvedCurrentKg
      ? { id: uid(), date: todayISO(), weightKg: resolvedCurrentKg }
      : undefined

    onComplete({ profile, phase, initialWeight, weightUnit })
  }

  return (
    <div className="onboarding">
      <motion.div
        className="onboarding__panel"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="onboarding__brand">
          <span className="login__brand-mark">MAX</span>
          <span className="login__brand-rest">fitness</span>
        </div>

        <div className="onboarding__steps">
          {[1, 2, 3, 4].map((n) => (
            <motion.span
              key={n}
              className={`onboarding__step ${step >= n ? 'is-done' : ''}`}
              initial={false}
              animate={{ opacity: step >= n ? 1 : 0.45 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            />
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
        {step === 1 && (
          <motion.div
            key="step1"
            className="onboarding__content"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={stepTransition}
          >
            <h1>Welcome.</h1>
            <p className="muted">Let's get you set up. This takes about a minute.</p>
            <Field label="What should I call you?">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="First name"
                autoFocus
              />
            </Field>
            <div className="onboarding__actions">
              <Button onClick={() => setStep(2)} disabled={!name.trim()}>Continue</Button>
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            className="onboarding__content"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={stepTransition}
          >
            <h1>What's your goal?</h1>
            <p className="muted">Pick the one that fits best. You can change this anytime.</p>
            <div className="chips chips--small chips--stack">
              {GOAL_OPTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip ${goal === g ? 'is-active' : ''}`}
                  onClick={() => setGoal(g)}
                >
                  <strong>{g}</strong>
                </button>
              ))}
            </div>
            <div className="onboarding__actions">
              <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => setStep(3)} disabled={!goal}>Continue</Button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            className="onboarding__content"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={stepTransition}
          >
            <h1>About you.</h1>
            <p className="muted">These shape your calorie target and let Coach calibrate to your body. Private to your account, never sold or shared.</p>

            <Field label="Sex">
              <div className="chips chips--small">
                {SEX_OPTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`chip ${sex === s.id ? 'is-active' : ''}`}
                    onClick={() => setSex(s.id)}
                  >
                    <strong>{s.label}</strong>
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Date of birth">
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                max={todayISO()}
              />
            </Field>

            <Field
              label="Height"
              hint={
                <span className="unit-toggle unit-toggle--inline">
                  <button
                    type="button"
                    className={`unit-toggle__btn ${heightUnit === 'cm' ? 'is-active' : ''}`}
                    onClick={() => {
                      if (heightUnit === 'ft' && resolvedHeightCm) setHeightCm(String(Math.round(resolvedHeightCm)))
                      setHeightUnit('cm')
                    }}
                  >
                    cm
                  </button>
                  <button
                    type="button"
                    className={`unit-toggle__btn ${heightUnit === 'ft' ? 'is-active' : ''}`}
                    onClick={() => {
                      if (heightUnit === 'cm' && resolvedHeightCm) {
                        const { ft, inches } = cmToFeetInches(resolvedHeightCm)
                        setHeightFt(String(ft))
                        setHeightIn(String(inches))
                      }
                      setHeightUnit('ft')
                    }}
                  >
                    ft / in
                  </button>
                </span>
              }
            >
              {heightUnit === 'cm' ? (
                <input
                  type="number"
                  inputMode="numeric"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="178"
                  min={80}
                  max={250}
                />
              ) : (
                <div className="onboarding__inline-pair">
                  <input
                    type="number"
                    inputMode="numeric"
                    value={heightFt}
                    onChange={(e) => setHeightFt(e.target.value)}
                    placeholder="5"
                    min={3}
                    max={8}
                    aria-label="feet"
                  />
                  <span className="onboarding__unit-label">ft</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={heightIn}
                    onChange={(e) => setHeightIn(e.target.value)}
                    placeholder="10"
                    min={0}
                    max={11}
                    aria-label="inches"
                  />
                  <span className="onboarding__unit-label">in</span>
                </div>
              )}
            </Field>

            <div className="onboarding__inline-grid">
              <Field
                label="Current weight"
                hint={
                  <span className="unit-toggle unit-toggle--inline">
                    <button
                      type="button"
                      className={`unit-toggle__btn ${weightUnit === 'kg' ? 'is-active' : ''}`}
                      onClick={() => {
                        if (weightUnit === 'lb') {
                          if (currentWeight) setCurrentWeight(String(lbToKg(Number(currentWeight) || 0)))
                          if (goalWeight) setGoalWeight(String(lbToKg(Number(goalWeight) || 0)))
                        }
                        setWeightUnit('kg')
                      }}
                    >
                      kg
                    </button>
                    <button
                      type="button"
                      className={`unit-toggle__btn ${weightUnit === 'lb' ? 'is-active' : ''}`}
                      onClick={() => {
                        if (weightUnit === 'kg') {
                          if (currentWeight) setCurrentWeight(String(kgToLb(Number(currentWeight) || 0)))
                          if (goalWeight) setGoalWeight(String(kgToLb(Number(goalWeight) || 0)))
                        }
                        setWeightUnit('lb')
                      }}
                    >
                      lb
                    </button>
                  </span>
                }
              >
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={currentWeight}
                  onChange={(e) => setCurrentWeight(e.target.value)}
                  placeholder={weightUnit === 'kg' ? '78.5' : '173.0'}
                  min={20}
                  max={500}
                />
              </Field>

              <Field label={`Goal weight (${weightUnit}) — optional`}>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={goalWeight}
                  onChange={(e) => setGoalWeight(e.target.value)}
                  placeholder={weightUnit === 'kg' ? '72.0' : '158.0'}
                  min={20}
                  max={500}
                />
              </Field>
            </div>

            <Field label="Activity level">
              <div className="chips chips--small chips--stack">
                {ACTIVITY_OPTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`chip ${activity === a.id ? 'is-active' : ''}`}
                    onClick={() => setActivity(a.id)}
                  >
                    <strong>{a.label}</strong>
                    <span>{a.desc}</span>
                  </button>
                ))}
              </div>
            </Field>

            {bodyComplete && tdeeKcal > 0 && (
              <div className="onboarding__readout">
                <span><strong>{bmrKcal}</strong> kcal BMR</span>
                <span><strong>{tdeeKcal}</strong> kcal TDEE</span>
                <span className="muted">Mifflin-St Jeor · {activity}</span>
              </div>
            )}

            {!bodyComplete && (
              <p className="onboarding__missing" role="status">
                Add your {missingBody.length > 1 ? missingBody.slice(0, -1).join(', ') + ' and ' + missingBody[missingBody.length - 1] : missingBody[0]} to continue.
              </p>
            )}
            <div className="onboarding__actions">
              <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={() => setStep(4)} disabled={!bodyComplete}>Continue</Button>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="step4"
            className="onboarding__content"
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={stepTransition}
          >
            <h1>Start a phase?</h1>
            <p className="muted">
              Optional. A phase sets a daily calorie target and tracks your day count. You can skip and add one later.
            </p>
            <div className="chips">
              {PHASE_OPTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip ${!skipPhase && phaseType === p.id ? 'is-active' : ''}`}
                  onClick={() => { setSkipPhase(false); pickPhase(p.id) }}
                >
                  <strong>{p.label}</strong>
                  <span>{p.desc}</span>
                </button>
              ))}
            </div>
            {!skipPhase && (
              <Field
                label="Daily calorie target"
                hint={
                  tdeeKcal
                    ? `Pre-filled from your TDEE (${tdeeKcal} kcal). Adjust freely.`
                    : 'Edit to set your own; leave default to use the phase preset.'
                }
              >
                <input
                  type="number"
                  value={calories || ''}
                  onChange={(e) => {
                    setCaloriesTouched(true)
                    const raw = e.target.value
                    setCalories(raw === '' ? 0 : Number(raw))
                  }}
                  onBlur={() => {
                    if (!calories || calories < 1000) {
                      const fallback = tdeeKcal
                        ? targetCaloriesFromTDEE(tdeeKcal, phaseType)
                        : PHASE_OPTS.find((p) => p.id === phaseType)!.defaultKcal
                      setCalories(fallback)
                    }
                  }}
                  min={1000}
                  max={6000}
                  placeholder={String(
                    tdeeKcal
                      ? targetCaloriesFromTDEE(tdeeKcal, phaseType)
                      : PHASE_OPTS.find((p) => p.id === phaseType)!.defaultKcal,
                  )}
                />
              </Field>
            )}
            <div className="onboarding__actions onboarding__actions--split">
              <Button variant="ghost" onClick={() => { setSkipPhase(true); finish(true) }}>
                Skip — add later
              </Button>
              <div className="onboarding__actions">
                <Button variant="ghost" onClick={() => setStep(3)}>Back</Button>
                <Button onClick={() => finish(false)} disabled={skipPhase}>
                  Start <Pill tone={PHASE_OPTS.find((o) => o.id === phaseType)!.tone}>{phaseType}</Pill>
                </Button>
              </div>
            </div>
          </motion.div>
        )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
