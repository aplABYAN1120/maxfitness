import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Meal } from '../types'
import { analyzeMeal, parseMealText, type MealAnalysis, type UsageInfo } from '../lib/api'
import { processMealImage, type ProcessedImage } from '../lib/image'
import { todayISO, uid } from '../storage'
import { Button, Field, Pill } from './ui'
import { Icon } from './Icon'

interface Props {
  open: boolean
  onClose: () => void
  onAdd: (meal: Meal) => void
  recordUsage: (kind: 'workout' | 'coach' | 'insights' | 'meal', usage: UsageInfo) => void
  getIdToken?: () => Promise<string | null>
}

type Mode = 'photo' | 'text'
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
  const [mode, setMode] = useState<Mode>('photo')
  const [step, setStep] = useState<Step>('pick')
  const [error, setError] = useState<string | null>(null)
  const [processed, setProcessed] = useState<ProcessedImage | null>(null)
  const [textInput, setTextInput] = useState('')
  const [note, setNote] = useState('')
  const [draft, setDraft] = useState<DraftMeal | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) {
      setMode('photo')
      setStep('pick')
      setError(null)
      setProcessed(null)
      setTextInput('')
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

  async function handleAnalyzePhoto() {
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

  async function handleAnalyzeText() {
    const text = textInput.trim()
    if (!text) return
    setStep('analyzing')
    setError(null)
    try {
      const result = await parseMealText(text, getIdToken)
      setDraft(fromAnalysis(result.meal))
      recordUsage('meal', result.usage)
      setStep('review')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Parse failed.')
      setStep('error')
    }
  }

  function handleConfirm() {
    if (!draft) return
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
      source: mode === 'photo' ? 'photo' : 'manual',
      thumbnailDataUrl: processed?.thumbnailDataUrl,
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
                <h2 id="snap-title">Log a meal</h2>
                <span className="muted">Photo or quick text — Gemini estimates calories and macros.</span>
              </div>
              <button type="button" className="snap__close" onClick={onClose} aria-label="Close">
                ×
              </button>
            </header>

            {step === 'pick' && (
              <div className="snap__tabs">
                <button
                  type="button"
                  className={`snap__tab ${mode === 'photo' ? 'is-active' : ''}`}
                  onClick={() => setMode('photo')}
                >
                  <Icon name="camera" size={16} /> Photo
                </button>
                <button
                  type="button"
                  className={`snap__tab ${mode === 'text' ? 'is-active' : ''}`}
                  onClick={() => setMode('text')}
                >
                  <Icon name="pen" size={16} /> Text
                </button>
              </div>
            )}

            <div className="snap__body">
              {step === 'pick' && mode === 'photo' && (
                <div className="snap__pick">
                  <p className="muted">
                    Take a photo of your meal or upload one from your gallery. We'll get a confidence-rated estimate you can edit before saving.
                  </p>
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                    style={{ display: 'none' }}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                    style={{ display: 'none' }}
                  />
                  <div className="snap__pick-buttons">
                    <Button onClick={() => cameraInputRef.current?.click()}><Icon name="camera" size={18} /> Take photo</Button>
                    <Button variant="ghost" onClick={() => fileInputRef.current?.click()}>
                      <Icon name="image" size={18} /> Choose from gallery
                    </Button>
                  </div>
                </div>
              )}

              {step === 'pick' && mode === 'text' && (
                <div className="snap__text-mode">
                  <Field label="Describe your meal" hint="Be specific about portions if you can. Brand names and weights help.">
                    <textarea
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="e.g. chipotle bowl with double chicken, brown rice, black beans, salsa"
                      rows={4}
                      autoFocus
                    />
                  </Field>
                  <div className="snap__actions">
                    <Button onClick={handleAnalyzeText} disabled={!textInput.trim()}>
                      Analyze
                    </Button>
                  </div>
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
                    <Button onClick={handleAnalyzePhoto} disabled={step === 'analyzing'}>
                      {step === 'analyzing' ? 'Gemini is analyzing…' : 'Analyze'}
                    </Button>
                    <Button variant="ghost" onClick={() => { setStep('pick'); setProcessed(null) }}>
                      Pick different photo
                    </Button>
                  </div>
                </div>
              )}

              {step === 'analyzing' && mode === 'text' && (
                <div className="snap__analyzing">
                  <p className="muted">Gemini is parsing your meal…</p>
                </div>
              )}

              {step === 'review' && draft && (
                <div className="snap__review">
                  <div className="snap__review-top">
                    {processed && (
                      <div className="snap__image snap__image--small">
                        <img src={processed.thumbnailDataUrl} alt="Meal preview" />
                      </div>
                    )}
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
                    <Button variant="ghost" onClick={() => { setStep('pick'); setDraft(null) }}>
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
