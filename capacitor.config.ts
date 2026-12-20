import type { CapacitorConfig } from '@capacitor/cli'

// Native app wrapper. The web build (dist/) is bundled into the app; API calls go to
// VITE_API_BASE (https://mxftness.org) because the app's own origin is https://localhost.
const config: CapacitorConfig = {
  appId: 'org.mxftness.app',
  appName: 'MAXfitness',
  webDir: 'dist',
  android: {
    // Keep http(s) mixed content off; everything is https.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: '#e9ece7',
      showSpinner: false,
    },
    FirebaseAuthentication: {
      // Native Google account picker only; the Firebase JS SDK keeps the session.
      skipNativeAuth: true,
      providers: ['google.com'],
    },
    LocalNotifications: {
      iconColor: '#1f5c40',
    },
  },
}

export default config
