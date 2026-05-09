import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { PlannerLog } from '../types'
import { Button, EmptyState, Pill, SectionHeader, itemVariants } from './ui'

interface Props {
  logs: PlannerLog[]
  onClear: () => void
}

function formatTimestamp(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function RequestLog({ logs, onClear }: Props) {
  const [openId, setOpenId] = useState<string | null>(logs[0]?.id ?? null)

  return (
    <>
      <SectionHeader
        title="Request log"
        subtitle="Every workout the planner has ever generated for you, with the inputs that produced it."
        actions={
          logs.length > 0 ? (
            <Button variant="ghost" onClick={onClear}>Clear log</Button>
          ) : null
        }
      />

      {logs.length === 0 ? (
        <EmptyState
          title="No requests yet"
          description="Generate a workout in the Plan tab and the request will land here."
        />
      ) : (
        <motion.ul className="logs" variants={itemVariants}>
          {logs.map((l) => {
            const open = openId === l.id
            return (
              <motion.li key={l.id} className={`log ${open ? 'is-open' : ''}`} variants={itemVariants}>
                <button
                  type="button"
                  className="log__head"
                  onClick={() => setOpenId(open ? null : l.id)}
                  aria-expanded={open}
                >
                  <span className="log__time">{formatTimestamp(l.timestamp)}</span>
                  <span className="log__summary">
                    <strong>{l.input.split}</strong>
                    <span className="muted">{l.input.equipment} · {l.input.intensity} · {l.input.duration}min</span>
                  </span>
                  <Pill tone="accent">{l.output.exercises.length} exercises</Pill>
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      key="body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="log__body"
                    >
                      <div className="log__columns">
                        <div>
                          <h4>Input</h4>
                          <dl className="log__dl">
                            <dt>Split</dt><dd>{l.input.split}</dd>
                            <dt>Equipment</dt><dd>{l.input.equipment}</dd>
                            <dt>Intensity</dt><dd>{l.input.intensity}</dd>
                            <dt>Duration</dt><dd>{l.input.duration} min</dd>
                            {l.input.notes ? (
                              <>
                                <dt>Notes</dt><dd>{l.input.notes}</dd>
                              </>
                            ) : null}
                          </dl>
                        </div>
                        <div>
                          <h4>Output</h4>
                          <ol className="exercise-list">
                            {l.output.exercises.map((ex, i) => (
                              <li key={i} className="exercise">
                                <span className="exercise__num">{i + 1}</span>
                                <div className="exercise__body">
                                  <strong>{ex.name}</strong>
                                  <span className="muted">{ex.sets} × {ex.reps} · {ex.rest}</span>
                                </div>
                              </li>
                            ))}
                          </ol>
                        </div>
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
