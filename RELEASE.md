# MAXfitness: releasing the apps

What is built and what still needs you. Claude can't do the account steps, because
they need your identity, payment and agreement to each store's terms.

## Android (Google Play)

**Ready:**
- Signed release bundle: `MAXfitness-release.aab` (rebuild with the commands below).
- App id `org.mxftness.app`, version 1.0 (versionCode 1), target SDK 37.
- Upload key: `C:\Users\abyan\.android-keys\maxfitness-upload.jks`. Its password is in
  `maxfitness-keystore.properties` in the same folder. **Back up that whole folder**
  (for example to a USB drive or an encrypted cloud folder). Never commit it.
  Key SHA-256 fingerprint: `E7:A7:B9:24:50:A7:2C:05:72:67:DE:70:1A:9B:43:0E:00:9F:27:E0:85:12:F9:0A:94:CB:8B:B1:9A:B2:BE:97`

**Your steps:**
1. Create a Google Play Console developer account (one-time fee; Google asks for ID verification).
2. Create the app "MAXfitness" and turn on **Play App Signing** (the default). Google then
   holds the final signing key, and the key above is only the *upload* key, so a lost
   upload key can be reset.
3. Upload `MAXfitness-release.aab` to **Internal testing** first, and add yourself as a tester.
4. Store listing: icon `store-assets/play-icon-512.png`, screenshots in `store-assets/screens/`.
5. Privacy policy URL: `https://mxftness.org/legal/privacy.md`.
6. Data safety form: the app collects an account email, fitness and nutrition logs, and
   body weight (synced to the server), and meal photos sent to the AI for analysis.
   Data is encrypted in transit, and users can delete their account in Settings.
   **Ads:** answer "Yes, my app contains ads". Also declare *Device or other IDs*
   (advertising ID) collected by the AdMob SDK, shared with Google for advertising, and the
   Advertising ID declaration (App content > Advertising ID: "Yes, for advertising").
   Target audience: 16 and over (matches the privacy policy).
7. New personal developer accounts must run a closed test with testers before going to
   production. Check Play Console for the current requirement.

**Rebuild a release** (bump `versionCode` in `android/app/build.gradle` for every upload):

```powershell
$env:JAVA_HOME='C:\Android\jdk'; $env:ANDROID_HOME='C:\Android\sdk'; npm run build:app; npx cap sync android; cd android; .\gradlew.bat bundleRelease
```

## Ads (Google AdMob, Android app)

Built in `src/lib/ads.ts`: free users see a banner above the tab bar (hidden during a
workout and while sheets are open) and a full-screen ad after finishing a workout, at most
every 4 minutes. Pro removes all ads. The website shows no ads. EU/UK users get Google's
consent form. **Until real ids are set the app shows Google's test ads, which earn nothing.**

**Your steps:**
1. Create an AdMob account at admob.google.com (same Google account as Play Console is
   easiest). Add payment/tax info there to get paid.
2. Add an app: Android, "MAXfitness" (link it to the Play listing once it exists).
3. Create two ad units: **Banner** and **Interstitial**.
4. Give Claude the three ids (they are not secret): the app id `ca-app-pub-…~…` and the two
   unit ids `ca-app-pub-…/…`. Claude puts them in `android/gradle.properties`
   (`admobAppId=`) and `.env.app` (`VITE_ADMOB_BANNER=`, `VITE_ADMOB_INTERSTITIAL=`),
   adds `public/app-ads.txt` to mxftness.org, and rebuilds.
5. In AdMob > Privacy & messaging, create a **GDPR** consent message (and optionally US
   states) and publish it, so the consent form appears.
6. Never tap your own live ads; AdMob bans accounts for it. Test with the test build.

## iPhone (App Store)

**Ready:**
- iOS project in `ios/` (Swift Package Manager), bundle id `org.mxftness.app`, version 1.0 (build 1).
- Green app icon (1024, no transparency), launch screen, and camera/photo permission text.
- The server allows the iOS app's origin (`capacitor://localhost`).
- `.github/workflows/ios-build.yml` compiles the app on a GitHub-hosted Mac (unsigned).

**Your steps:**
1. Join the Apple Developer Program (yearly fee, under your Apple ID).
2. Building for the App Store needs Xcode, which runs only on macOS. Options:
   a Mac (yours or borrowed), or a cloud Mac service such as Codemagic or GitHub Actions
   with signing certificates added as secrets.
3. In App Store Connect, create the app with bundle id `org.mxftness.app`, fill in the
   privacy "nutrition labels" (same data as the Play Data safety form above), then upload
   a build and test it through TestFlight.

On a Mac: `npm ci && npm run build:app && npx cap sync ios && npx cap open ios`, then in
Xcode pick your team under Signing & Capabilities and choose Product > Archive.

## Known gaps before a public launch
- Android Google sign-in is native (`@capacitor-firebase/authentication`, Firebase Android
  app `1:190407566952:android:b4b3eace3a8189210d7ddd`, upload + debug fingerprints added).
  **After the first Play upload**, copy the *App signing key* SHA-1 and SHA-256 from Play Console >
  Test and release > App integrity, and add them in Firebase console > Project settings >
  MAXfitness Android (or tell Claude). Without that, Google sign-in fails in Play-installed copies.
- iPhone Google sign-in still hidden (needs an iOS Firebase app and GoogleService-Info.plist).
- Pro subscriptions (Play Billing / App Store in-app purchase) are not built yet. The
  landing page still says "Free forever".

## Getting paid: MAXfitness Pro via Stripe (web)

Built and tested locally (branch app-phase1, backend 2c6d52d, app 402c21f). Pro costs
$6.99/month or $39.99/year and includes 300 AI requests a day, strength charts, and real
maintenance calories. Buying happens on mxftness.org; the iPhone home-screen web app uses
the same page.

**Your steps (about 10 minutes):**
1. Create a Stripe account at stripe.com. Stripe asks for your ID and the bank account it
   pays out to. Start in **Test mode** (toggle at the top of the dashboard).
2. Developers > **API keys**: copy the **Secret key** (`sk_test_...`).
3. Developers > **Webhooks** > Add endpoint:
   - URL: `https://maxfitness-backend-190407566952.us-central1.run.app/api/billing/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`,
     `customer.subscription.updated`, `customer.subscription.deleted`
   - Copy the **Signing secret** (`whsec_...`).
4. Settings > Billing > **Customer portal**: click Save/Activate. Users need this to cancel
   their subscription or update their card.
5. Run this, and paste the two keys when asked (they are never shown or saved to disk):

```powershell
powershell -ExecutionPolicy Bypass -File C:\Users\abyan\projects\maxfitness-backend\scripts\set-stripe-secrets.ps1
```

6. Tell Claude "keys saved". Claude connects the secrets to Cloud Run, deploys the backend
   and the website, then tests a payment with Stripe's test card.
7. To go live: repeat steps 2-5 in **Live mode** (keys start with `sk_live_` and the live
   `whsec_`).

The website stays on the free version until step 6, so nothing gets locked before
people can actually buy Pro.
