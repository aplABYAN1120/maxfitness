import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Workout } from '../types'
import { formatDate } from '../storage'
import { Button, EmptyState, Pill, SectionHeader, itemVariants } from './ui'

interface Props {
  workouts: Workout[]
  onDelete: (id: string) => void
  onUpdate: (w: Workout) => void
}

const RPE_VALUES = [5, 6, 7, 8, 9, 10]

export function History({ workouts, onDelete, onUpdate }: Props) {
  const [openId, setOpenId] = useState<string | null>(workouts[0]?.id ?? null)

  function setRpe(workout: Workout, exerciseIdx: number, rpe: number | undefined) {
    const next: Workout = {
      ...workout,
      exercises: workout.exercises.map((ex, i) =>
        i === exerciseIdx ? { ...ex, rpe } : ex,
      ),
    }
    onUpdate(next)
  }

  return (
    <>
      <SectionHeader
        title="Workout history"
        subtitle={
          workouts.length === 0
            ? 'Saved workouts show up here.'
            : `${workouts.length} session${workouts.length === 1 ? '' : 's'} saved · tap any exercise to log RPE`
        }
      />

      {workouts.length === 0 ? (
        <EmptyState
          title="Nothing logged yet"
          description="Generate a workout and tap Save to history. Once it's here, log RPE per exercise so the AI can adapt your future sessions."
        />
      ) : (
        <motion.ul className="history" variants={itemVariants}>
          {workouts.map((w) => {
            const open = openId === w.id
            const ratedCount = w.exercises.filter((e) => typeof e.rpe === 'number').length
            return (
              <motion.li key={w.id} className={`history__item ${open ? 'is-open' : ''}`} variants={itemVariants}>
                <button
                  type="button"
                  className="history__head"
                  onClick={() => setOpenId(open ? null : w.id)}
                  aria-expanded={open}
                >
                  <div className="history__date">{formatDate(w.date)}</div>
                  <div className="history__title">
                    <strong>{w.name}</strong>
                    <span className="muted">
                      {w.exercises.length} exercises · {w.duration}min
                      {ratedCount > 0 && ` · ${ratedCount}/${w.exercises.length} RPE'd`}
                    </span>
                  </div>
                  <Pill tone="accent">{w.split}</Pill>
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      key="body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="history__body"
                    >
                      {w.notes && (
                        <div className="planner__coach-note">
                          <span className="planner__coach-label">Coach note</span>
                          <p>{w.notes}</p>
                        </div>
                      )}
                      <ol className="exercise-list">
                        {w.exercises.map((ex, i) => (
                          <li key={i} className="exercise exercise--rateable">
                            <span className="exercise__num">{i + 1}</span>
                            <div className="exercise__body">
                              <strong>{ex.name}</strong>
                              <span className="muted">
                                {ex.sets} × {ex.reps} · {ex.rest} rest
                              </span>
                              {ex.notes && <span className="muted">{ex.notes}</span>}
                            </div>
                            <div className="rpe">
                              <span className="rpe__label">RPE</span>
                              <div className="rpe__buttons">
                                {RPE_VALUES.map((v) => (
                                  <button
                                    key={v}
                                    type="button"
                                    className={`rpe__btn ${ex.rpe === v ? 'is-active' : ''}`}
                                    onClick={() => setRpe(w, i, ex.rpe === v ? undefined : v)}
                                    title={`Rate of perceived exertion: ${v}`}
                                  >
                                    {v}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                      <div className="history__footer">
                        <Button variant="danger" onClick={() => onDelete(w.id)}>Delete</Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            )
          })}
        </motion.ul>
      )}
    </>
  )
}
