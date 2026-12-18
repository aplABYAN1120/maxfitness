import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { BodyWeightEntry, CalorieEntry, Phase, Profile, Supplement, Workout } from '../types'
import { buildUserContext, streamCoach, type UsageInfo } from '../lib/api'
import { uid } from '../storage'
import { Button, Card, EmptyState, Pill, SectionHeader, itemVariants } from './ui'
import type { Tab } from './Nav'

export interface CoachMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

interface Props {
  aiAvailable: boolean
  messages: CoachMessage[]
  setMessages: (next: CoachMessage[]) => void
  profile?: Profile
  phases: Phase[]
  supplements: Supplement[]
  workouts: Workout[]
  calories: CalorieEntry[]
  bodyWeights?: BodyWeightEntry[]
  onJump: (t: Tab) => void
  recordUsage: (kind: 'workout' | 'coach' | 'insights' | 'meal', usage: UsageInfo) => void
  getIdToken?: () => Promise<string | null>
}

const SUGGESTIONS = [
  'Look at my last 5 workouts — am I balanced?',
  'Should I deload next week?',
  'What protein target makes sense for my current phase?',
  'Roast my training. Where am I slacking?',
]

export function Coach({
  aiAvailable,
  messages,
  setMessages,
  profile,
  phases,
  supplements,
  workouts,
  calories,
  bodyWeights,
  onJump,
  recordUsage,
  getIdToken,
}: Props) {
  const [draft, setDraft] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, streaming])

  if (!aiAvailable) {
    return (
      <>
        <SectionHeader title="AI Coach" subtitle="Talk to Gemini about your training and nutrition." />
        <EmptyState
          title="AI is offline"
          description="The backend isn't reachable or isn't configured. The Coach uses the server-side Gemini integration — no key from you needed. Check that the backend is running."
          action={<Button onClick={() => onJump('settings')}>Open settings</Button>}
        />
      </>
    )
  }

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || streaming) return

    const userMsg: CoachMessage = { id: uid(), role: 'user', content: trimmed }
    const assistantMsg: CoachMessage = { id: uid(), role: 'assistant', content: '' }
    const nextHistory = [...messages, userMsg]
    setMessages([...nextHistory, assistantMsg])
    setDraft('')
    setStreaming(true)
    setError(null)

    const ctx = buildUserContext({ phases, supplements, workouts, calories, profile, bodyWeights })

    try {
      let acc = ''
      for await (const chunk of streamCoach(nextHistory, ctx, getIdToken)) {
        if (chunk.delta) {
          acc += chunk.delta
          setMessages([
            ...nextHistory,
            { ...assistantMsg, content: acc },
          ])
        }
        if (chunk.usage) {
          recordUsage('coach', chunk.usage)
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(msg)
      setMessages([
        ...nextHistory,
        { ...assistantMsg, content: `Error: ${msg}` },
      ])
    } finally {
      setStreaming(false)
    }
  }

  return (
    <>
      <SectionHeader
        title="AI Coach"
        subtitle="Gemini has access to your phase, supplements, recent workouts, and calorie log."
        actions={
          messages.length > 0 ? (
            <Button variant="ghost" onClick={() => setMessages([])}>Clear chat</Button>
          ) : undefined
        }
      />

      <motion.div className="coach" variants={itemVariants}>
        <Card className="coach__shell">
          <div className="coach__scroll" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="coach__empty">
                <h3>Ask me anything about your training.</h3>
                <p className="muted">I can see your phase, supplements, and recent workouts.</p>
                <div className="coach__suggestions">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="chip chip--mini"
                      onClick={() => send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <motion.div
                  key={m.id}
                  className={`coach__msg coach__msg--${m.role}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="coach__msg-role">
                    {m.role === 'user' ? 'You' : 'Coach'}
                    {streaming && i === messages.length - 1 && m.role === 'assistant' && !m.content && (
                      <span className="coach__typing">
                        <span /><span /><span />
                      </span>
                    )}
                  </div>
                  <div className="coach__msg-body">
                    {m.content || (streaming && i === messages.length - 1 ? '' : '…')}
                  </div>
                </motion.div>
              ))
            )}
          </div>

          <form
            className="coach__form"
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={streaming ? 'Coach is thinking…' : 'Ask about training, nutrition, or recovery…'}
              disabled={streaming}
            />
            <Button type="submit" disabled={!draft.trim() || streaming}>
              {streaming ? 'Sending' : 'Send'}
            </Button>
          </form>
        </Card>

        {error && (
          <div className="coach__error">
            <Pill tone="rose">error</Pill>
            <span className="muted">{error}</span>
          </div>
        )}
      </motion.div>
    </>
  )
}
