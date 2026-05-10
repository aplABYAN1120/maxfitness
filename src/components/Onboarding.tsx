import { useState } from 'react'
import { motion } from 'framer-motion'
import type { Phase, PhaseType, Profile } from '../types'
import { todayISO, uid } from '../storage'
import { Button, Field, Pill } from './ui'

interface Props {
  initialName?: string
  onComplete: (data: { profile: Profile; phase?: Phase }) => void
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

export function Onboarding({ initialName, onComplete }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [name, setName] = useState(initialName ?? '')
  const [goal, setGoal] = useState('')
  const [skipPhase, setSkipPhase] = useState(false)
  const [phaseType, setPhaseType] = useState<PhaseType>('maintenance')
  const [calories, setCalories] = useState<number>(2700)

  function pickPhase(p: PhaseType) {
    setPhaseType(p)
    const opt = PHASE_OPTS.find((o) => o.id === p)!
    setCalories(opt.defaultKcal)
  }

  function finish() {
    const profile: Profile = {
      name: name.trim(),
      goal: goal.trim(),
      onboardedAt: new Date().toISOString(),
    }
    const phase: Phase | undefined = skipPhase
      ? undefined
      : {
          id: uid(),
          type: phaseType,
          startDate: todayISO(),
          targetCalories: calories,
        }
    onComplete({ profile, phase })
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
          {[1, 2, 3].map((n) => (
            <span key={n} className={`onboarding__step ${step >= n ? 'is-done' : ''}`} />
          ))}
        </div>

        {step === 1 && (
          <motion.div className="onboarding__content" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}>
            <h1>Welcome.</h1>
            <p className="muted">Let's get you set up. This takes 30 seconds.</p>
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
          <motion.div className="onboarding__content" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}>
            <h1>What's your goal?</h1>
            <p className="muted">Pick the one that fits best. You can change this anytime.</p>
            <div className="chips chips--small">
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
          <motion.div className="onboarding__content" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}>
            <h1>Start a phase?</h1>
            <p className="muted">Optional. A phase sets a calorie target and tracks your day count. You can skip and add one later.</p>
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
              <Field label="Daily calorie target">
                <input
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(Number(e.target.value) || 0)}
                  min={1000}
                  max={6000}
                />
              </Field>
            )}
            <div className="onboarding__actions onboarding__actions--split">
              <Button variant="ghost" onClick={() => { setSkipPhase(true); finish() }}>
                Skip — add later
              </Button>
              <div className="onboarding__actions">
                <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
                <Button onClick={finish} disabled={skipPhase}>Start <Pill tone={PHASE_OPTS.find((o) => o.id === phaseType)!.tone}>{phaseType}</Pill></Button>
              </div>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  )
}
