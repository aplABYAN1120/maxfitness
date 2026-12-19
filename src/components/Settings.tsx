import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Button, Card, Pill, SectionHeader, itemVariants } from './ui'
import { firebaseEnabled, getIdToken, signOut } from '../lib/firebase'
import { deleteAccount } from '../lib/api'
import { canBuyHere, fmtPrice, proOnSale, openBillingPortal, openUpgrade, refreshAccount, useAccount } from '../lib/pro'
import { isNative } from '../lib/platform'
import { applyReminder, loadReminder, type ReminderSetting } from '../lib/reminders'
import { getSyncStatus, onSyncStatus, stopSync, type SyncStatus } from '../lib/cloudSync'

const SYNC_LABEL: Record<SyncStatus, string> = {
  off: 'not syncing',
  syncing: 'syncing…',
  synced: 'backed up',
  offline: 'offline — will sync',
  error: 'sync error — will retry',
}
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
  onExport: () => void
  onImport: (file: File) => Promise<void>
  /** Owner-only panels (system status, token costs). */
  isAdmin?: boolean
}

export function Settings({
  user,
  authEnabled,
  backendOk,
  geminiOk,
  usage,
  onResetUsage,
  onClearAll,
  onExport,
  onImport,
  isAdmin = false,
}: Props) {
  const [confirm, setConfirm] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const account = useAccount()
  const [billingBusy, setBillingBusy] = useState(false)
  const [billingError, setBillingError] = useState<string | null>(null)
  const [sync, setSync] = useState<SyncStatus>(getSyncStatus())
  const [delStep, setDelStep] = useState<0 | 1>(0)
  const [delText, setDelText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [delError, setDelError] = useState<string | null>(null)
  const [reminder, setReminder] = useState<ReminderSetting>(loadReminder)
  const [reminderMsg, setReminderMsg] = useState<string | null>(null)

  async function saveReminder(next: ReminderSetting) {
    setReminder(next)
    const ok = await applyReminder(next).catch(() => false)
    setReminderMsg(ok ? (next.enabled ? 'Reminder set.' : 'Reminder off.') : 'Notifications are blocked. Allow them in Android settings.')
  }

  useEffect(() => onSyncStatus(setSync), [])
  useEffect(() => {
    if (!user) return
    void refreshAccount(getIdToken)
  }, [user])

  async function handleDeleteAccount() {
    setDeleting(true)
    setDelError(null)
    try {
      await deleteAccount(getIdToken)
      stopSync()
      onClearAll()
      try {
        for (const k of Object.keys(localStorage)) if (k.startsWith('maxfit:')) localStorage.removeItem(k)
      } catch { /* ignore */ }
      await signOut().catch(() => {})
      window.location.reload()
    } catch (e) {
      setDelError(e instanceof Error ? e.message : 'Could not delete the account.')
      setDeleting(false)
    }
  }

  return (
    <>
      <SectionHeader
        title="Settings"
        subtitle="Account, reminders, and your data."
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

        {isNative && (
          <Card>
            <div className="card__header">
              <h3>Workout reminder</h3>
              {reminder.enabled ? <Pill tone="lime">on</Pill> : <Pill>off</Pill>}
            </div>
            <p className="card__lede">A daily nudge to train.</p>
            <div className="card__footer">
              <input
                type="time"
                aria-label="Reminder time"
                value={`${String(reminder.hour).padStart(2, '0')}:${String(reminder.minute).padStart(2, '0')}`}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(':').map(Number)
                  if (!Number.isNaN(h)) void saveReminder({ ...reminder, hour: h, minute: m || 0 })
                }}
              />
              <Button variant={reminder.enabled ? 'ghost' : undefined} onClick={() => void saveReminder({ ...reminder, enabled: !reminder.enabled })}>
                {reminder.enabled ? 'Turn off' : 'Turn on'}
              </Button>
            </div>
            {reminderMsg && <p className="muted">{reminderMsg}</p>}
          </Card>
        )}

        {user && (
          <Card>
            <div className="card__header">
              <h3>Plan</h3>
              {account ? (
                <Pill tone={account.plan === 'pro' ? 'lime' : undefined}>{account.plan === 'pro' ? 'Pro' : 'Free'}</Pill>
              ) : null}
            </div>
            {account ? (
              account.plan === 'pro' ? (
                <>
                  <p className="card__lede">
                    {account.limit} AI requests a day, strength charts, and real maintenance calories.
                  </p>
                  {account.billing?.status === 'past_due' ? (
                    <p className="muted">Your last payment didn't go through. Update your card to keep Pro.</p>
                  ) : null}
                  {account.billing?.hasCustomer && canBuyHere ? (
                    <div className="card__footer">
                      <Button
                        variant="ghost"
                        disabled={billingBusy}
                        onClick={async () => {
                          setBillingBusy(true)
                          setBillingError(null)
                          try {
                            await openBillingPortal(getIdToken)
                          } catch (e) {
                            setBillingError(e instanceof Error ? e.message : 'Could not open billing.')
                            setBillingBusy(false)
                          }
                        }}
                      >
                        {billingBusy ? 'Opening…' : 'Manage subscription'}
                      </Button>
                    </div>
                  ) : null}
                  {billingError ? <p className="muted" role="alert">{billingError}</p> : null}
                </>
              ) : (
                <>
                  <p className="card__lede">
                    <strong>{account.remaining}</strong> of {account.limit} free AI requests left today. Resets daily.
                  </p>
                  {proOnSale(account) && account.billing ? (
                    <>
                      <p className="muted">
                        Pro: 300 AI requests a day, strength charts, and real maintenance calories from{' '}
                        {fmtPrice(Math.round(account.billing.yearlyCents / 12))}/mo.
                      </p>
                      <div className="card__footer">
                        <Button onClick={() => openUpgrade('')}>Upgrade to Pro</Button>
                      </div>
                    </>
                  ) : (
                    <p className="muted">Pro (coming soon) adds more AI requests each day.</p>
                  )}
                </>
              )
            ) : (
              <p className="muted">Loading plan…</p>
            )}
            <p className="muted">Cloud backup: {SYNC_LABEL[sync]}</p>
          </Card>
        )}

        {isAdmin && (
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
        )}
      </motion.div>

      {isAdmin && (<>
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
      </>)}

      <SectionHeader title="Data" subtitle="Export everything, or restore from a backup." />
      <motion.div variants={itemVariants}>
        <Card>
          <div className="card__header">
            <h3>Export & import</h3>
          </div>
          <p className="card__lede">
            Save a copy of all your workouts, meals, body weight, and coach chats. You can restore it on any device.</p>
          <div className="card__footer">
            <Button onClick={onExport}>Download backup</Button>
            <label className="btn btn--ghost" style={{ cursor: importing ? 'not-allowed' : 'pointer', opacity: importing ? 0.5 : 1 }}>
              {importing ? 'Importing…' : 'Restore from backup'}
              <input
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                disabled={importing}
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  setImporting(true)
                  setImportError(null)
                  try {
                    await onImport(f)
                  } catch (err) {
                    setImportError(err instanceof Error ? err.message : 'Import failed.')
                  } finally {
                    setImporting(false)
                  }
                }}
              />
            </label>
          </div>
          {importError && (
            <span className="muted" style={{ color: 'var(--rose)' }}>{importError}</span>
          )}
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
            Wipes every workout, phase, supplement, calorie entry, request log, and Coach chat — on this device and in your cloud backup. There is no undo.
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

      {user && (
        <motion.div variants={itemVariants}>
          <Card>
            <div className="card__header">
              <h3>Delete account</h3>
              <Pill tone="rose">permanent</Pill>
            </div>
            <p className="card__lede">
              Permanently deletes your MAXfitness account and all data stored in the cloud. This can't be undone.
              Download a backup first if you want to keep anything.
            </p>
            <div className="card__footer">
              {delStep === 0 ? (
                <Button variant="danger" onClick={() => setDelStep(1)}>Delete account…</Button>
              ) : (
                <>
                  <input
                    className="input"
                    placeholder='Type DELETE to confirm'
                    value={delText}
                    onChange={(e) => setDelText(e.target.value)}
                    aria-label="Type DELETE to confirm"
                  />
                  <Button variant="danger" disabled={delText !== 'DELETE' || deleting} onClick={handleDeleteAccount}>
                    {deleting ? 'Deleting…' : 'Delete forever'}
                  </Button>
                  <Button variant="ghost" onClick={() => { setDelStep(0); setDelText('') }}>Cancel</Button>
                </>
              )}
            </div>
            {delError && <p className="muted" role="alert">{delError}</p>}
          </Card>
        </motion.div>
      )}
    </>
  )
}
