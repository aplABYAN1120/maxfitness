# MAXfitness

A full-stack, AI-assisted training and nutrition platform — built end to end, then hardened like production software.

**Stack:** React 19 · TypeScript · Vite (installable PWA) · Node.js/Express REST API on Google Cloud Run · Firebase Auth · Google Gemini API

## Security design

The interesting part of this project is not the features, it's the boundary between the browser and everything behind it.

- **No credentials in the client.** All third-party API keys live server-side. The browser never receives one, so a compromised client can't leak them.
- **Server-side token verification.** Firebase Auth issues ID tokens; the API verifies each one with the Firebase Admin SDK on *every* protected endpoint rather than trusting client-supplied identity.
- **Defence in depth on the API.** Helmet security headers, a CORS origin allowlist, and per-user rate limiting to reduce abuse and denial-of-service exposure.
- **Graceful degradation.** An algorithmic workout generator serves requests when the AI backend is unavailable, so an outage downgrades quality instead of breaking the product.
- **Cost and usage accounting.** Token and cost tracked per request.

Repository layout, local setup, and deployment steps follow.

---

React + Vite + Firebase Auth + Framer Motion. Calls a backend (`/api/*`) for all AI work — no API key in the browser.

## Local dev

Requires the backend at `C:\Users\abyan\projects\maxfitness-backend` running on port 3001 (the Vite dev server proxies `/api` to it).

```powershell
npm install
npm run dev
```

Open http://localhost:5173.

## Demo mode vs auth mode

- **Demo mode** (default, no `.env`): no sign-in, data in `localStorage`, AI works against the backend.
- **Auth mode**: copy `.env.example` to `.env` and fill in `VITE_FIREBASE_*`. Sign-in becomes required; Firebase ID tokens get attached to every API call.

## Build

```powershell
npm run build      # → dist/
npm run preview    # serve dist/ on a local port
```

## Deploy

Firebase Hosting. See [../MAXFITNESS-LAUNCH.md](../MAXFITNESS-LAUNCH.md) for end-to-end steps.

## Architecture

```
src/
├── components/    # Nav, Dashboard, Planner, Coach, History, Phases, Supplements, Calories, RequestLog, Settings, Login, Insights
├── lib/
│   ├── api.ts      # Calls the backend at /api/*
│   ├── firebase.ts # Firebase Auth wrapper (no-op when not configured)
│   └── planner.ts  # Algorithmic workout generator (fallback when AI is offline)
├── data/exercises.ts # Exercise library used by the algorithmic fallback
├── hooks/useAuth.ts
├── storage.ts     # localStorage helpers + useLocalStorage hook
├── types.ts
├── App.tsx
├── App.css
├── index.css
└── main.tsx
```

## Notable features

- **Per-exercise RPE rating** in History — saved with the workout so the AI can adapt future sessions
- **AI insights card** on Dashboard — Gemini analyzes the last 7-14 days
- **Live Coach chat** — streaming responses from Gemini, user data as context
- **Usage tracking** — token + cost per request, lifetime stats in Settings
