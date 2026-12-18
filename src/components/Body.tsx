import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import type { BodyWeightEntry, Profile, WeightUnit } from '../types'
import { formatDate, todayISO, uid } from '../storage'
import { Button, Card, EmptyState, Field, Pill, SectionHeader, StatCard, itemVariants } from './ui'
import { bmi, bmiCategory, kgToLb, lbToKg } from '../lib/body'

interface Props {
  profile: Profile
  setProfile: (p: Profile) => void
  entries: BodyWeightEntry[]
  onUpsert: (e: BodyWeightEntry) => void
  onDelete: (id: string) => void
  unit: WeightUnit
  setUnit: (u: WeightUnit) => void
}

const MA_WINDOW = 7

export function Body({ profile, setProfile, entries, onUpsert, onDelete, unit, setUnit }: Props) {
  const [date, setDate] = useState(todayISO())
  const [weight, setWeight] = useState<string>('')
  const [notes, setNotes] = useState('')
  const [goalEdit, setGoalEdit] = useState<string>('')
  const [goalOpen, setGoalOpen] = useState(false)

  const sorted = useMemo(() => [...entries].sort((a, b) => (a.date < b.date ? 1 : -1)), [entries])
  const latest = sorted[0]
  const last7 = sorted.slice(0, 7)
  const last30 = sorted.slice(0, 30)

  function trend(window: BodyWeightEntry[]) {
    if (window.length < 2) return null
    const first = window[window.length - 1].weightKg
    const last = window[0].weightKg
    return last - first
  }

  const week = trend(last7)
  const month = trend(last30)

  function display(kg: number): string {
    return unit === 'kg' ? `${kg.toFixed(1)} kg` : `${kgToLb(kg).toFixed(1)} lb`
  }

  function displayDelta(deltaKg: number | null): string {
    if (deltaKg === null) return '—'
    const v = unit === 'kg' ? deltaKg : kgToLb(deltaKg)
    const sign = v > 0 ? '+' : ''
    return `${sign}${v.toFixed(1)} ${unit}`
  }

  function handleSave() {
    const num = Number(weight)
    if (!Number.isFinite(num) || num <= 0) return
    const kg = unit === 'kg' ? num : lbToKg(num)
    const existing = entries.find((e) => e.date === date)
    onUpsert({
      id: existing?.id ?? uid(),
      date,
      weightKg: kg,
      notes: notes.trim() || undefined,
    })
    setWeight('')
    setNotes('')
  }

  function saveGoalWeight() {
    const num = Number(goalEdit)
    if (!Number.isFinite(num) || num <= 0) {
      setProfile({ ...profile, goalWeightKg: undefined })
    } else {
      const kg = unit === 'kg' ? num : lbToKg(num)
      setProfile({ ...profile, goalWeightKg: kg })
    }
    setGoalOpen(false)
    setGoalEdit('')
  }

  // Sparkline data — chronological order, oldest left
  const recent = useMemo(() => last30.slice().reverse(), [last30])

  // 7-day moving average aligned to recent[] indices
  const movingAvg = useMemo(() => {
    if (recent.length < 2) return [] as number[]
    return recent.map((_, i) => {
      const start = Math.max(0, i - (MA_WINDOW - 1))
      const slice = recent.slice(start, i + 1)
      const avg = slice.reduce((s, e) => s + e.weightKg, 0) / slice.length
      return avg
    })
  }, [recent])

  const goalKg = profile.goalWeightKg

  // y-axis range — include goal weight if it fits
  const dataPoints = recent.map((e) => e.weightKg)
  if (goalKg && dataPoints.length) dataPoints.push(goalKg)
  const minKg = dataPoints.length ? Math.min(...dataPoints) : 0
  const maxKg = dataPoints.length ? Math.max(...dataPoints) : 0
  const range = Math.max(0.5, maxKg - minKg)

  function plotY(kg: number): number {
    return 30 - ((kg - minKg) / range) * 28
  }

  function plotX(i: number, count: number): number {
    return count === 1 ? 50 : (i / (count - 1)) * 100
  }

  // BMI & goal-gap stats
  const currentBmi = latest && profile.heightCm ? bmi(latest.weightKg, profile.heightCm) : 0
  const bmiCat = bmiCategory(currentBmi)
  const goalGapKg = latest && goalKg ? latest.weightKg - goalKg : null
  const goalGapDisplay =
    goalGapKg === null
      ? '—'
      : (() => {
          const abs = Math.abs(goalGapKg)
          const dir = goalGapKg > 0.5 ? 'to lose' : goalGapKg < -0.5 ? 'to gain' : 'at goal'
          if (dir === 'at goal') return 'At goal'
          const v = unit === 'kg' ? abs : kgToLb(abs)
          return `${v.toFixed(1)} ${unit} ${dir}`
        })()

  return (
    <>
      <SectionHeader
        title="Body weight"
        subtitle="Daily check-ins. Track trends, not single days."
        actions={
          <div className="unit-toggle">
            <button
              type="button"
              className={`unit-toggle__btn ${unit === 'kg' ? 'is-active' : ''}`}
              onClick={() => setUnit('kg')}
            >
              kg
            </button>
            <button
              type="button"
              className={`unit-toggle__btn ${unit === 'lb' ? 'is-active' : ''}`}
              onClick={() => setUnit('lb')}
            >
              lb
            </button>
          </div>
        }
      />

      <motion.div className="grid grid--stats" variants={itemVariants}>
        <StatCard
          label="Latest"
          value={latest ? display(latest.weightKg) : '—'}
          hint={latest ? formatDate(latest.date) : 'no entries'}
          accent="accent"
        />
        <StatCard
          label="BMI"
          value={currentBmi > 0 ? currentBmi.toFixed(1) : '—'}
          hint={currentBmi > 0 ? bmiCat : profile.heightCm ? 'log a weight' : 'add height in Settings'}
          accent={
            bmiCat === 'healthy' ? 'lime' : bmiCat === 'overweight' || bmiCat === 'underweight' ? 'amber' : bmiCat === 'obese' ? 'rose' : 'cyan'
          }
        />
        <StatCard
          label="7-day change"
          value={displayDelta(week)}
          hint={last7.length >= 2 ? `from ${last7.length} entries` : 'need 2+ entries'}
          accent={week !== null && week < 0 ? 'lime' : week !== null && week > 0 ? 'amber' : 'cyan'}
        />
        <StatCard
          label="30-day change"
          value={displayDelta(month)}
          hint={last30.length >= 2 ? `from ${last30.length} entries` : 'need 2+ entries'}
          accent={month !== null && month < 0 ? 'lime' : month !== null && month > 0 ? 'amber' : 'cyan'}
        />
      </motion.div>

      <motion.div className="grid grid--two" variants={itemVariants}>
        <Card>
          <div className="card__header">
            <h3>Log today</h3>
          </div>
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={`Weight (${unit})`}>
            <input
              type="number"
              step="0.1"
              min={20}
              max={500}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder={unit === 'kg' ? '78.5' : '173.0'}
            />
          </Field>
          <Field label="Notes (optional)">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Morning, post-workout, after a heavy meal, etc."
            />
          </Field>
          <div className="card__footer">
            <Button onClick={handleSave} disabled={!weight}>Save weight</Button>
          </div>
        </Card>

        <Card>
          <div className="card__header">
            <h3>Trend</h3>
            <Pill>{recent.length} pts</Pill>
          </div>

          <div className="body__goal-row">
            <div className="body__goal-label">
              <span className="muted">Goal weight</span>
              <strong>{goalKg ? display(goalKg) : 'not set'}</strong>
            </div>
            <div className="body__goal-gap muted">{goalGapDisplay}</div>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setGoalEdit(goalKg ? (unit === 'kg' ? goalKg.toFixed(1) : kgToLb(goalKg).toFixed(1)) : '')
                setGoalOpen((v) => !v)
              }}
            >
              {goalKg ? 'Edit' : 'Set goal'}
            </button>
          </div>
          {goalOpen && (
            <div className="body__goal-edit">
              <input
                type="number"
                step="0.1"
                min={0}
                max={500}
                value={goalEdit}
                onChange={(e) => setGoalEdit(e.target.value)}
                placeholder={unit === 'kg' ? '72.0' : '158.0'}
              />
              <Button onClick={saveGoalWeight}>Save</Button>
              {goalKg && (
                <button type="button" className="link-btn link-btn--danger" onClick={() => { setGoalEdit(''); saveGoalWeight() }}>
                  Clear
                </button>
              )}
            </div>
          )}

          {recent.length === 0 ? (
            <p className="card__lede">Log a weight today to start your trend.</p>
          ) : (
            <div className="sparkline">
              <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="sparkline__svg">
                {goalKg && goalKg >= minKg && goalKg <= maxKg && (
                  <line
                    x1="0"
                    y1={plotY(goalKg)}
                    x2="100"
                    y2={plotY(goalKg)}
                    stroke="var(--accent-lime, #9bd450)"
                    strokeWidth="0.6"
                    strokeDasharray="2,2"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.7"
                  />
                )}
                <polyline
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                  points={recent
                    .map((e, i) => `${plotX(i, recent.length).toFixed(2)},${plotY(e.weightKg).toFixed(2)}`)
                    .join(' ')}
                />
                {movingAvg.length >= 2 && (
                  <polyline
                    fill="none"
                    stroke="var(--accent-cyan, #6dd1e6)"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                    strokeDasharray="3,2"
                    points={movingAvg
                      .map((v, i) => `${plotX(i, recent.length).toFixed(2)},${plotY(v).toFixed(2)}`)
                      .join(' ')}
                  />
                )}
              </svg>
              <div className="sparkline__labels">
                <span className="muted">{display(minKg)}</span>
                <span className="muted">
                  <span className="sparkline__legend-dot" style={{ background: 'var(--accent)' }} /> daily
                  <span className="sparkline__legend-dot sparkline__legend-dot--ma" style={{ background: 'var(--accent-cyan, #6dd1e6)' }} /> 7-day avg
                </span>
                <span className="muted">{display(maxKg)}</span>
              </div>
            </div>
          )}
        </Card>
      </motion.div>

      <SectionHeader title="History" subtitle={`${entries.length} entries`} />
      {entries.length === 0 ? (
        <EmptyState title="No weights logged" description="Log a weight above. Daily is best — trends matter more than single days." />
      ) : (
        <motion.ul className="weight-list" variants={itemVariants}>
          {sorted.map((e) => (
            <motion.li key={e.id} className="weight-row" variants={itemVariants}>
              <div className="weight-row__date">{formatDate(e.date)}</div>
              <div className="weight-row__value"><strong>{display(e.weightKg)}</strong></div>
              <div className="weight-row__notes muted">{e.notes ?? ''}</div>
              <button type="button" className="link-btn link-btn--danger" onClick={() => onDelete(e.id)}>Delete</button>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </>
  )
}
