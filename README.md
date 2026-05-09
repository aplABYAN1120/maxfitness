# react-framer-motion (starter template)

Minimal Vite + React + TypeScript + Framer Motion starter. Copy the folder for any new project that needs animations out of the box.

## Use as a template for a new project

PowerShell:

```powershell
Copy-Item -Recurse C:\Users\abyan\code-templates\react-framer-motion C:\path\to\new-project
Set-Location C:\path\to\new-project
Remove-Item -Recurse -Force node_modules, package-lock.json -ErrorAction SilentlyContinue
# Edit "name" in package.json to match the new project, then:
npm install
npm run dev
```

## Scripts

- `npm run dev` — start the Vite dev server with HMR
- `npm run build` — type-check and build for production into `dist/`
- `npm run preview` — preview the production build locally
- `npm run lint` — run ESLint

## What's included

- React 19 + TypeScript + Vite
- [Framer Motion](https://www.framer.com/motion/) preconfigured
- Example in `src/App.tsx` showing common patterns:
  - Mount animations (`initial` / `animate`)
  - Stagger via parent `variants` + `staggerChildren`
  - `whileHover` / `whileTap` interactions
  - Exit animations with `AnimatePresence`

## Common Framer Motion patterns

```tsx
// Simple mount
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.4 }}
/>

// Spring
transition={{ type: 'spring', stiffness: 240, damping: 22 }}

// Stagger children
const parent = { show: { transition: { staggerChildren: 0.08 } } }
const child  = { hidden: { opacity: 0 }, show: { opacity: 1 } }

// Exit
<AnimatePresence>
  {open && <motion.div key="x" exit={{ opacity: 0 }} />}
</AnimatePresence>
```
