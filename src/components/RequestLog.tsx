import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { BodyWeightEntry, CalorieEntry, Phase, PlannerLog, Profile, Supplement, Workout, WorkoutExercise } from '../types'
import { buildUserContext, improveWorkout, type UsageInfo } from '../lib/api'
import { Button, EmptyState, Pill, SectionHeader, itemVariants } from './ui'

interface Props {
  logs: PlannerLog[]
  onUpdate: (l: PlannerLog) => void
  onDelete: (id: string) => void
  onClear: () => void
  aiAvailable: boolean
  profile?: Profile
  phases: Phase[]
  supplements: Supplement[]
  workouts: Workout[]
  calories: CalorieEntry[]
  bodyWeights?: BodyWeightEntry[]
  recordUsage: (kind: 'workout' | 'coach' | 'insights' | 'meal', usage: UsageInfo) => void
  getIdToken?: () => Promise<string | null>
}

function formatTimestamp(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function emptyExercise(): WorkoutExercise {
  return { name: '', sets: 3, reps: '8-12', rest: '90s', notes: '' }
}

export function RequestLog({
  logs,
  onUpdate,
  onDelete,
  onClear,
  aiAvailable,
  profile,
  phases,
  supplements,
  workouts,
  calories,
  bodyWeights,
  recordUsage,
  getIdToken,
}: Props) {
  const [openId, setOpenId] = useState<string | null>(logs[0]?.id ?? null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<PlannerLog | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [improvingId, setImprovingId] = useState<string | null>(null)
  const [improveError, setImproveError] = useState<string | null>(null)

  function startEdit(log: PlannerLog) {
    // Deep clone so edits don't mutate stored state
    setDraft(JSON.parse(JSON.stringify(log)) as PlannerLog)
    setEditingId(log.id)
    setOpenId(log.id)
  }

  function cancelEdit() {
    setDraft(null)
    setEditingId(null)
  }

  function saveEdit() {
    if (!draft) return
    // Clean up any empty exercises
    const cleaned: PlannerLog = {
      ...draft,
      output: {
        ...draft.output,
        exercises: draft.output.exercises.filter((e) => e.name.trim().length > 0),
      },
    }
    onUpdate(cleaned)
    cancelEdit()
  }

  function patchDraft(patch: (d: PlannerLog) => PlannerLog) {
    if (!draft) return
    setDraft(patch(draft))
  }

  async function improveCurrent(guidance: string) {
    if (!draft) return
    setImprovingId(draft.id)
    setImproveError(null)
    try {
      const ctx = buildUserContext({ phases, supplements, workouts, calories, profile, bodyWeights })
      const result = await improveWorkout(
        draft.input,
        {
          name: draft.output.name,
          duration: draft.output.duration,
          notes: draft.output.notes,
          exercises: draft.output.exercises,
        },
        guidance,
        ctx,
        getIdToken,
      )
      recordUsage('workout', result.usage)
      setDraft({
        ...draft,
        output: {
          ...draft.output,
          name: result.name,
          duration: result.duration,
          notes: result.notes,
          exercises: result.exercises,
        },
      })
    } catch (e) {
      setImproveError(e instanceof Error ? e.message : 'Improve failed.')
    } finally {
      setImprovingId(null)
    }
  }

  return (
    <>
      <SectionHeader
        title="Request log"
        subtitle="Every workout the planner has ever generated for you. Edit any entry — fix exercises, swap reps, annotate."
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
            const editing = editingId === l.id && draft
            const view = editing ? draft : l
            return (
              <motion.li key={l.id} className={`log ${open ? 'is-open' : ''} ${editing ? 'is-editing' : ''}`} variants={itemVariants}>
                <button
                  type="button"
                  className="log__head"
                  onClick={() => {
                    if (editing) return
                    setOpenId(open ? null : l.id)
                  }}
                  aria-expanded={open}
                >
                  <span className="log__time">{formatTimestamp(l.timestamp)}</span>
                  <span className="log__summary">
                    <strong>{view.input.split}</strong>
                    <span className="muted">{view.input.equipment} · {view.input.intensity} · {view.input.duration}min</span>
                  </span>
                  <Pill tone="accent">{view.output.exercises.length} exercises</Pill>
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
                      {editing && draft ? (
                        <div className="log__edit">
                          <div className="log__edit-section">
                            <h4 className="log__edit-h4">Workout</h4>
                            <label className="field">
                              <span className="field__label">Name</span>
                              <input
                                type="text"
                                value={draft.output.name}
                                onChange={(e) =>
                                  patchDraft((d) => ({ ...d, output: { ...d.output, name: e.target.value } }))
                                }
                              />
                            </label>
                            <label className="field">
                              <span className="field__label">Coach notes</span>
                              <textarea
                                value={draft.output.notes ?? ''}
                                onChange={(e) =>
                                  patchDraft((d) => ({ ...d, output: { ...d.output, notes: e.target.value } }))
                                }
                                placeholder="Overall coaching note for this session…"
                              />
                            </label>
                          </div>

                          <div className="log__edit-section">
                            <h4 className="log__edit-h4">Your request notes</h4>
                            <textarea
                              value={draft.input.notes ?? ''}
                              onChange={(e) =>
                                patchDraft((d) => ({ ...d, input: { ...d.input, notes: e.target.value } }))
                              }
                              placeholder="What you originally asked for…"
                            />
                          </div>

                          <div className="log__edit-section">
                            <h4 className="log__edit-h4">Exercises</h4>
                            <div className="log__edit-exercises">
                              {draft.output.exercises.map((ex, i) => (
                                <div key={i} className="log__edit-exercise">
                                  <div className="log__edit-exercise-row">
                                    <input
                                      type="text"
                                      value={ex.name}
                                      placeholder="Exercise name"
                                      onChange={(e) =>
                                        patchDraft((d) => ({
                                          ...d,
                                          output: {
                                            ...d.output,
                                            exercises: d.output.exercises.map((x, j) =>
                                              j === i ? { ...x, name: e.target.value } : x,
                                            ),
                                          },
                                        }))
                                      }
                                      className="log__edit-name"
                                    />
                                    <button
                                      type="button"
                                      className="link-btn link-btn--danger"
                                      onClick={() =>
                                        patchDraft((d) => ({
                                          ...d,
                                          output: {
                                            ...d.output,
                                            exercises: d.output.exercises.filter((_, j) => j !== i),
                                          },
                                        }))
                                      }
                                      title="Remove"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                  <div className="log__edit-exercise-grid">
                                    <label className="field">
                                      <span className="field__label">Sets</span>
                                      <input
                                        type="number"
                                        min={1}
                                        max={20}
                                        value={ex.sets || ''}
                                        onChange={(e) =>
                                          patchDraft((d) => ({
                                            ...d,
                                            output: {
                                              ...d.output,
                                              exercises: d.output.exercises.map((x, j) =>
                                                j === i ? { ...x, sets: Number(e.target.value) || 0 } : x,
                                              ),
                                            },
                                          }))
                                        }
                                      />
                                    </label>
                                    <label className="field">
                                      <span className="field__label">Reps</span>
                                      <input
                                        type="text"
                                        value={ex.reps}
                                        placeholder="8-12"
                                        onChange={(e) =>
                                          patchDraft((d) => ({
                                            ...d,
                                            output: {
                                              ...d.output,
                                              exercises: d.output.exercises.map((x, j) =>
                                                j === i ? { ...x, reps: e.target.value } : x,
                                              ),
                                            },
                                          }))
                                        }
                                      />
                                    </label>
                                    <label className="field">
                                      <span className="field__label">Rest</span>
                                      <input
                                        type="text"
                                        value={ex.rest}
                                        placeholder="90s"
                                        onChange={(e) =>
                                          patchDraft((d) => ({
                                            ...d,
                                            output: {
                                              ...d.output,
                                              exercises: d.output.exercises.map((x, j) =>
                                                j === i ? { ...x, rest: e.target.value } : x,
                                              ),
                                            },
                                          }))
                                        }
                                      />
                                    </label>
                                  </div>
                                  <label className="field">
                                    <span className="field__label">Note (optional)</span>
                                    <input
                                      type="text"
                                      value={ex.notes ?? ''}
                                      placeholder="Form cue, tempo, etc."
                                      onChange={(e) =>
                                        patchDraft((d) => ({
                                          ...d,
                                          output: {
                                            ...d.output,
                                            exercises: d.output.exercises.map((x, j) =>
                                              j === i ? { ...x, notes: e.target.value } : x,
                                            ),
                                          },
                                        }))
                                      }
                                    />
                                  </label>
                                </div>
                              ))}
                              <button
                                type="button"
                                className="log__edit-add"
                                onClick={() =>
                                  patchDraft((d) => ({
                                    ...d,
                                    output: {
                                      ...d.output,
                                      exercises: [...d.output.exercises, emptyExercise()],
                                    },
                                  }))
                                }
                              >
                                + Add exercise
                              </button>
                            </div>
                          </div>

                          {aiAvailable && (
                            <div className="log__improve">
                              <span className="muted">Improve with AI:</span>
                              <div className="log__improve-buttons">
                                <button
                                  type="button"
                                  className="chip chip--mini"
                                  onClick={() => improveCurrent('Make this harder/heavier overall while keeping the same exercises.')}
                                  disabled={improvingId === l.id}
                                >
                                  Harder
                                </button>
                                <button
                                  type="button"
                                  className="chip chip--mini"
                                  onClick={() => improveCurrent('Reduce intensity and volume — I need a deload.')}
                                  disabled={improvingId === l.id}
                                >
                                  Deload
                                </button>
                                <button
                                  type="button"
                                  className="chip chip--mini"
                                  onClick={() => improveCurrent('Swap any exercises that overlap with my last 2 workouts. Keep the structure.')}
                                  disabled={improvingId === l.id}
                                >
                                  Swap repeats
                                </button>
                                <button
                                  type="button"
                                  className="chip chip--mini"
                                  onClick={() => improveCurrent('Apply RPE-based progression: increase load on low-RPE lifts, hold weight on high-RPE lifts.')}
                                  disabled={improvingId === l.id}
                                >
                                  Progress from RPE
                                </button>
                              </div>
                              {improvingId === l.id && (
                                <span className="muted">Gemini is rewriting…</span>
                              )}
                              {improveError && (
                                <span className="muted" style={{ color: 'var(--rose)' }}>{improveError}</span>
                              )}
                            </div>
                          )}
                          <div className="log__edit-footer">
                            <Button onClick={saveEdit} disabled={improvingId !== null}>Save changes</Button>
                            <Button variant="ghost" onClick={cancelEdit} disabled={improvingId !== null}>Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <>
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
                              {l.output.notes && (
                                <p className="muted log__output-note">{l.output.notes}</p>
                              )}
                              <ol className="exercise-list">
                                {l.output.exercises.map((ex, i) => (
                                  <li key={i} className="exercise">
                                    <span className="exercise__num">{i + 1}</span>
                                    <div className="exercise__body">
                                      <strong>{ex.name}</strong>
                                      <span className="muted">{ex.sets} × {ex.reps} · {ex.rest}</span>
                                      {ex.notes && <span className="muted">{ex.notes}</span>}
                                    </div>
                                  </li>
                                ))}
                              </ol>
                            </div>
                          </div>
                          <div className="log__entry-actions">
                            <Button variant="ghost" onClick={() => startEdit(l)}>Edit</Button>
                            {confirmDeleteId === l.id ? (
                              <>
                                <Button variant="danger" onClick={() => { onDelete(l.id); setConfirmDeleteId(null) }}>
                                  Confirm delete
                                </Button>
                                <Button variant="ghost" onClick={() => setConfirmDeleteId(null)}>
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button variant="danger" onClick={() => setConfirmDeleteId(l.id)}>
                                Delete
                              </Button>
                            )}
                          </div>
                        </>
                      )}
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
