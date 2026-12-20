import { initializeApp } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onIdTokenChanged,
  type Auth,
  type User,
} from 'firebase/auth'
import { isNative } from './platform'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const firebaseEnabled = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
)

let auth: Auth | null = null

if (firebaseEnabled) {
  auth = getAuth(initializeApp(config))
}

export function getFirebaseAuth(): Auth | null {
  return auth
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  if (!auth) {
    cb(null)
    return () => {}
  }
  return onIdTokenChanged(auth, cb)
}

export async function signInWithGoogle(): Promise<void> {
  if (!auth) throw new Error('Firebase Auth is not configured.')
  if (isNative) {
    // Popups don't work in the app's WebView: sign in with the phone's Google account natively,
    // then hand the Google ID token to the Firebase JS SDK (skipNativeAuth in capacitor.config).
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    const res = await FirebaseAuthentication.signInWithGoogle()
    const idToken = res.credential?.idToken
    if (!idToken) throw new Error('Google sign-in was cancelled.')
    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken))
    return
  }
  const provider = new GoogleAuthProvider()
  await signInWithPopup(auth, provider)
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  if (!auth) throw new Error('Firebase Auth is not configured.')
  await signInWithEmailAndPassword(auth, email, password)
}

export async function signUpWithEmail(email: string, password: string): Promise<void> {
  if (!auth) throw new Error('Firebase Auth is not configured.')
  await createUserWithEmailAndPassword(auth, email, password)
}

export async function signOut(): Promise<void> {
  if (!auth) return
  if (isNative) {
    // Also forget the phone's Google account choice, so the next sign-in can pick another one.
    await import('@capacitor-firebase/authentication')
      .then(({ FirebaseAuthentication }) => FirebaseAuthentication.signOut())
      .catch(() => {})
  }
  await fbSignOut(auth)
}

export async function getIdToken(): Promise<string | null> {
  if (!auth?.currentUser) return null
  return auth.currentUser.getIdToken()
}
