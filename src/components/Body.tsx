import { useState } from 'react'
import { motion } from 'framer-motion'
import type { BodyWeightEntry, WeightUnit } from '../types'
import { formatDate, todayISO, uid } from '../storage'
import { Button, Card, EmptyState, Field, Pill, SectionHeader, StatCard, itemVariants } from './ui'

interface Props {
  entries: BodyWeightEntry[]
  onUpsert: (e: BodyWeightEntry) => void
  onDelete: (id: string) => void
  unit: WeightUnit
  setUnit: (u: WeightUnit) => void
}

const KG_PER_LB = 0.45359237

function lbToKg(lb: number) { return Math.round(lb * KG_PER_LB * 100) / 100 }
function kgToLb(kg: number) { return Math.round((kg / KG_PER_LB) * 100) / 100 }

export function Body({ entries, onUpsert, onDelete, unit, setUnit }: Props) {
  const [date, setDate] = useState(todayISO())
  const [weight, setWeight] = useState<string>('')
  const [notes, setNotes] = useState('')

  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1))
  const latest = sorted[0]
  const oldest = sorted[sorted.length - 1]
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

  // Sparkline data
  const recent = last30.slice().reverse()
  const minKg = recent.length ? Math.min(...recent.map((e) => e.weightKg)) : 0
  const maxKg = recent.length ? Math.max(...recent.map((e) => e.weightKg)) : 0
  const range = Math.max(0.5, maxKg - minKg)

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
        <StatCard
          label="Total entries"
          value={entries.length}
          hint={oldest && entries.length > 1 ? `since ${formatDate(oldest.date)}` : '—'}
          accent="amber"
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
          {recent.length === 0 ? (
            <p className="card__lede">Log a weight today to start your trend.</p>
          ) : (
            <div className="sparkline">
              <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="sparkline__svg">
                <polyline
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                  points={recent
                    .map((e, i) => {
                      const x = recent.length === 1 ? 50 : (i / (recent.length - 1)) * 100
                      const y = 30 - ((e.weightKg - minKg) / range) * 28
                      return `${x.toFixed(2)},${y.toFixed(2)}`
                    })
                    .join(' ')}
                />
              </svg>
              <div className="sparkline__labels">
                <span className="muted">{display(minKg)}</span>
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
