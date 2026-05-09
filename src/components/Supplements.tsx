import { useState } from 'react'
import { motion } from 'framer-motion'
import type { Supplement } from '../types'
import { formatDate, todayISO, uid } from '../storage'
import { Button, Card, EmptyState, Field, Pill, SectionHeader, itemVariants } from './ui'

interface Props {
  supplements: Supplement[]
  onAdd: (s: Supplement) => void
  onToggle: (id: string) => void
  onDelete: (id: string) => void
}

const frequencyOpts = ['Daily', 'AM only', 'PM only', 'Pre-workout', 'Post-workout', 'As needed']

export function Supplements({ supplements, onAdd, onToggle, onDelete }: Props) {
  const [name, setName] = useState('')
  const [dosage, setDosage] = useState('')
  const [frequency, setFrequency] = useState('Daily')
  const [startDate, setStartDate] = useState(todayISO())
  const [notes, setNotes] = useState('')

  function handleAdd() {
    if (!name.trim()) return
    onAdd({
      id: uid(),
      name: name.trim(),
      dosage: dosage.trim() || '—',
      frequency,
      startDate,
      active: true,
      notes: notes.trim() || undefined,
    })
    setName('')
    setDosage('')
    setNotes('')
  }

  const active = supplements.filter((s) => s.active)
  const inactive = supplements.filter((s) => !s.active)

  return (
    <>
      <SectionHeader
        title="Supplements"
        subtitle="Track what you take, dosages, and when you started. Toggle off when you stop without losing the record."
      />

      <motion.div className="grid grid--two" variants={itemVariants}>
        <Card>
          <div className="card__header">
            <h3>Add supplement</h3>
          </div>
          <div className="form-row">
            <Field label="Name">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Creatine monohydrate" />
            </Field>
            <Field label="Dosage">
              <input value={dosage} onChange={(e) => setDosage(e.target.value)} placeholder="5g" />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Frequency">
              <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                {frequencyOpts.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </Field>
            <Field label="Start date">
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Notes (optional)">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Brand, why you're taking it, etc." />
          </Field>
          <div className="card__footer">
            <Button onClick={handleAdd}>Add</Button>
          </div>
        </Card>

        <Card>
          <div className="card__header">
            <h3>Active</h3>
            <Pill tone="lime">{active.length}</Pill>
          </div>
          {active.length === 0 ? (
            <p className="card__lede">Nothing active. Add one to get started.</p>
          ) : (
            <ul className="supp-list">
              {active.map((s) => (
                <motion.li key={s.id} className="supp-row" variants={itemVariants}>
                  <div>
                    <strong>{s.name}</strong>
                    <span className="muted">{s.dosage} · {s.frequency} · since {formatDate(s.startDate)}</span>
                    {s.notes ? <span className="muted">{s.notes}</span> : null}
                  </div>
                  <div className="supp-row__actions">
                    <button type="button" className="link-btn" onClick={() => onToggle(s.id)}>Pause</button>
                    <button type="button" className="link-btn link-btn--danger" onClick={() => onDelete(s.id)}>Delete</button>
                  </div>
                </motion.li>
              ))}
            </ul>
          )}
        </Card>
      </motion.div>

      <SectionHeader title="Paused" subtitle={`${inactive.length} on hold`} />
      {inactive.length === 0 ? (
        <EmptyState title="Nothing paused" description="When you stop a supplement, it moves here so you keep the record." />
      ) : (
        <motion.ul className="supp-list" variants={itemVariants}>
          {inactive.map((s) => (
            <motion.li key={s.id} className="supp-row supp-row--inactive" variants={itemVariants}>
              <div>
                <strong>{s.name}</strong>
                <span className="muted">{s.dosage} · {s.frequency} · started {formatDate(s.startDate)}</span>
              </div>
              <div className="supp-row__actions">
                <button type="button" className="link-btn" onClick={() => onToggle(s.id)}>Resume</button>
                <button type="button" className="link-btn link-btn--danger" onClick={() => onDelete(s.id)}>Delete</button>
              </div>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </>
  )
}
