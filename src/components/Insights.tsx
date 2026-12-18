import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import type { BodyWeightEntry, CalorieEntry, Phase, Profile, Supplement, Workout } from '../types'
import { buildUserContext, fetchInsights, type InsightsResponse, type UsageInfo } from '../lib/api'
import { Button, Card, Pill, itemVariants } from './ui'

interface Props {
  profile?: Profile
  phases: Phase[]
  supplements: Supplement[]
  workouts: Workout[]
  calories: CalorieEntry[]
  bodyWeights?: BodyWeightEntry[]
  getIdToken?: () => Promise<string | null>
}

interface CachedInsights {
  fetchedAt: string
  data: InsightsResponse
  usage: UsageInfo
}

const CACHE_KEY = 'maxfit:insightsCache'
const CACHE_TTL_MS = 1000 * 60 * 60 * 6 // 6 hours

function loadCache(): CachedInsights | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as CachedInsights
    const age = Date.now() - new Date(data.fetchedAt).getTime()
    if (age > CACHE_TTL_MS) return null
    return data
  } catch {
    return null
  }
}

function saveCache(c: CachedInsights) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c))
  } catch {
    // ignore
  }
}

export function Insights({ profile, phases, supplements, workouts, calories, bodyWeights, getIdToken }: Props) {
  const cached = loadCache()
  const [data, setData] = useState<CachedInsights | null>(cached)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasData = workouts.length > 0 || calories.length > 0 || phases.length > 0

  async function refresh() {
    setLoading(true)
    setError(null)
    try {
      const ctx = buildUserContext({ phases, supplements, workouts, calories, profile, bodyWeights })
      const result = await fetchInsights(ctx, getIdToken)
      const next: CachedInsights = {
        fetchedAt: new Date().toISOString(),
        data: result.insights,
        usage: result.usage,
      }
      setData(next)
      saveCache(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load insights.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Auto-fetch on first mount if there's no cache and we have meaningful data.
    if (!cached && hasData && workouts.length >= 1) {
      refresh()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!hasData) return null

  return (
    <motion.div className="insights" variants={itemVariants}>
      <Card>
        <div className="card__header">
          <div>
            <h3>AI insights</h3>
            <span className="muted">
              {data
                ? `analyzed ${new Date(data.fetchedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
                : loading
                  ? 'analyzing your training…'
                  : 'tap to analyze your last 7-14 days'}
            </span>
          </div>
          <Pill tone="cyan">live</Pill>
        </div>

        {error ? (
          <div className="planner__error">
            <Pill tone="rose">error</Pill>
            <span className="muted">{error}</span>
          </div>
        ) : data ? (
          <>
            <p className="insights__headline">{data.data.headline}</p>
            <div className="insights__sections">
              <div>
                <h4 className="insights__h4">What I see</h4>
                <ul className="insights__list">
                  {data.data.observations.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="insights__h4">Recommendations</h4>
                <ul className="insights__list">
                  {data.data.recommendations.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="insights__action">
              <span className="insights__action-label">Today</span>
              <span>{data.data.nextAction}</span>
            </div>
          </>
        ) : null}

        <div className="card__footer">
          <Button onClick={refresh} disabled={loading} variant="ghost">
            {loading ? 'Refreshing…' : data ? 'Refresh' : 'Generate insights'}
          </Button>
          {data && (
            <span className="muted insights__usage">
              {data.usage.totalTokens.toLocaleString()} tokens · ${data.usage.costUsd.toFixed(4)}
            </span>
          )}
        </div>
      </Card>
    </motion.div>
  )
}
