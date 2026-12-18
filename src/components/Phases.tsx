import { useState } from 'react'
import { motion } from 'framer-motion'
import type { Phase, PhaseType } from '../types'
import { daysBetween, formatDate, todayISO, uid } from '../storage'
import { Button, Card, EmptyState, Field, Pill, SectionHeader, itemVariants } from './ui'

interface Props {
  phases: Phase[]
  onAdd: (p: Phase) => void
  onEnd: (id: string) => void
  onDelete: (id: string) => void
}

const phaseOpts: { id: PhaseType; label: string; tone: 'rose' | 'lime' | 'cyan'; defaultKcal: number }[] = [
  { id: 'cutting', label: 'Cutting', tone: 'rose', defaultKcal: 2200 },
  { id: 'bulking', label: 'Bulking', tone: 'lime', defaultKcal: 3200 },
  { id: 'maintenance', label: 'Maintenance', tone: 'cyan', defaultKcal: 2700 },
]

export function Phases({ phases, onAdd, onEnd, onDelete }: Props) {
  const [type, setType] = useState<PhaseType>('cutting')
  const [startDate, setStartDate] = useState(todayISO())
  const [targetCalories, setTargetCalories] = useState(2200)
  const [notes, setNotes] = useState('')

  const active = phases.find((p) => !p.endDate)
  const past = phases.filter((p) => p.endDate)

  function handleAdd() {
    const opt = phaseOpts.find((p) => p.id === type)!
    // Guard against empty/zero input — fall back to the chosen phase's default.
    const validKcal =
      Number.isFinite(targetCalories) && targetCalories >= 1000 && targetCalories <= 6000
        ? targetCalories
        : opt.defaultKcal
    onAdd({ id: uid(), type, startDate, targetCalories: validKcal, notes: notes || undefined })
    setNotes('')
    setTargetCalories(opt.defaultKcal)
  }

  return (
    <>
      <SectionHeader
        title="Phases"
        subtitle="Track cutting, bulking, and maintenance blocks. Only one can be active at a time."
      />

      <motion.div className="grid grid--two" variants={itemVariants}>
        <Card>
          <div className="card__header">
            <h3>{active ? 'Current phase' : 'No active phase'}</h3>
            {active ? <Pill tone={phaseOpts.find((p) => p.id === active.type)!.tone}>{active.type}</Pill> : null}
          </div>
          {active ? (
            <>
              <div className="phase-stats">
                <div>
                  <span className="muted">Started</span>
                  <strong>{formatDate(active.startDate)}</strong>
                </div>
                <div>
                  <span className="muted">Day</span>
                  <strong>{daysBetween(active.startDate)}</strong>
                </div>
                <div>
                  <span className="muted">Target kcal</span>
                  <strong>{active.targetCalories.toLocaleString()}</strong>
                </div>
              </div>
              {active.notes ? <p className="muted">{active.notes}</p> : null}
              <div className="card__footer">
                <Button variant="ghost" onClick={() => onEnd(active.id)}>End phase</Button>
              </div>
            </>
          ) : (
            <p className="card__lede">Start a phase to set a calorie target and track day-count.</p>
          )}
        </Card>

        <Card>
          <div className="card__header">
            <h3>Start a new phase</h3>
          </div>
          <Field label="Type">
            <div className="chips chips--small">
              {phaseOpts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip ${type === p.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setType(p.id)
                    setTargetCalories(p.defaultKcal)
                  }}
                >
                  <strong>{p.label}</strong>
                </button>
              ))}
            </div>
          </Field>
          <div className="form-row">
            <Field label="Start date">
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
            <Field label="Target calories" hint="Range 1000-6000. Leave default to use the phase preset.">
              <input
                type="number"
                value={targetCalories || ''}
                onChange={(e) => {
                  const raw = e.target.value
                  setTargetCalories(raw === '' ? 0 : Number(raw))
                }}
                onBlur={() => {
                  if (!targetCalories || targetCalories < 1000) {
                    setTargetCalories(phaseOpts.find((p) => p.id === type)!.defaultKcal)
                  }
                }}
                min={1000}
                max={6000}
                placeholder={String(phaseOpts.find((p) => p.id === type)!.defaultKcal)}
              />
            </Field>
          </div>
          <Field label="Notes (optional)">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Goal weight, deficit/surplus, etc." />
          </Field>
          <div className="card__footer">
            <Button onClick={handleAdd} disabled={!!active}>
              {active ? 'End the active phase first' : 'Start phase'}
            </Button>
          </div>
        </Card>
      </motion.div>

      <SectionHeader title="Past phases" subtitle={`${past.length} completed`} />
      {past.length === 0 ? (
        <EmptyState title="No past phases" description="Completed phases will appear here once you end one." />
      ) : (
        <motion.ul className="phase-list" variants={itemVariants}>
          {past.map((p) => (
            <motion.li key={p.id} className="phase-row" variants={itemVariants}>
              <div className="phase-row__top">
                <Pill tone={phaseOpts.find((o) => o.id === p.type)!.tone}>{p.type}</Pill>
                <span className="muted">
                  {formatDate(p.startDate)} → {p.endDate ? formatDate(p.endDate) : 'now'}
                </span>
                <span className="muted">{p.endDate ? daysBetween(p.startDate, p.endDate) : daysBetween(p.startDate)} days</span>
                <span className="muted">{p.targetCalories.toLocaleString()} kcal</span>
              </div>
              {p.notes ? <p className="muted">{p.notes}</p> : null}
              <button type="button" className="link-btn" onClick={() => onDelete(p.id)}>Delete</button>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </>
  )
}
