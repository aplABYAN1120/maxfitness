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
    if (!firebaseEnabled) {
      setLoading(false)
      return
    }
    const unsub = subscribeAuth((u) => {
      setUser(u)
      setLoading(false)
    })
    return unsub
  }, [])

  return { user, loading, enabled: firebaseEnabled }
}
