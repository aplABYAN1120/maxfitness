import { useEffect, useState } from 'react'
import { subscribeAuth } from '../lib/firebase'
import { API_BASE } from '../lib/api'

export interface AdminCheckResult {
  loading: boolean
  isAdmin: boolean
  email: string | null
}

export function useIsAdmin(): AdminCheckResult {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [email, setEmail] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    // Subscribe to auth state — Firebase needs time to hydrate the session
    // from IndexedDB on page load, so we can't run the check at mount.
    const unsubscribe = subscribeAuth(async (user) => {
      if (!user) {
        if (!cancelled) {
          setIsAdmin(false)
          setEmail(null)
          setLoading(false)
        }
        return
      }

      try {
        const token = await user.getIdToken()
        const r = await fetch(`${API_BASE}/api/admin/whoami`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        })
        if (!r.ok) {
          if (!cancelled) {
            setIsAdmin(false)
            setEmail(user.email ?? null)
            setLoading(false)
          }
          return
        }
        const data = (await r.json()) as { isAdmin: boolean; email: string | null }
        if (!cancelled) {
          setIsAdmin(!!data.isAdmin)
          setEmail(data.email ?? user.email ?? null)
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setIsAdmin(false)
          setEmail(user.email ?? null)
          setLoading(false)
        }
      }
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  return { loading, isAdmin, email }
}
