// Live workout screen: log weight × reps per set, auto rest timer, PRs on finish.
// Designed for one-handed use between sets: big targets, last-time numbers
// pre-filled (one tap to log a repeat), no prompts or interruptions.
import { askConfirm } from '../lib/confirm'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { WeightUnit, Workout } from '../types'
import {
  type LiveDraft,
  finish,
  fmtClock,
  fmtWeight,
  lastPerformance,
  overloadHint,
  parseRestSeconds,
  toKg,
} from '../lib/liveWorkout'
import { isNative } from '../lib/platform'
import { successHaptic, tapHaptic } from '../lib/haptics'
import { todayISO } from '../storage'
import { Icon } from './Icon'
import { BAR, isBarbell, platesPerSide, swapOptions } from '../lib/progress'

const REST_NOTIF_ID = 2001

/** Phone notification when rest ends while the app is in the background.
 *  Only if notifications were already allowed — never prompts mid-workout. */
async function scheduleRestNotice(endsAt: number | null) {
  if (!isNative) return
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.cancel({ notifications: [{ id: REST_NOTIF_ID }] }).catch(() => {})
    if (!endsAt || endsAt - Date.now() < 5000) return
    const perm = await LocalNotifications.checkPermissions()
    if (perm.display !== 'granted') return
    await LocalNotifications.schedule({
      notifications: [{ id: REST_NOTIF_ID, title: 'Rest is over', body: 'Next set is up.', schedule: { at: new Date(endsAt), allowWhileIdle: true } }],
    })
  } catch {
    /* notifications are a nice-to-have */
  }
}

/** Number input that keeps exactly what the user typed ("62." stays "62.") */
function NumField({
  value,
  placeholder,
  onCommit,
  decimal,
  label,
  disabled,
}: {
  value: string
  placeholder: string
  onCommit: (v: number | null) => void
  decimal?: boolean
  label: string
  disabled?: boolean
}) {
  const [text, setText] = useState(value)
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setText(value)
  }, [value])
  return (
    <input
      className="live-set__input"
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      disabled={disabled}
      onFocus={(e) => {
        focused.current = true
        e.currentTarget.select()
      }}
      onBlur={() => {
        focused.current = false
        setText(value)
      }}
      onChange={(e) => {
        const t = e.target.value.replace(',', '.')
        if (!/^\d{0,4}(\.\d{0,2})?$/.test(t)) return
        setText(t)
        onCommit(t === '' || t === '.' ? null : Number(t))
      }}
    />
  )
}

interface Props {
  draft: LiveDraft
  setDraft: (d: LiveDraft | null) => void
  minimized: boolean
  setMinimized: (m: boolean) => void
  history: Workout[]
  unit: WeightUnit
  onFinish: (w: Workout) => void
}

export function LiveWorkout({ draft, setDraft, minimized, setMinimized, history, unit, onFinish }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const [summary, setSummary] = useState<Workout | null>(null)
  const firedFor = useRef<number | null>(null)
  const [swapFor, setSwapFor] = useState<number | null>(null)

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(t)
  }, [])

  const restLeft = draft.restEndsAt ? Math.ceil((draft.restEndsAt - now) / 1000) : null
  const resting = restLeft !== null && restLeft > 0

  // Rest finished: one buzz, then clear the timer after a beat.
  useEffect(() => {
    if (draft.restEndsAt && restLeft !== null && restLeft <= 0 && firedFor.current !== draft.restEndsAt) {
      firedFor.current = draft.restEndsAt
      successHaptic()
      const t = window.setTimeout(() => setDraft({ ...draft, restEndsAt: null }), 2500)
      return () => window.clearTimeout(t)
    }
  }, [restLeft, draft, setDraft])

  const lasts = useMemo(
    () => draft.workout.exercises.map((ex) => lastPerformance(ex.name, history, draft.workout.id)),
    [draft.workout.exercises, draft.workout.id, history],
  )

  const elapsed = (now - Date.parse(draft.startedAt)) / 1000
  const totalSets = draft.workout.exercises.reduce((n, ex) => n + (ex.log?.length ?? 0), 0)
  const doneSets = draft.workout.exercises.reduce((n, ex) => n + (ex.log?.filter((s) => s.done).length ?? 0), 0)

  function update(exIdx: number, setIdx: number, patch: Partial<{ weightKg: number | null; reps: number | null; done: boolean }>) {
    const exercises = draft.workout.exercises.map((ex, i) =>
      i !== exIdx ? ex : { ...ex, log: (ex.log ?? []).map((s, j) => (j === setIdx ? { ...s, ...patch } : s)) },
    )
    setDraft({ ...draft, workout: { ...draft.workout, exercises } })
  }

  /** Suggested values for a set: this session's previous set → last time's same set → overload hint. */
  function suggest(exIdx: number, setIdx: number) {
    const ex = draft.workout.exercises[exIdx]
    const prev = setIdx > 0 ? ex.log?.[setIdx - 1] : undefined
    const last = lasts[exIdx]
    const lastSet = last?.sets[Math.min(setIdx, (last?.sets.length ?? 1) - 1)]
    const hint = overloadHint(last, ex.reps, unit)
    const weightKg = prev?.done && prev.weightKg != null ? prev.weightKg : (hint ?? lastSet?.weightKg ?? null)
    const reps = prev?.done && prev.reps != null ? prev.reps : (lastSet?.reps ?? null)
    return { weightKg, reps }
  }

  function toggleSet(exIdx: number, setIdx: number) {
    const ex = draft.workout.exercises[exIdx]
    const s = ex.log?.[setIdx]
    if (!s) return
    if (s.done) {
      update(exIdx, setIdx, { done: false })
      return
    }
    const sug = suggest(exIdx, setIdx)
    // Nothing typed: log what's suggested (last time / previous set), else the plan's top rep target.
    const reps = s.reps ?? sug.reps ?? (Number(ex.reps.match(/\d+/g)?.pop()) || null)
    if (!reps) return
    const weightKg = s.weightKg ?? sug.weightKg
    const restSec = parseRestSeconds(ex.rest)
    const endsAt = Date.now() + restSec * 1000
    const exercises = draft.workout.exercises.map((e, i) =>
      i !== exIdx ? e : { ...e, log: (e.log ?? []).map((x, j) => (j === setIdx ? { weightKg, reps, done: true } : x)) },
    )
    tapHaptic()
    setDraft({ ...draft, workout: { ...draft.workout, exercises }, restEndsAt: endsAt, restTotalSec: restSec })
    void scheduleRestNotice(endsAt)
  }

  /** Replace an exercise; logged sets stay, unfinished ones are cleared for the new lift. */
  function swapExercise(exIdx: number, name: string) {
    const exercises = draft.workout.exercises.map((ex, i) =>
      i !== exIdx
        ? ex
        : {
            ...ex,
            name,
            notes: undefined,
            log: (ex.log ?? []).filter((s) => s.done).length
              ? ex.log
              : (ex.log ?? []).map(() => ({ weightKg: null, reps: null, done: false })),
          },
    )
    tapHaptic()
    setSwapFor(null)
    setDraft({ ...draft, workout: { ...draft.workout, exercises } })
  }

  /** Weight to show plates for: the next unfinished set (typed or suggested). */
  function workingWeight(exIdx: number): number | null {
    const log = draft.workout.exercises[exIdx].log ?? []
    const i = log.findIndex((s) => !s.done)
    if (i === -1) return null
    return log[i].weightKg ?? suggest(exIdx, i).weightKg
  }

  function addSet(exIdx: number) {
    const exercises = draft.workout.exercises.map((ex, i) =>
      i !== exIdx ? ex : { ...ex, log: [...(ex.log ?? []), { weightKg: null, reps: null, done: false }] },
    )
    setDraft({ ...draft, workout: { ...draft.workout, exercises } })
  }

  function removeSet(exIdx: number) {
    const ex = draft.workout.exercises[exIdx]
    const log = ex.log ?? []
    if (log.length <= 1 || log[log.length - 1].done) return
    const exercises = draft.workout.exercises.map((e, i) => (i !== exIdx ? e : { ...e, log: log.slice(0, -1) }))
    setDraft({ ...draft, workout: { ...draft.workout, exercises } })
  }

  function adjustRest(delta: number) {
    if (!draft.restEndsAt) return
    const endsAt = Math.max(Date.now() + 1000, draft.restEndsAt + delta * 1000)
    setDraft({ ...draft, restEndsAt: endsAt, restTotalSec: Math.max(draft.restTotalSec + delta, 1) })
    void scheduleRestNotice(endsAt)
  }

  function skipRest() {
    setDraft({ ...draft, restEndsAt: null })
    void scheduleRestNotice(null)
  }

  async function onFinishTap() {
    if (doneSets === 0) {
      if (await askConfirm({ title: 'No sets logged yet', body: 'Discard this workout?', confirmLabel: 'Discard', cancelLabel: 'Keep going', danger: true })) discard()
      return
    }
    setSummary(finish(draft, history, todayISO()))
  }

  function discard() {
    void scheduleRestNotice(null)
    setDraft(null)
  }

  function save() {
    if (!summary) return
    void scheduleRestNotice(null)
    successHaptic()
    onFinish(summary)
    setSummary(null)
    setDraft(null)
  }

  // ---- Minimized: a slim bar above the tab bar ----
  if (minimized) {
    return (
      <button type="button" className="live-mini" onClick={() => setMinimized(false)}>
        <span className="live-mini__dot" aria-hidden="true" />
        <span className="live-mini__name">{draft.workout.name}</span>
        <span className="live-mini__time">{resting ? `Rest ${fmtClock(restLeft!)}` : fmtClock(elapsed)}</span>
        <Icon name="chevronDown" size={18} style={{ transform: 'rotate(180deg)' }} />
      </button>
    )
  }

  const volumeUnit = summary ? Math.round(unit === 'kg' ? summary.session!.volumeKg : summary.session!.volumeKg / 0.45359237) : 0

  return (
    <motion.div
      className="live"
      role="dialog"
      aria-modal="true"
      aria-label="Workout in progress"
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1, transition: { type: 'spring', stiffness: 420, damping: 38 } }}
      exit={{ y: 40, opacity: 0, transition: { duration: 0.15 } }}
    >
      <header className="live__bar">
        <button type="button" className="live__icon-btn" aria-label="Minimize workout" onClick={() => setMinimized(true)}>
          <Icon name="chevronDown" />
        </button>
        <div className="live__title">
          <strong>{draft.workout.name}</strong>
          <span>
            {fmtClock(elapsed)} · {doneSets}/{totalSets} sets
          </span>
        </div>
        <button type="button" className="live__finish" onClick={onFinishTap}>
          Finish
        </button>
      </header>

      <div className="live__progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${totalSets ? doneSets / totalSets : 0})` }} />
      </div>

      <div className="live__scroll">
        {draft.workout.exercises.map((ex, exIdx) => {
          const last = lasts[exIdx]
          const hint = overloadHint(last, ex.reps, unit)
          const ww = isBarbell(ex.name) ? workingWeight(exIdx) : null
          const plates = ww != null ? platesPerSide(ww, unit) : null
          const anyDone = (ex.log ?? []).some((s) => s.done)
          const swaps = swapFor === exIdx ? swapOptions(ex.name, draft.workout.exercises.map((e) => e.name)) : []
          return (
            <section className="live-ex" key={exIdx}>
              <div className="live-ex__head">
                <div className="live-ex__title">
                  <h3>{ex.name}</h3>
                  {!anyDone && (
                    <button
                      type="button"
                      className="live-chip live-chip--sm"
                      aria-expanded={swapFor === exIdx}
                      onClick={() => setSwapFor(swapFor === exIdx ? null : exIdx)}
                    >
                      <Icon name="swap" size={14} /> Swap
                    </button>
                  )}
                </div>
                <span className="live-ex__target">
                  {ex.sets} × {ex.reps} · <Icon name="timer" size={14} /> {fmtClock(parseRestSeconds(ex.rest))}
                </span>
                {hint != null ? (
                  <span className="live-ex__hint">
                    You hit every rep last time. Try {fmtWeight(hint, unit)} {unit}.
                  </span>
                ) : last ? (
                  <span className="live-ex__last">
                    Last time: {last.sets.map((s) => (s.weightKg ? `${fmtWeight(s.weightKg, unit)}×${s.reps}` : `${s.reps}`)).join(', ')}
                  </span>
                ) : null}
                {ex.notes && <span className="live-ex__notes">{ex.notes}</span>}
                {plates && (
                  <span className="live-ex__plates">
                    Each side of the {BAR[unit]} {unit} bar: <strong>{plates.plates.join(' + ')}</strong>
                    {plates.leftover > 0 && ` (+${plates.leftover} ${unit} can't be loaded exactly)`}
                  </span>
                )}
              </div>
              {swapFor === exIdx && (
                <div className="live-swap">
                  <span className="live-swap__label">Same muscle, swap to:</span>
                  {swaps.length ? (
                    <div className="live-swap__opts">
                      {swaps.map((name) => (
                        <button key={name} type="button" className="live-chip" onClick={() => swapExercise(exIdx, name)}>
                          {name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="muted">No close alternatives found for this one.</span>
                  )}
                </div>
              )}

              <div className="live-set live-set--head" aria-hidden="true">
                <span>Set</span>
                <span>{unit}</span>
                <span>Reps</span>
                <span />
              </div>
              {(ex.log ?? []).map((s, setIdx) => {
                const sug = suggest(exIdx, setIdx)
                return (
                  <div className={`live-set ${s.done ? 'is-done' : ''}`} key={setIdx}>
                    <span className="live-set__num">{setIdx + 1}</span>
                    <NumField
                      decimal
                      label={`Set ${setIdx + 1} weight in ${unit}`}
                      value={fmtWeight(s.weightKg, unit)}
                      placeholder={sug.weightKg != null ? fmtWeight(sug.weightKg, unit) : '—'}
                      onCommit={(v) => update(exIdx, setIdx, { weightKg: v == null ? null : toKg(v, unit) })}
                    />
                    <NumField
                      label={`Set ${setIdx + 1} reps`}
                      value={s.reps == null ? '' : String(s.reps)}
                      placeholder={sug.reps != null ? String(sug.reps) : (ex.reps.match(/\d+/)?.[0] ?? '—')}
                      onCommit={(v) => update(exIdx, setIdx, { reps: v == null ? null : Math.round(v) })}
                    />
                    <button
                      type="button"
                      className="live-set__check"
                      aria-label={s.done ? `Undo set ${setIdx + 1}` : `Complete set ${setIdx + 1}`}
                      aria-pressed={s.done}
                      onClick={() => toggleSet(exIdx, setIdx)}
                    >
                      <Icon name="check" size={20} />
                    </button>
                  </div>
                )
              })}
              <div className="live-ex__actions">
                <button type="button" className="live-chip" onClick={() => addSet(exIdx)}>
                  <Icon name="plus" size={16} /> Add set
                </button>
                {(ex.log?.length ?? 0) > 1 && !ex.log?.[ex.log.length - 1].done && (
                  <button type="button" className="live-chip" onClick={() => removeSet(exIdx)}>
                    <Icon name="minus" size={16} /> Remove set
                  </button>
                )}
              </div>
            </section>
          )
        })}

        <button
          type="button"
          className="live__discard"
          onClick={async () => {
            if (await askConfirm({ title: 'Discard this workout?', body: 'Sets you logged in this session will be lost.', confirmLabel: 'Discard', cancelLabel: 'Keep going', danger: true })) discard()
          }}
        >
          <Icon name="trash" size={16} /> Discard workout
        </button>
      </div>

      <AnimatePresence>
        {draft.restEndsAt && (
          <motion.div
            className={`rest ${resting ? '' : 'is-over'}`}
            role="timer"
            aria-live="polite"
            initial={{ y: '100%' }}
            animate={{ y: 0, transition: { type: 'spring', stiffness: 500, damping: 40 } }}
            exit={{ y: '100%', transition: { duration: 0.15 } }}
          >
            <div className="rest__track" aria-hidden="true">
              <span style={{ transform: `scaleX(${resting ? restLeft! / Math.max(draft.restTotalSec, 1) : 0})` }} />
            </div>
            <div className="rest__row">
              <button type="button" className="rest__btn" onClick={() => adjustRest(-15)} disabled={!resting}>
                −15
              </button>
              <div className="rest__time">
                <span>{resting ? 'Rest' : 'Go'}</span>
                <strong>{resting ? fmtClock(restLeft!) : 'Next set'}</strong>
              </div>
              <button type="button" className="rest__btn" onClick={() => adjustRest(15)} disabled={!resting}>
                +15
              </button>
              <button type="button" className="rest__btn rest__btn--skip" onClick={skipRest}>
                {resting ? 'Skip' : 'Close'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {summary && (
          <>
            <motion.div className="sheet-scrim live-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div
              className="live-summary"
              role="dialog"
              aria-label="Workout summary"
              initial={{ y: '100%' }}
              animate={{ y: 0, transition: { type: 'spring', stiffness: 420, damping: 40 } }}
              exit={{ y: '100%', transition: { duration: 0.18 } }}
            >
              <h2>Workout complete</h2>
              <p className="muted">{summary.name}</p>
              <div className="live-summary__stats">
                <div>
                  <strong>{summary.duration}</strong>
                  <span>{summary.duration === 1 ? 'minute' : 'minutes'}</span>
                </div>
                <div>
                  <strong>{summary.session!.setsDone}</strong>
                  <span>sets</span>
                </div>
                <div>
                  <strong>{volumeUnit.toLocaleString()}</strong>
                  <span>{unit} volume</span>
                </div>
              </div>
              {summary.session!.prs.length > 0 && (
                <ul className="live-summary__prs">
                  {summary.session!.prs.map((name) => (
                    <li key={name}>
                      <Icon name="trophy" size={18} /> New record: <strong>{name}</strong>
                    </li>
                  ))}
                </ul>
              )}
              <div className="live-summary__actions">
                <button type="button" className="btn btn--primary" onClick={save}>
                  Save workout
                </button>
                <button type="button" className="btn btn--ghost" onClick={() => setSummary(null)}>
                  Keep going
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
