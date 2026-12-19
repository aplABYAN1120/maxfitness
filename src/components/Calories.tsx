import { useMemo, useState } from 'react'
import { ProLock } from './ProLock'
import { useProState } from '../lib/pro'
import { AnimatePresence, motion } from 'framer-motion'
import type { BodyWeightEntry, CalorieEntry, Meal, Phase, WeightUnit } from '../types'
import { adaptiveMaintenance } from '../lib/progress'
import { formatDate, todayISO, uid } from '../storage'
import { Button, Card, EmptyState, Field, Pill, SectionHeader, StatCard, itemVariants } from './ui'
import { Icon } from './Icon'

interface Props {
  entries: CalorieEntry[]
  activePhase: Phase | undefined
  onUpsert: (e: CalorieEntry) => void
  onDelete: (id: string) => void
  onDeleteMeal: (entryId: string, mealId: string) => void
  onOpenSnap: () => void
  bodyWeights: BodyWeightEntry[]
  unit: WeightUnit
  onSetTarget: (kcal: number) => void
}

export function Calories({
  entries,
  activePhase,
  onUpsert,
  onDelete,
  onDeleteMeal,
  onOpenSnap,
  bodyWeights,
  unit,
  onSetTarget,
}: Props) {
  const [date, setDate] = useState(todayISO())
  const [calories, setCalories] = useState<number>(0)
  const [protein, setProtein] = useState<number>(0)
  const [carbs, setCarbs] = useState<number>(0)
  const [fat, setFat] = useState<number>(0)
  const [notes, setNotes] = useState('')

  const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : -1))
  const last7 = sorted.slice(0, 7)
  const today = sorted.find((e) => e.date === todayISO())
  const todayMeals: Meal[] = today?.meals?.slice().sort((a, b) => (a.ts < b.ts ? 1 : -1)) ?? []
  const avg7 = last7.length > 0 ? Math.round(last7.reduce((s, e) => s + e.calories, 0) / last7.length) : 0
  const target = activePhase?.targetCalories ?? 0
  const pro = useProState()
  const adaptive = useMemo(
    () => adaptiveMaintenance(entries, bodyWeights, activePhase?.type),
    [entries, bodyWeights, activePhase?.type],
  )
  const trend = adaptive ? adaptive.trendKgPerWeek * (unit === 'kg' ? 1 : 2.20462) : 0
  const targetOff = adaptive && target ? Math.abs(adaptive.suggestedTarget - target) >= 100 : false

  function handleSave() {
    if (!date) return
    const existing = entries.find((e) => e.date === date)
    onUpsert({
      id: existing?.id ?? uid(),
      date,
      calories,
      protein,
      carbs,
      fat,
      notes: notes.trim() || undefined,
      meals: existing?.meals,
    })
    setNotes('')
  }

  return (
    <>
      <SectionHeader
        title="Calorie & macro log"
        subtitle="One entry per day. Snap a meal to add to today, or log totals manually."
        actions={
          <Button onClick={onOpenSnap}>
            <Icon name="camera" size={18} /> Snap a meal
          </Button>
        }
      />

      {adaptive && pro === 'free' && (
        <motion.div variants={itemVariants}>
          <ProLock
            title="Your real maintenance is ready"
            body={`Pro works it out from your last ${adaptive.days} days of food and ${adaptive.weighIns} weigh-ins, then suggests a target for your phase.`}
            reason="Real maintenance calories are part of Pro."
          >
            <Card className="adaptive">
              <div className="adaptive__head">
                <span className="adaptive__label">Your real maintenance</span>
                <strong>2,••• kcal/day</strong>
              </div>
              <p className="muted">Based on your food logs and weigh-ins.</p>
            </Card>
          </ProLock>
        </motion.div>
      )}

      {adaptive && pro !== 'free' && (
        <motion.div variants={itemVariants}>
          <Card className="adaptive">
            <div className="adaptive__head">
              <span className="adaptive__label">Your real maintenance</span>
              <strong>{adaptive.tdee.toLocaleString()} kcal/day</strong>
            </div>
            <p className="muted">
              From your last {adaptive.days} days of food logs and {adaptive.weighIns} weigh-ins: you averaged{' '}
              {adaptive.avgIntake.toLocaleString()} kcal while your weight{' '}
              {Math.abs(trend) < 0.1 ? 'held steady' : `${trend < 0 ? 'dropped' : 'rose'} ${Math.abs(trend).toFixed(1)} ${unit}/week`}.
            </p>
            {activePhase && targetOff && (
              <div className="adaptive__action">
                <span>
                  For {activePhase.type}, aim for <strong>{adaptive.suggestedTarget.toLocaleString()} kcal</strong> (now{' '}
                  {target.toLocaleString()}).
                </span>
                <Button onClick={() => onSetTarget(adaptive.suggestedTarget)}>Use {adaptive.suggestedTarget.toLocaleString()}</Button>
              </div>
            )}
          </Card>
        </motion.div>
      )}

      <motion.div className="grid grid--stats" variants={itemVariants}>
        <StatCard label="7-day average" value={avg7 ? `${avg7.toLocaleString()} kcal` : '—'} hint={`from ${last7.length} entr${last7.length === 1 ? 'y' : 'ies'}`} accent="accent" />
        <StatCard
          label="Target"
          value={target ? `${target.toLocaleString()} kcal` : '—'}
          hint={activePhase ? activePhase.type : 'no active phase'}
          accent="lime"
        />
        <StatCard
          label="Variance"
          value={target && avg7 ? `${avg7 - target > 0 ? '+' : ''}${avg7 - target}` : '—'}
          hint="avg vs target"
          accent={target && avg7 - target > 200 ? 'rose' : 'cyan'}
        />
        <StatCard label="Total entries" value={entries.length} hint="all-time" accent="amber" />
      </motion.div>

      {todayMeals.length > 0 && today && (
        <motion.div variants={itemVariants}>
          <Card>
            <div className="card__header">
              <h3>Today's meals</h3>
              <Pill tone="lime">{todayMeals.length}</Pill>
            </div>
            <ul className="meal-list">
              <AnimatePresence initial={false}>
                {todayMeals.map((m) => (
                  <motion.li
                    key={m.id}
                    className="meal-item"
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                  >
                    {m.thumbnailDataUrl ? (
                      <img src={m.thumbnailDataUrl} alt="" className="meal-item__thumb" />
                    ) : (
                      <div className="meal-item__thumb meal-item__thumb--placeholder" aria-hidden="true"><Icon name="food" size={20} /></div>
                    )}
                    <div className="meal-item__body">
                      <strong>{m.name}</strong>
                      <span className="muted">
                        {m.calories} kcal · P {m.protein}g · C {m.carbs}g · F {m.fat}g
                      </span>
                      {m.servingNote && <span className="muted">{m.servingNote}</span>}
                    </div>
                    <div className="meal-item__meta">
                      {m.confidence && (
                        <Pill tone={m.confidence === 'high' ? 'lime' : m.confidence === 'medium' ? 'amber' : 'rose'}>
                          {m.confidence}
                        </Pill>
                      )}
                      <button
                        type="button"
                        className="link-btn link-btn--danger"
                        onClick={() => onDeleteMeal(today.id, m.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </Card>
        </motion.div>
      )}

      <motion.div className="grid grid--two" variants={itemVariants}>
        <Card>
          <div className="card__header">
            <h3>Log a day manually</h3>
          </div>
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <div className="form-row">
            <Field label="Calories">
              <input type="number" value={calories || ''} onChange={(e) => setCalories(Number(e.target.value))} min={0} placeholder="2200" />
            </Field>
            <Field label="Protein (g)">
              <input type="number" value={protein || ''} onChange={(e) => setProtein(Number(e.target.value))} min={0} placeholder="180" />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Carbs (g)">
              <input type="number" value={carbs || ''} onChange={(e) => setCarbs(Number(e.target.value))} min={0} placeholder="220" />
            </Field>
            <Field label="Fat (g)">
              <input type="number" value={fat || ''} onChange={(e) => setFat(Number(e.target.value))} min={0} placeholder="70" />
            </Field>
          </div>
          <Field label="Notes (optional)">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cheat day, training day, fasted, etc." />
          </Field>
          <div className="card__footer">
            <Button onClick={handleSave}>Save entry</Button>
          </div>
        </Card>

        <Card>
          <div className="card__header">
            <h3>Last 7 days</h3>
          </div>
          {last7.length === 0 ? (
            <p className="card__lede">No entries yet. Snap a meal or log today's totals to start a streak.</p>
          ) : (
            <ul className="cal-list">
              {last7.map((e) => {
                const pct = target > 0 ? Math.min(140, Math.round((e.calories / target) * 100)) : 0
                return (
                  <motion.li key={e.id} className="cal-row" variants={itemVariants}>
                    <div className="cal-row__head">
                      <strong>{formatDate(e.date)}</strong>
                      <span className="muted">{e.calories.toLocaleString()} kcal</span>
                    </div>
                    {target > 0 && (
                      <div className="cal-row__bar">
                        <motion.span
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, pct)}%` }}
                          transition={{ duration: 0.6 }}
                          className={pct > 110 ? 'is-over' : pct < 80 ? 'is-under' : ''}
                        />
                      </div>
                    )}
                    <span className="muted">P {e.protein}g · C {e.carbs}g · F {e.fat}g</span>
                  </motion.li>
                )
              })}
            </ul>
          )}
        </Card>
      </motion.div>

      <SectionHeader title="Full log" subtitle={`${entries.length} entries`} />
      {entries.length === 0 ? (
        <EmptyState title="No entries yet" description="Log a day above to start your history." />
      ) : (
        <motion.div className="cal-table" variants={itemVariants}>
          <div className="cal-table__head">
            <span>Date</span>
            <span>Calories</span>
            <span>Protein</span>
            <span>Carbs</span>
            <span>Fat</span>
            <span></span>
          </div>
          {sorted.map((e) => (
            <motion.div key={e.id} className="cal-table__row" variants={itemVariants}>
              <span>
                {formatDate(e.date)}
                {e.meals && e.meals.length > 0 && (
                  <span className="muted"> · {e.meals.length} meal{e.meals.length === 1 ? '' : 's'}</span>
                )}
              </span>
              <span>{e.calories.toLocaleString()}</span>
              <span>{e.protein}g</span>
              <span>{e.carbs}g</span>
              <span>{e.fat}g</span>
              <button type="button" className="link-btn link-btn--danger" onClick={() => onDelete(e.id)}>Delete</button>
            </motion.div>
          ))}
        </motion.div>
      )}
    </>
  )
}
