import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Meal } from '../types'
import { analyzeMeal, type MealAnalysis, type UsageInfo } from '../lib/api'
import { processMealImage, type ProcessedImage } from '../lib/image'
import { todayISO, uid } from '../storage'
import { Button, Field, Pill } from './ui'

interface Props {
  open: boolean
  onClose: () => void
  onAdd: (meal: Meal) => void
  recordUsage: (kind: 'workout' | 'coach' | 'insights' | 'meal', usage: UsageInfo) => void
  getIdToken?: () => Promise<string | null>
}

type Step = 'pick' | 'preview' | 'analyzing' | 'review' | 'error'

interface DraftMeal {
  name: string
  description: string
  calories: number
  protein: number
  carbs: number
  fat: number
  confidence: 'low' | 'medium' | 'high'
  servingNote: string
  warnings: string[]
}

function fromAnalysis(a: MealAnalysis): DraftMeal {
  return {
    name: a.name,
    description: a.description,
    calories: a.calories,
    protein: a.protein,
    carbs: a.carbs,
    fat: a.fat,
    confidence: a.confidence,
    servingNote: a.servingNote,
    warnings: a.warnings,
  }
}

export function SnapMeal({ open, onClose, onAdd, recordUsage, getIdToken }: Props) {
  const [step, setStep] = useState<Step>('pick')
  const [error, setError] = useState<string | null>(null)
  const [processed, setProcessed] = useState<ProcessedImage | null>(null)
  const [note, setNote] = useState('')
  const [draft, setDraft] = useState<DraftMeal | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) {
      // Reset state when modal closes
      setStep('pick')
      setError(null)
      setProcessed(null)
      setNote('')
      setDraft(null)
    }
  }, [open])

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)
    try {
      const img = await processMealImage(file)
      setProcessed(img)
      setStep('preview')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not process image.')
      setStep('error')
    }
  }

  async function handleAnalyze() {
    if (!processed) return
    setStep('analyzing')
    setError(null)
    try {
      const result = await analyzeMeal(processed.base64, processed.mimeType, note || undefined, getIdToken)
      setDraft(fromAnalysis(result.meal))
      recordUsage('meal', result.usage)
      setStep('review')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed.')
      setStep('error')
    }
  }

  function handleConfirm() {
    if (!draft || !processed) return
    const now = new Date().toISOString()
    const meal: Meal = {
      id: uid(),
      date: todayISO(),
      ts: now,
      name: draft.name.trim() || 'Meal',
      description: draft.description?.trim() || undefined,
      calories: Math.max(0, Math.round(draft.calories)),
      protein: Math.max(0, Math.round(draft.protein)),
      carbs: Math.max(0, Math.round(draft.carbs)),
      fat: Math.max(0, Math.round(draft.fat)),
      confidence: draft.confidence,
      servingNote: draft.servingNote || undefined,
      source: 'photo',
      thumbnailDataUrl: processed.thumbnailDataUrl,
    }
    onAdd(meal)
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="snap"
            role="dialog"
            aria-modal="true"
            aria-labelledby="snap-title"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
          >
            <header className="snap__header">
              <div>
                <h2 id="snap-title">Snap a meal</h2>
                <span className="muted">Gemini will estimate calories and macros from a photo.</span>
              </div>
              <button type="button" className="snap__close" onClick={onClose} aria-label="Close">
                ×
              </button>
            </header>

            <div className="snap__body">
              {step === 'pick' && (
                <div className="snap__pick">
                  <p className="muted">
                    Take or upload a photo of your meal. We'll get a confidence-rated estimate you can edit before saving.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                    style={{ display: 'none' }}
                  />
                  <Button onClick={() => fileInputRef.current?.click()}>
                    Choose photo or take one
                  </Button>
                </div>
              )}

              {(step === 'preview' || step === 'analyzing') && processed && (
                <div className="snap__preview">
                  <div className="snap__image">
                    <img src={processed.thumbnailDataUrl} alt="Meal preview" />
                  </div>
                  <Field label="Add context (optional)" hint="e.g. 'cooked in olive oil', 'two slices', 'half-eaten'">
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Anything Gemini can't see from the photo…"
                      disabled={step === 'analyzing'}
                    />
                  </Field>
                  <div className="snap__actions">
                    <Button onClick={handleAnalyze} disabled={step === 'analyzing'}>
                      {step === 'analyzing' ? 'Gemini is analyzing…' : 'Analyze'}
                    </Button>
                    <Button variant="ghost" onClick={() => { setStep('pick'); setProcessed(null) }}>
                      Pick different photo
                    </Button>
                  </div>
                </div>
              )}

              {step === 'review' && draft && processed && (
                <div className="snap__review">
                  <div className="snap__review-top">
                    <div className="snap__image snap__image--small">
                      <img src={processed.thumbnailDataUrl} alt="Meal preview" />
                    </div>
                    <div className="snap__review-meta">
                      <Field label="Name">
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        />
                      </Field>
                      <div className="snap__confidence">
                        <span className="muted">Confidence</span>
                        <Pill tone={draft.confidence === 'high' ? 'lime' : draft.confidence === 'medium' ? 'amber' : 'rose'}>
                          {draft.confidence}
                        </Pill>
                        {draft.servingNote && <span className="muted">{draft.servingNote}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="form-row">
                    <Field label="Calories">
                      <input
                        type="number"
                        min={0}
                        value={draft.calories}
                        onChange={(e) => setDraft({ ...draft, calories: Number(e.target.value) || 0 })}
                      />
                    </Field>
                    <Field label="Protein (g)">
                      <input
                        type="number"
                        min={0}
                        value={draft.protein}
                        onChange={(e) => setDraft({ ...draft, protein: Number(e.target.value) || 0 })}
                      />
                    </Field>
                  </div>
                  <div className="form-row">
                    <Field label="Carbs (g)">
                      <input
                        type="number"
                        min={0}
                        value={draft.carbs}
                        onChange={(e) => setDraft({ ...draft, carbs: Number(e.target.value) || 0 })}
                      />
                    </Field>
                    <Field label="Fat (g)">
                      <input
                        type="number"
                        min={0}
                        value={draft.fat}
                        onChange={(e) => setDraft({ ...draft, fat: Number(e.target.value) || 0 })}
                      />
                    </Field>
                  </div>

                  {draft.warnings.length > 0 && (
                    <div className="snap__warnings">
                      <span className="muted">Things to double-check:</span>
                      <ul>
                        {draft.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="snap__actions">
                    <Button onClick={handleConfirm}>Add to today</Button>
                    <Button variant="ghost" onClick={() => { setStep('preview'); setDraft(null) }}>
                      Re-analyze
                    </Button>
                  </div>
                </div>
              )}

              {step === 'error' && (
                <div className="snap__error">
                  <Pill tone="rose">error</Pill>
                  <p>{error || 'Something went wrong.'}</p>
                  <Button variant="ghost" onClick={() => { setStep('pick'); setError(null); setProcessed(null) }}>
                    Try again
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
