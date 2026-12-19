import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { firebaseEnabled, subscribeAuth } from '../lib/firebase'

export interface AuthState {
  user: User | null
  loading: boolean
  enabled: boolean
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(firebaseEnabled)

  useEffect(() => {
    if (!firebaseEnabled) return // loading already starts false
    const unsub = subscribeAuth((u) => {
      setUser(u)
      setLoading(false)
    })
    return unsub
  }, [])

  return { user, loading, enabled: firebaseEnabled }
}
