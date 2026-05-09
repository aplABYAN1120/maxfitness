# maxfitness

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
