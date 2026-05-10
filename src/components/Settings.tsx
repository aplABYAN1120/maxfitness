import { useState } from 'react'
import { motion } from 'framer-motion'
import { Button, Card, Pill, SectionHeader, itemVariants } from './ui'
import { firebaseEnabled, signOut } from '../lib/firebase'
import type { User } from 'firebase/auth'

export interface UsageStats {
  totalRequests: number
  totalInputTokens: number
  totalOutputTokens: number
  totalCostUsd: number
  byKind: { workout: number; coach: number; insights: number; meal: number }
  lastRequestAt?: string
}

interface Props {
  user: User | null
  authEnabled: boolean
  backendOk: boolean
  geminiOk: boolean
  usage: UsageStats
  onResetUsage: () => void
  onClearAll: () => void
}

export function Settings({
  user,
  authEnabled,
  backendOk,
  geminiOk,
  usage,
  onResetUsage,
  onClearAll,
}: Props) {
  const [confirm, setConfirm] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  return (
    <>
      <SectionHeader
        title="Settings"
        subtitle="Account, AI usage, and data."
      />

      <motion.div className="grid grid--two" variants={itemVariants}>
        <Card>
          <div className="card__header">
            <h3>Account</h3>
            {authEnabled ? (
              user ? <Pill tone="lime">signed in</Pill> : <Pill tone="amber">not signed in</Pill>
            ) : (
              <Pill>demo mode</Pill>
            )}
          </div>
          {authEnabled ? (
            user ? (
              <>
                <div className="account">
                  {user.photoURL && (
                    <img src={user.photoURL} alt="" className="account__avatar" referrerPolicy="no-referrer" />
                  )}
                  <div className="account__info">
                    <strong>{user.displayName || user.email || 'You'}</strong>
                    {user.email && user.displayName && <span className="muted">{user.email}</span>}
                    <span className="muted">UID: {user.uid.slice(0, 12)}…</span>
                  </div>
                </div>
                <div className="card__footer">
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      setSigningOut(true)
                      try { await signOut() } finally { setSigningOut(false) }
                    }}
                    disabled={signingOut}
                  >
                    {signingOut ? 'Signing out…' : 'Sign out'}
                  </Button>
                </div>
              </>
            ) : (
              <p className="card__lede">You're not signed in.</p>
            )
          ) : (
            <>
              <p className="card__lede">
                Firebase Auth is not configured. Running locally with no accounts — all data lives only on this device.
              </p>
              <p className="muted">To enable accounts, set <code>VITE_FIREBASE_*</code> in <code>.env</code> and rebuild.</p>
            </>
          )}
        </Card>

        <Card>
          <div className="card__header">
            <h3>System status</h3>
          </div>
          <ul className="status-list">
            <li>
              <span>Backend</span>
              <Pill tone={backendOk ? 'lime' : 'rose'}>{backendOk ? 'reachable' : 'offline'}</Pill>
            </li>
            <li>
              <span>Gemini AI</span>
              <Pill tone={geminiOk ? 'lime' : 'amber'}>{geminiOk ? 'configured' : 'no key'}</Pill>
            </li>
            <li>
              <span>Firebase Auth</span>
              <Pill tone={firebaseEnabled ? 'lime' : 'neutral'}>{firebaseEnabled ? 'enabled' : 'demo mode'}</Pill>
            </li>
          </ul>
          <p className="muted">
            All AI runs server-side. Your account never sees the API key.
          </p>
        </Card>
      </motion.div>

      <SectionHeader title="AI usage" subtitle="Tokens and estimated cost since last reset." />
      <motion.div variants={itemVariants}>
        <Card>
          <div className="usage-grid">
            <div className="usage-cell">
              <span className="muted">Requests</span>
              <strong>{usage.totalRequests.toLocaleString()}</strong>
            </div>
            <div className="usage-cell">
              <span className="muted">Input tokens</span>
              <strong>{usage.totalInputTokens.toLocaleString()}</strong>
            </div>
            <div className="usage-cell">
              <span className="muted">Output tokens</span>
              <strong>{usage.totalOutputTokens.toLocaleString()}</strong>
            </div>
            <div className="usage-cell">
              <span className="muted">Estimated cost</span>
              <strong>${usage.totalCostUsd.toFixed(4)}</strong>
            </div>
          </div>
          <div className="usage-breakdown">
            <span className="muted">By kind:</span>
            <Pill tone="accent">workouts {usage.byKind.workout}</Pill>
            <Pill tone="cyan">coach {usage.byKind.coach}</Pill>
            <Pill tone="amber">insights {usage.byKind.insights}</Pill>
            <Pill tone="lime">meals {usage.byKind.meal}</Pill>
          </div>
          {usage.lastRequestAt && (
            <p className="muted">Last request {new Date(usage.lastRequestAt).toLocaleString()}.</p>
          )}
          <div className="card__footer">
            <Button variant="ghost" onClick={onResetUsage} disabled={usage.totalRequests === 0}>
              Reset counters
            </Button>
          </div>
        </Card>
      </motion.div>

      <SectionHeader title="Danger zone" subtitle="Irreversible actions." />
      <motion.div variants={itemVariants}>
        <Card>
          <div className="card__header">
            <h3>Clear all local data</h3>
            <Pill tone="rose">destructive</Pill>
          </div>
          <p className="card__lede">
            Wipes every workout, phase, supplement, calorie entry, request log, and Coach chat from this device. There is no undo.
          </p>
          <div className="card__footer">
            {!confirm ? (
              <Button variant="danger" onClick={() => setConfirm(true)}>Clear data…</Button>
            ) : (
              <>
                <Button variant="danger" onClick={() => { onClearAll(); setConfirm(false) }}>
                  Yes, wipe everything
                </Button>
                <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
              </>
            )}
          </div>
        </Card>
      </motion.div>
    </>
  )
}
