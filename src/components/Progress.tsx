// Strength progress: every logged exercise with a sparkline, and a detail chart
// of estimated 1-rep max per session. Built only from sets the user logged.
import { useMemo, useState } from 'react'
import { ProLock } from './ProLock'
import { motion } from 'framer-motion'
import type { WeightUnit, Workout } from '../types'
import { type ExerciseProgress, exerciseProgress } from '../lib/progress'
import { fmtWeight } from '../lib/liveWorkout'
import { formatDate } from '../storage'
import { Card, EmptyState, SectionHeader, itemVariants } from './ui'
import { Icon } from './Icon'

interface Props {
  workouts: Workout[]
  unit: WeightUnit
  onStartTraining: () => void
}

/** Estimates are rounded: a tenth of a pound would be false precision. */
const est = (kg: number, unit: WeightUnit) => String(Math.round(Number(fmtWeight(kg, unit))))

const shortDate = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

function Sparkline({ points }: { points: ExerciseProgress['points'] }) {
  const W = 72
  const H = 28
  if (points.length < 2) return <span className="spark spark--empty" aria-hidden="true" />
  const ys = points.map((p) => p.e1rmKg)
  const min = Math.min(...ys)
  const max = Math.max(...ys)
  const sy = (v: number) => (max === min ? H / 2 : H - 3 - ((v - min) / (max - min)) * (H - 6))
  const sx = (i: number) => 2 + (i / (points.length - 1)) * (W - 4)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(p.e1rmKg).toFixed(1)}`).join(' ')
  const last = points.length - 1
  return (
    <svg className="spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={sx(last)} cy={sy(points[last].e1rmKg)} r="3" fill="var(--accent)" />
    </svg>
  )
}

/** e1RM over sessions: one series, 2px line, ≥8px markers, recessive grid, tap/hover tooltip. */
function TrendChart({ ex, unit }: { ex: ExerciseProgress; unit: WeightUnit }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 340
  const H = 200
  const pad = { l: 40, r: 16, t: 16, b: 28 }
  const conv = (kg: number) => Number(fmtWeight(kg, unit))
  const ys = ex.points.map((p) => conv(p.e1rmKg))
  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  const span = Math.max(hi - lo, unit === 'kg' ? 5 : 10)
  const yMin = Math.floor((lo - span * 0.15) / 5) * 5
  const yMax = Math.ceil((hi + span * 0.15) / 5) * 5
  const n = ex.points.length
  const sx = (i: number) => (n === 1 ? (pad.l + W - pad.r) / 2 : pad.l + (i / (n - 1)) * (W - pad.l - pad.r))
  const sy = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - pad.t - pad.b)
  const ticks = [yMin, (yMin + yMax) / 2, yMax].map((v) => Math.round(v))
  const d = ys.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ')
  const active = hover ?? n - 1
  const p = ex.points[active]

  function pick(clientX: number, el: SVGSVGElement) {
    const r = el.getBoundingClientRect()
    const x = ((clientX - r.left) / r.width) * W
    let best = 0
    for (let i = 1; i < n; i++) if (Math.abs(sx(i) - x) < Math.abs(sx(best) - x)) best = i
    setHover(best)
  }

  return (
    <div className="trend">
      <div className="trend__readout" aria-live="polite">
        <strong>
          {est(p.e1rmKg, unit)} {unit}
        </strong>
        <span>
          {shortDate(p.date)} · best set {fmtWeight(p.best.weightKg, unit)}×{p.best.reps}
        </span>
      </div>
      <svg
        className="trend__svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${ex.name} estimated one-rep max, ${n} sessions, from ${est(ex.points[0].e1rmKg, unit)} to ${est(ex.points[n - 1].e1rmKg, unit)} ${unit}`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} className="trend__grid" />
            <text x={pad.l - 8} y={sy(t) + 4} className="trend__tick" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        <text x={pad.l} y={H - 8} className="trend__tick">
          {shortDate(ex.points[0].date)}
        </text>
        {n > 1 && (
          <text x={W - pad.r} y={H - 8} className="trend__tick" textAnchor="end">
            {shortDate(ex.points[n - 1].date)}
          </text>
        )}
        <line x1={sx(active)} x2={sx(active)} y1={pad.t} y2={H - pad.b} className="trend__cross" />
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {ys.map((v, i) => (
          <circle
            key={i}
            cx={sx(i)}
            cy={sy(v)}
            r={i === active ? 6 : 4}
            fill={i === active ? 'var(--accent)' : 'var(--surface-hi)'}
            stroke="var(--accent)"
            strokeWidth="2"
          />
        ))}
      </svg>
    </div>
  )
}

function ProgressInner({ workouts, unit, onStartTraining }: Props) {
  const list = useMemo(() => exerciseProgress(workouts), [workouts])
  const [openName, setOpenName] = useState<string | null>(null)
  const open = list.find((x) => x.name === openName) ?? null

  if (!list.length) {
    return (
      <>
        <SectionHeader title="Progress" subtitle="Your strength over time." />
        <EmptyState
          title="No lifts logged yet"
          description="Start a workout and log your sets. Every lift you log shows up here with its trend and personal best."
          action={
            <button type="button" className="btn btn--primary" onClick={onStartTraining}>
              <Icon name="dumbbell" size={18} /> Go to Train
            </button>
          }
        />
      </>
    )
  }

  if (open) {
    const first = open.points[0].e1rmKg
    const last = open.points[open.points.length - 1].e1rmKg
    const change = last - first
    return (
      <>
        <button type="button" className="back-link" onClick={() => setOpenName(null)}>
          <Icon name="chevronDown" size={18} style={{ transform: 'rotate(90deg)' }} /> All lifts
        </button>
        <SectionHeader title={open.name} subtitle="Estimated one-rep max per session (from your best set)." />
        <motion.div variants={itemVariants}>
          <Card>
            <TrendChart ex={open} unit={unit} />
          </Card>
        </motion.div>
        <motion.div className="mini-stats" variants={itemVariants}>
          <div className="mini-stat">
            <span>Best</span>
            <strong>
              {est(open.bestE1rmKg, unit)} {unit}
            </strong>
          </div>
          <div className="mini-stat">
            <span>Change</span>
            <strong>
              {change >= 0 ? '+' : '−'}
              {est(Math.abs(change), unit)} {unit}
            </strong>
          </div>
          <div className="mini-stat">
            <span>Sessions</span>
            <strong>{open.sessions}</strong>
          </div>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Card>
            <h3 className="card__title">Session log</h3>
            <table className="trend-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Best set</th>
                  <th scope="col">Est. 1RM</th>
                </tr>
              </thead>
              <tbody>
                {[...open.points].reverse().map((p, i) => (
                  <tr key={i}>
                    <td>{formatDate(p.date)}</td>
                    <td>
                      {fmtWeight(p.best.weightKg, unit)}×{p.best.reps}
                    </td>
                    <td>
                      {est(p.e1rmKg, unit)} {unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </motion.div>
      </>
    )
  }

  return (
    <>
      <SectionHeader title="Progress" subtitle={`${list.length} lift${list.length === 1 ? '' : 's'} tracked · tap one for its trend`} />
      <motion.ul className="lift-list" variants={itemVariants}>
        {list.map((ex) => (
          <li key={ex.name}>
            <button type="button" className="lift-row" onClick={() => setOpenName(ex.name)}>
              <span className="lift-row__text">
                <strong>{ex.name}</strong>
                <span>
                  Best {est(ex.bestE1rmKg, unit)} {unit} · {ex.sessions} session{ex.sessions === 1 ? '' : 's'}
                </span>
              </span>
              <Sparkline points={ex.points} />
            </button>
          </li>
        ))}
      </motion.ul>
    </>
  )
}

/** Strength charts are a Pro feature. Free users with logged lifts see them blurred behind an unlock card. */
export function Progress(props: Props) {
  const hasLifts = useMemo(() => exerciseProgress(props.workouts).length > 0, [props.workouts])
  const inner = <ProgressInner {...props} />
  if (!hasLifts) return inner
  return (
    <ProLock
      title="See your strength climb"
      body="Pro charts your estimated 1-rep max for every lift you log, with personal bests and a session-by-session history."
      reason="Strength progress charts are part of Pro."
    >
      {inner}
    </ProLock>
  )
}
