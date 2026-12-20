// Ads in the Android/iOS app only (Google AdMob). Free users see a banner above the tab bar and,
// at most every few minutes, a full-screen ad after finishing a workout. Pro removes all ads.
// The website never shows ads.
//
// Ad unit ids come from .env.app (VITE_ADMOB_*). Until real ids are set, Google's public test
// ids are used, which show "Test Ad" and earn nothing. The AdMob *app* id lives in
// android/gradle.properties (admobAppId).
import { isNative } from './platform'

const TEST_BANNER = 'ca-app-pub-3940256099942544/9214589741'
const TEST_INTERSTITIAL = 'ca-app-pub-3940256099942544/1033173712'
const BANNER_ID = import.meta.env.VITE_ADMOB_BANNER || TEST_BANNER
const INTERSTITIAL_ID = import.meta.env.VITE_ADMOB_INTERSTITIAL || TEST_INTERSTITIAL
const TESTING = BANNER_ID === TEST_BANNER

const INTERSTITIAL_GAP_MS = 4 * 60 * 1000

type AdMobMod = typeof import('@capacitor-community/admob')
let mod: AdMobMod | null = null
let ready: Promise<boolean> | null = null
let bannerShown = false
let bannerCreated = false
let lastHeight = 0
let interstitialLoaded = false
let lastInterstitial = 0

function setAdHeight(px: number) {
  document.documentElement.style.setProperty('--ad-h', `${Math.max(0, Math.round(px))}px`)
}

/** Loads the SDK and asks for ad consent where the law requires it (EU/UK). Safe to call often. */
function init(): Promise<boolean> {
  if (!isNative) return Promise.resolve(false)
  if (!ready) {
    ready = (async () => {
      try {
        mod = await import('@capacitor-community/admob')
        const { AdMob, AdmobConsentStatus, BannerAdPluginEvents, InterstitialAdPluginEvents } = mod
        await AdMob.initialize({ initializeForTesting: TESTING })
        try {
          const info = await AdMob.requestConsentInfo()
          if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) {
            await AdMob.showConsentForm()
          }
        } catch {
          /* consent service unreachable: the SDK falls back to non-personalized behavior */
        }
        await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (s) => {
          lastHeight = s.height
          setAdHeight(bannerShown ? s.height : 0)
        })
        await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => setAdHeight(0))
        await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
          interstitialLoaded = false
          void loadInterstitial()
        })
        void loadInterstitial()
        return true
      } catch {
        return false
      }
    })()
  }
  return ready
}

async function loadInterstitial() {
  if (!mod || interstitialLoaded) return
  try {
    await mod.AdMob.prepareInterstitial({ adId: INTERSTITIAL_ID, isTesting: TESTING })
    interstitialLoaded = true
  } catch {
    interstitialLoaded = false
  }
}

/** Show or hide the banner. `bottomOffset` is the tab bar height in CSS px (= dp in the WebView). */
export async function setBanner(visible: boolean, bottomOffset = 0) {
  if (!(await init()) || !mod) return
  const { AdMob, BannerAdPosition, BannerAdSize } = mod
  try {
    if (visible) {
      if (bannerShown) return
      bannerShown = true
      if (bannerCreated) {
        await AdMob.resumeBanner()
        setAdHeight(lastHeight)
        return
      }
      bannerCreated = true
      await AdMob.showBanner({
        adId: BANNER_ID,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: Math.round(bottomOffset),
        isTesting: TESTING,
      })
    } else if (bannerShown) {
      bannerShown = false
      setAdHeight(0)
      await AdMob.hideBanner()
    }
  } catch {
    setAdHeight(0)
  }
}

/** Full-screen ad at a natural break (after finishing a workout), at most every few minutes. */
export async function maybeShowInterstitial() {
  if (!(await init()) || !mod || !interstitialLoaded) return
  if (Date.now() - lastInterstitial < INTERSTITIAL_GAP_MS) return
  lastInterstitial = Date.now()
  try {
    await mod.AdMob.showInterstitial()
  } catch {
    interstitialLoaded = false
    void loadInterstitial()
  }
}
