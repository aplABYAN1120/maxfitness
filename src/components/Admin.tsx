import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  fetchAdminActivity,
  fetchAdminErrors,
  fetchAdminMetrics,
  fetchAdminUsers,
  type AdminActivityEntry,
  type AdminErrorEntry,
  type AdminMetrics,
  type AdminUserView,
} from '../lib/api'
import { Button, Card, Pill, SectionHeader, StatCard, itemVariants } from './ui'

interface Props {
  getIdToken?: () => Promise<string | null>
  adminEmail: string | null
}

function fmtUptime(sec: number): string {
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function Admin({ getIdToken, adminEmail }: Props) {
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null)
  const [activity, setActivity] = useState<AdminActivityEntry[]>([])
  const [errors, setErrors] = useState<AdminErrorEntry[]>([])
  const [users, setUsers] = useState<AdminUserView[]>([])
  const [usersTotal, setUsersTotal] = useState(0)
  const [loadingErr, setLoadingErr] = useState<string | null>(null)
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')

  async function refresh() {
    setRefreshing(true)
    setLoadingErr(null)
    try {
      const [m, a, e, u] = await Promise.all([
        fetchAdminMetrics(getIdToken),
        fetchAdminActivity(getIdToken),
        fetchAdminErrors(getIdToken),
        fetchAdminUsers(getIdToken),
      ])
      setMetrics(m)
      setActivity(a.activity)
      setErrors(e.errors)
      setUsers(u.users)
      setUsersTotal(u.totalSeen)
      setRefreshedAt(new Date().toISOString())
    } catch (err) {
      setLoadingErr(err instanceof Error ? err.message : 'Refresh failed.')
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 30_000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filteredUsers = search.trim()
    ? users.filter(
        (u) =>
          (u.email ?? '').toLowerCase().includes(search.toLowerCase()) ||
          (u.displayName ?? '').toLowerCase().includes(search.toLowerCase()) ||
          u.uid.toLowerCase().includes(search.toLowerCase()),
      )
    : users

  return (
    <>
      <SectionHeader
        title="Admin"
        subtitle={`Signed in as ${adminEmail ?? '—'}. Auto-refresh every 30s.`}
        actions={
          <Button variant="ghost" onClick={refresh} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        }
      />

      {loadingErr && (
        <motion.div className="planner__error" variants={itemVariants}>
          <Pill tone="rose">error</Pill>
          <span className="muted">{loadingErr}</span>
        </motion.div>
      )}

      {/* Top-level KPI strip */}
      <motion.div className="grid grid--stats" variants={itemVariants}>
        <StatCard
          label="Users"
          value={usersTotal.toLocaleString()}
          hint={`${metrics?.totals.uniqueUidsSeen ?? 0} active since restart`}
          accent="accent"
        />
        <StatCard
          label="Requests"
          value={metrics ? metrics.totals.requests.toLocaleString() : '—'}
          hint={metrics ? `${metrics.totals.successes.toLocaleString()} ok · ${metrics.totals.errors.toLocaleString()} err` : '—'}
          accent="lime"
        />
        <StatCard
          label="Total tokens"
          value={metrics ? (metrics.totals.inputTokens + metrics.totals.outputTokens).toLocaleString() : '—'}
          hint={metrics ? `in ${metrics.totals.inputTokens.toLocaleString()} · out ${metrics.totals.outputTokens.toLocaleString()}` : '—'}
          accent="cyan"
        />
        <StatCard
          label="Total spend"
          value={metrics ? `$${metrics.totals.costUsd.toFixed(4)}` : '—'}
          hint={metrics ? `uptime ${fmtUptime(metrics.uptimeSec)}` : '—'}
          accent="amber"
        />
      </motion.div>

      <SectionHeader title="Per-endpoint" subtitle="Counters reset when the backend restarts (Cloud Run scale-to-zero)." />

      <motion.div variants={itemVariants}>
        <Card>
          <div className="admin-table">
            <div className="admin-table__head">
              <span>Endpoint</span>
              <span>Requests</span>
              <span>Errors</span>
              <span>Tokens</span>
              <span>Cost</span>
              <span>avg / p95</span>
            </div>
            {metrics ? (
              Object.entries(metrics.perEndpoint).map(([ep, s]) => (
                <div key={ep} className="admin-table__row">
                  <span className="mono">{ep}</span>
                  <span>{s.requests}</span>
                  <span className={s.errors > 0 ? 'admin-err' : ''}>
                    {s.errors}
                    {s.requests > 0 && s.errors > 0 && ` (${Math.round(s.errorRate * 100)}%)`}
                  </span>
                  <span>{(s.inputTokens + s.outputTokens).toLocaleString()}</span>
                  <span>${s.costUsd.toFixed(4)}</span>
                  <span className="muted">{s.avgLatencyMs}ms / {s.p95LatencyMs}ms</span>
                </div>
              ))
            ) : (
              <div className="admin-table__row"><span className="muted">Loading…</span></div>
            )}
          </div>
        </Card>
      </motion.div>

      <SectionHeader
        title={`Users (${usersTotal})`}
        subtitle="Live list from Firebase Auth. Newest first."
        actions={
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search email / name / UID"
            className="admin-search"
            style={{ width: 240 }}
          />
        }
      />

      <motion.div variants={itemVariants}>
        <Card>
          <div className="admin-users">
            <div className="admin-users__head">
              <span>User</span>
              <span>Provider</span>
              <span>Created</span>
              <span>Last sign-in</span>
              <span>UID</span>
            </div>
            {filteredUsers.length === 0 ? (
              <div className="admin-users__row"><span className="muted">No users yet</span></div>
            ) : (
              filteredUsers.slice(0, 200).map((u) => (
                <div key={u.uid} className="admin-users__row">
                  <span className="admin-users__user">
                    {u.photoURL && (
                      <img src={u.photoURL} alt="" referrerPolicy="no-referrer" />
                    )}
                    <div>
                      <strong>{u.displayName || u.email || '(no name)'}</strong>
                      {u.email && u.displayName && <span className="muted">{u.email}</span>}
                      {!u.emailVerified && u.email && (
                        <Pill tone="amber">unverified</Pill>
                      )}
                      {u.disabled && <Pill tone="rose">disabled</Pill>}
                    </div>
                  </span>
                  <span className="muted">{u.providerIds.join(', ')}</span>
                  <span className="muted">{fmtDate(u.createdAt)}</span>
                  <span className="muted">{u.lastSignIn ? fmtDate(u.lastSignIn) : '—'}</span>
                  <span className="muted mono">{u.uid.slice(0, 16)}…</span>
                </div>
              ))
            )}
          </div>
        </Card>
      </motion.div>

      <SectionHeader title="Recent activity" subtitle="Last 100 requests since the server started." />

      <motion.div variants={itemVariants}>
        <Card>
          <div className="admin-activity">
            <div className="admin-activity__head">
              <span>Time</span>
              <span>Endpoint</span>
              <span>UID</span>
              <span>Status</span>
              <span>Latency</span>
              <span>Tokens / cost</span>
            </div>
            {activity.length === 0 ? (
              <div className="admin-activity__row"><span className="muted">No activity yet</span></div>
            ) : (
              activity.map((a, i) => (
                <div key={`${a.ts}-${i}`} className="admin-activity__row">
                  <span className="muted">{fmtTime(a.ts)}</span>
                  <span className="mono">{a.endpoint}</span>
                  <span className="muted mono">{a.uid.slice(0, 10)}…</span>
                  <span className={a.status >= 400 ? 'admin-err' : ''}>{a.status}</span>
                  <span className="muted">{a.latencyMs}ms</span>
                  <span className="muted">
                    {a.tokens ? `${a.tokens}` : '—'}
                    {a.costUsd ? ` · $${a.costUsd.toFixed(5)}` : ''}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </motion.div>

      <SectionHeader title="Recent errors" subtitle="Last 50 since restart." />

      <motion.div variants={itemVariants}>
        <Card>
          {errors.length === 0 ? (
            <p className="muted">No errors recorded. 👌</p>
          ) : (
            <ul className="admin-errors">
              {errors.map((e, i) => (
                <li key={`${e.ts}-${i}`} className="admin-errors__row">
                  <div className="admin-errors__top">
                    <span className="muted">{fmtTime(e.ts)}</span>
                    <span className="mono">{e.endpoint}</span>
                    <span className="muted mono">{e.uid.slice(0, 10)}…</span>
                  </div>
                  <div className="admin-errors__msg">{e.message}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </motion.div>

      <span className="muted" style={{ fontSize: 12 }}>
        {refreshedAt ? `Refreshed ${fmtTime(refreshedAt)}` : 'Loading…'}
      </span>
    </>
  )
}
