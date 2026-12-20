import { useState } from 'react'
import { motion } from 'framer-motion'
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/firebase'
import { platform } from '../lib/platform'
import { Button, Field } from './ui'

interface Props {
  mode?: 'signin' | 'signup'
  onBack?: () => void
}

export function Login({ mode: initialMode = 'signin', onBack }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [consent, setConsent] = useState(false)

  const isSignup = mode === 'signup'
  const needsConsent = isSignup && !consent

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault()
    if (needsConsent) {
      setError('You need to accept the Terms and Privacy Policy.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (mode === 'signin') await signInWithEmail(email, password)
      else await signUpWithEmail(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogle() {
    if (needsConsent) {
      setError('You need to accept the Terms and Privacy Policy to create an account.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <motion.div
        className="login__panel"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {onBack && (
          <button type="button" className="link-btn login__back" onClick={onBack}>
            ← Back
          </button>
        )}
        <div className="login__brand">
          <span className="nav__brand-mark">MAX</span>
          <span className="nav__brand-rest">fitness</span>
        </div>
        <h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">
          {isSignup
            ? 'Free to start. Your workouts sync to your account.'
            : 'Sign in to continue.'}
        </p>

        {/* Android: native Google sign-in. iOS has no Google setup yet (needs GoogleService-Info.plist). */}
        {platform !== 'ios' && (<>
        <Button onClick={handleGoogle} disabled={busy} className="login__google">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Continue with Google
        </Button>

        <div className="login__divider"><span>or</span></div>
        </>)}

        <form onSubmit={handleEmail} className="login__form">
          <Field label="Email">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </Field>
          <Field label="Password" hint={isSignup ? 'At least 8 characters.' : undefined}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
              minLength={isSignup ? 8 : 6}
            />
          </Field>
          {isSignup && (
            <label className="login__consent">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                I'm 16 or older and accept the{' '}
                <a href="/legal/terms.md" target="_blank" rel="noreferrer">Terms of Service</a>
                {' '}and{' '}
                <a href="/legal/privacy.md" target="_blank" rel="noreferrer">Privacy Policy</a>.
              </span>
            </label>
          )}
          {error && <div className="login__error">{error}</div>}
          <Button type="submit" disabled={busy || needsConsent}>
            {busy ? 'Working…' : isSignup ? 'Create account' : 'Sign in'}
          </Button>
        </form>

        <div className="login__switch">
          {isSignup ? (
            <>
              Already have an account?{' '}
              <button type="button" className="link-btn" onClick={() => setMode('signin')}>
                Sign in
              </button>
            </>
          ) : (
            <>
              New here?{' '}
              <button type="button" className="link-btn" onClick={() => setMode('signup')}>
                Create an account
              </button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  )
}
