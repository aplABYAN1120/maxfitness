import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type {
  BodyWeightEntry,
  CalorieEntry,
  Equipment,
  Intensity,
  Phase,
  PlannerInput,
  PlannerLog,
  Profile,
  SplitType,
  Supplement,
  Workout,
} from '../types'
import { generateWorkout } from '../lib/planner'
import { generateAIWorkout, buildUserContext, type UsageInfo } from '../lib/api'
import { todayISO, uid } from '../storage'
import { Button, Card, EmptyState, Field, Pill, SectionHeader, itemVariants } from './ui'
import { Icon } from './Icon'

interface Props {
  aiAvailable: boolean
  profile?: Profile
  phases: Phase[]
  supplements: Supplement[]
  workouts: Workout[]
  calories: CalorieEntry[]
  bodyWeights?: BodyWeightEntry[]
  onSaveWorkout: (w: Workout) => void
  onStartWorkout: (w: Workout) => void
  onLog: (l: PlannerLog) => void
  recordUsage: (kind: 'workout' | 'coach' | 'insights' | 'meal', usage: UsageInfo) => void
  getIdToken?: () => Promise<string | null>
}

const splits: { id: SplitType; label: string; desc: string }[] = [
  { id: 'push', label: 'Push', desc: 'Chest, shoulders, triceps' },
  { id: 'pull', label: 'Pull', desc: 'Back, biceps' },
  { id: 'legs', label: 'Legs', desc: 'Quads, hamstrings, glutes' },
  { id: 'upper', label: 'Upper', desc: 'All upper body' },
  { id: 'lower', label: 'Lower', desc: 'All lower body' },
  { id: 'full', label: 'Full body', desc: 'Balanced full-body' },
]

const equipmentOpts: { id: Equipment; label: string }[] = [
  { id: 'gym', label: 'Full gym' },
  { id: 'dumbbells', label: 'Dumbbells only' },
  { id: 'bodyweight', label: 'Bodyweight' },
]

const intensityOpts: { id: Intensity; label: string; hint: string }[] = [
  { id: 'light', label: 'Light', hint: '12-15 reps · 60s rest' },
  { id: 'moderate', label: 'Moderate', hint: '8-12 reps · 90s rest' },
  { id: 'heavy', label: 'Heavy', hint: '4-6 reps · 3min rest' },
]

const durations = [30, 45, 60, 75, 90]

export function Planner({
  aiAvailable,
  profile,
  phases,
  supplements,
  workouts,
  calories,
  bodyWeights,
  onSaveWorkout,
  onStartWorkout,
  onLog,
  recordUsage,
  getIdToken,
}: Props) {
  const [split, setSplit] = useState<SplitType>('push')
  const [equipment, setEquipment] = useState<Equipment>('gym')
  const [intensity, setIntensity] = useState<Intensity>('moderate')
  const [duration, setDuration] = useState<number>(60)
  const [notes, setNotes] = useState('')
  const [output, setOutput] = useState<Workout | null>(null)
  const [saved, setSaved] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastUsage, setLastUsage] = useState<UsageInfo | null>(null)

  async function handleGenerate() {
    setGenerating(true)
    setError(null)
    setSaved(false)
    const input: PlannerInput = { split, equipment, intensity, duration, notes }

    try {
      let w: Workout
      if (aiAvailable) {
        const ctx = buildUserContext({ phases, supplements, workouts, calories, profile, bodyWeights })
        const result = await generateAIWorkout(input, ctx, getIdToken)
        w = {
          id: uid(),
          date: todayISO(),
          name: result.name,
          split: input.split,
          duration: result.duration,
          exercises: result.exercises,
          notes: result.notes,
        }
        setLastUsage(result.usage)
        recordUsage('workout', result.usage)
      } else {
        w = generateWorkout(input)
        setLastUsage(null)
      }
      setOutput(w)
      onLog({ id: uid(), timestamp: new Date().toISOString(), input, output: w })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Generation failed.')
    } finally {
      setGenerating(false)
    }
  }

  function handleSave() {
    if (!output) return
    onSaveWorkout(output)
    setSaved(true)
  }

  return (
    <>
      <SectionHeader
        title="Workout planner"
        subtitle={
          aiAvailable
            ? 'Each session is built from your phase, recent workouts, and supplements.'
            : 'Choose your split, equipment, intensity, and time.'
        }
        actions={
          <Pill tone={aiAvailable ? 'accent' : 'neutral'}>
            {aiAvailable ? 'AI' : 'Offline mode'}
          </Pill>
        }
      />

      <motion.div className="planner" variants={itemVariants}>
        <Card className="planner__form">
          <div className="planner__row">
            <Field label="Split">
              <div className="chips chips--grid2">
                {splits.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`chip ${split === s.id ? 'is-active' : ''}`}
                    onClick={() => setSplit(s.id)}
                  >
                    <strong>{s.label}</strong>
                    <span>{s.desc}</span>
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <div className="planner__grid">
            <Field label="Equipment">
              <div className="chips chips--small">
                {equipmentOpts.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className={`chip ${equipment === e.id ? 'is-active' : ''}`}
                    onClick={() => setEquipment(e.id)}
                  >
                    <strong>{e.label}</strong>
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Intensity">
              <div className="chips chips--small chips--options">
                {intensityOpts.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`chip ${intensity === o.id ? 'is-active' : ''}`}
                    onClick={() => setIntensity(o.id)}
                  >
                    <strong>{o.label}</strong>
                    <span>{o.hint}</span>
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Duration">
              <div className="chips chips--row">
                {durations.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`chip chip--mini ${duration === d ? 'is-active' : ''}`}
                    onClick={() => setDuration(d)}
                  >
                    {d}m
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <Field label="Notes (optional)" hint="Aches, time crunch, exercises to avoid, etc.">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any context for this session…"
            />
          </Field>

          <div className="planner__actions">
            <Button onClick={handleGenerate} disabled={generating}>
              {generating ? (aiAvailable ? 'Building your session…' : 'Generating…') : output ? 'Regenerate' : 'Generate workout'}
            </Button>
            {lastUsage && (
              <span className="muted planner__usage">
                {lastUsage.totalTokens.toLocaleString()} tokens · ${lastUsage.costUsd.toFixed(4)}
              </span>
            )}
          </div>

          {error && (
            <div className="planner__error">
              <Pill tone="rose">error</Pill>
              <span className="muted">{error}</span>
            </div>
          )}
        </Card>

        <AnimatePresence mode="wait">
          {output ? (
            <Card key={output.id} className="planner__output">
              <div className="card__header">
                <div>
                  <h3>{output.name}</h3>
                  <span className="muted">
                    {output.exercises.length} exercises · {output.duration}min · {equipment}
                  </span>
                </div>
                <Pill tone="accent">{output.split}</Pill>
              </div>
              {output.notes && (
                <div className="planner__coach-note">
                  <span className="planner__coach-label">Coach note</span>
                  <p>{output.notes}</p>
                </div>
              )}
              <ol className="exercise-list">
                {output.exercises.map((ex, i) => (
                  <motion.li
                    key={i}
                    className="exercise"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <span className="exercise__num">{i + 1}</span>
                    <div className="exercise__body">
                      <strong>{ex.name}</strong>
                      <span className="muted">
                        {ex.sets} × {ex.reps} · {ex.rest} rest
                      </span>
                      {ex.notes && <span className="muted">{ex.notes}</span>}
                    </div>
                  </motion.li>
                ))}
              </ol>
              <div className="planner__output-footer">
                <Button onClick={() => onStartWorkout(output)}>
                  <Icon name="play" size={16} /> Start workout
                </Button>
                <Button onClick={handleSave} variant="ghost" disabled={saved}>
                  {saved ? 'Saved as a plan' : 'Save for later'}
                </Button>
                <Button variant="ghost" onClick={handleGenerate} disabled={generating}>
                  {generating ? 'Generating…' : 'Try another'}
                </Button>
              </div>
            </Card>
          ) : (
            <EmptyState
              key="empty"
              title={aiAvailable ? 'Ready when you are' : 'No workout yet'}
              description={
                aiAvailable
                  ? 'Pick your options and tap Generate. You\'ll get a session built around your phase and recent training.'
                  : 'Pick your options and tap Generate to build today\'s session.'
              }
            />
          )}
        </AnimatePresence>
      </motion.div>
    </>
  )
}
