import { useState } from 'react'
import { motion } from 'framer-motion'
import { Login } from './Login'
import { isNative } from '../lib/platform'
import { LegalPage } from './LegalPage'
import { Button } from './ui'

type View = 'landing' | 'signin' | 'signup' | 'terms' | 'privacy'

const FEATURES = [
  {
    icon: '💪',
    title: 'AI workout planner',
    body: 'Tell it your split, equipment, intensity, and duration. Gemini designs a session tailored to your phase, recent training, and supplements — never the same workout twice.',
  },
  {
    icon: '📸',
    title: 'Snap a meal',
    body: 'Take a photo of your food. Gemini Vision estimates calories, protein, carbs, and fat — auto-merged into your daily totals. Or describe in text: "8oz chicken and rice".',
  },
  {
    icon: '🧠',
    title: 'AI coach chat',
    body: 'Ask anything — about your training, your nutrition, deloads, supplements. The coach sees your full history and gives you specific, evidence-based answers.',
  },
  {
    icon: '📈',
    title: 'Phases that track themselves',
    body: 'Cutting, bulking, maintenance. Set a calorie target, the app counts your days, calculates variance vs target, and flags trends before you regress.',
  },
  {
    icon: '⚖️',
    title: 'Body weight + RPE',
    body: 'Daily weight check-ins with 7- and 30-day trend deltas. Rate each lift by RPE so the AI knows when to push you and when to back off.',
  },
  {
    icon: '🔒',
    title: 'Your data, your device',
    body: "Everything lives in your browser — no servers holding your workout log, no analytics, no advertising. Export a backup whenever you want.",
  },
]

const HOW_IT_WORKS = [
  {
    n: 1,
    title: 'Set your phase',
    body: 'Pick cutting, bulking, or maintenance. The app sets your daily calorie target and starts tracking your day-count.',
  },
  {
    n: 2,
    title: 'Generate or log',
    body: "Tap Plan to get today's workout. Tap Snap a meal to log what you ate. Tap Coach to ask a question. Everything reads your context automatically.",
  },
  {
    n: 3,
    title: 'Adapt every week',
    body: 'Log RPE per exercise. The AI uses it to progress your weights and call deloads. The Insights card on your dashboard summarizes what to do next.',
  },
]

export function Landing() {
  const [view, setView] = useState<View>(isNative ? 'signin' : 'landing') // the app opens straight to sign-in

  if (view === 'signin' || view === 'signup') {
    return <Login mode={view} onBack={() => setView('landing')} />
  }

  if (view === 'terms' || view === 'privacy') {
    return (
      <LegalPage slug={view} onBack={() => setView('landing')} />
    )
  }

  return (
    <div className="landing">
      <header className="landing__nav">
        <div className="landing__brand">
          <span className="nav__brand-mark">MAX</span>
          <span className="nav__brand-rest">fitness</span>
        </div>
        <div className="landing__nav-actions">
          <button type="button" className="link-btn" onClick={() => setView('signin')}>
            Sign in
          </button>
          <Button onClick={() => setView('signup')}>Get started</Button>
        </div>
      </header>

      <main className="landing__main">
        <motion.section
          className="landing__hero"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="hero__eyebrow">
            <span className="hero__dot" /> AI-powered training
          </span>
          <h1>
            Your AI training partner.
            <br />
            <span className="hero__accent">Built around your data.</span>
          </h1>
          <p className="landing__lead">
            MAXfitness plans your workouts, logs your meals by photo, and adapts every session
            to your phase, RPE, and calorie target. One app. Free to start. No ads, no bullshit.
          </p>
          <div className="landing__cta">
            <Button onClick={() => setView('signup')}>Get started — free</Button>
            <button type="button" className="link-btn" onClick={() => setView('signin')}>
              Already have an account?
            </button>
          </div>
          <div className="landing__hero-meta">
            <span className="muted">Powered by Google Gemini</span>
            <span className="muted">•</span>
            <span className="muted">Works on iOS and Android</span>
            <span className="muted">•</span>
            <span className="muted">Free plan, no card needed</span>
          </div>
        </motion.section>

        <motion.section
          className="landing__features"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
        >
          <h2>Every tool a serious lifter actually uses.</h2>
          <div className="landing__feature-grid">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                className="landing__feature"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
              >
                <div className="landing__feature-icon" aria-hidden="true">{f.icon}</div>
                <strong>{f.title}</strong>
                <p>{f.body}</p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        <motion.section
          className="landing__how"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
        >
          <h2>How it works.</h2>
          <ol className="landing__how-list">
            {HOW_IT_WORKS.map((s) => (
              <li key={s.n} className="landing__how-item">
                <span className="landing__how-num">{s.n}</span>
                <div>
                  <strong>{s.title}</strong>
                  <p>{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </motion.section>

        <motion.section
          className="landing__pricing"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.4 }}
        >
          <div className="landing__pricing-card">
            <h2>Free to start. Pro when you want more.</h2>
            <p>
              The free plan covers AI workout plans, live set logging with a rest timer, meal
              photo logging, history, and the coach, with 10 AI requests a day. Everything that
              was free before Pro existed is still free.
            </p>
            {import.meta.env.VITE_PRO_LIVE === '1' ? (
              <p>
                <strong>Pro is $6.99/month or $39.99/year</strong> and adds 300 AI requests a day,
                strength progress charts for every lift, and your real maintenance calories worked
                out from your own logs. Cancel anytime.
              </p>
            ) : (
              <p>An optional Pro plan with more AI each day is coming soon.</p>
            )}
            <Button onClick={() => setView('signup')}>Get started</Button>
          </div>
        </motion.section>
      </main>

      <footer className="landing__footer">
        <div className="landing__footer-row">
          <div className="landing__brand">
            <span className="nav__brand-mark">MAX</span>
            <span className="nav__brand-rest">fitness</span>
          </div>
          <nav className="landing__footer-links">
            <button type="button" className="link-btn" onClick={() => setView('terms')}>
              Terms of Service
            </button>
            <button type="button" className="link-btn" onClick={() => setView('privacy')}>
              Privacy Policy
            </button>
            <a href="mailto:abyans@gmail.com" className="link-btn">Contact</a>
          </nav>
        </div>
        <span className="muted landing__footer-meta">
          © {new Date().getFullYear()} MAXfitness · Not medical advice. Consult a professional before changing your training or nutrition.
        </span>
      </footer>
    </div>
  )
}
