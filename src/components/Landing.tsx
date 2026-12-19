import { useState } from 'react'
import { Login } from './Login'
import { isNative } from '../lib/platform'
import { LegalPage } from './LegalPage'
import { Button } from './ui'

type View = 'landing' | 'signin' | 'signup' | 'terms' | 'privacy'

const ALSO = [
  ['A coach you can ask anything', 'It has read your logs, so "should I deload?" gets an answer about you, not a blog post.'],
  ['Workouts built to order', 'Pick a split, your equipment and how long you have. The planner and coach run on Google Gemini.'],
  ['Cut, bulk or maintain', 'Set a phase and a calorie target. The app counts the days and shows how close you are.'],
  ['Body weight trend', 'Daily weigh-ins smoothed into a trend line, so one salty dinner does not ruin your week.'],
  ['Exercise swaps', 'Rack taken? Swap to another lift for the same muscle without losing your log.'],
  ['Your data stays yours', 'Synced to your account so it is on every device. No ads, never sold. Export it whenever you want.'],
]

function Shot({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return (
    <figure className="lp-shot">
      <img src={src} alt={alt} width={390} height={844} loading={eager ? 'eager' : 'lazy'} decoding="async" />
    </figure>
  )
}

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
          <Button onClick={() => setView('signup')}>Start free</Button>
        </div>
      </header>

      <main className="lp">
        <section className="lp-hero">
          <div className="lp-hero__copy">
            <h1>The gym log that plans your next session.</h1>
            <p className="lp-lead">
              Log your sets as you lift. MAXfitness remembers what you did last time, works out the
              plates for each side of the bar, and builds your next workout from it. Take a photo of
              your dinner and it counts the calories.
            </p>
            <div className="lp-cta">
              <Button onClick={() => setView('signup')}>Start free</Button>
              <button type="button" className="link-btn" onClick={() => setView('signin')}>
                I already have an account
              </button>
            </div>
            <p className="lp-fine">Free. No card needed. Runs in your phone's browser, or add it to your home screen.</p>
          </div>
          <Shot src="/shots/app-home.webp" alt="The home screen: 1,050 calories left today, protein, carbs and fat bars, and today's workout." eager />
        </section>

        <section className="lp-row">
          <div className="lp-row__copy">
            <p className="lp-kicker">In the gym</p>
            <h2>It remembers your last session.</h2>
            <p>
              Every exercise shows what you lifted last time and the plates for each side of the bar.
              Tick a set and the rest timer starts on its own. Your phone can stay in your pocket.
            </p>
          </div>
          <Shot src="/shots/app-live.webp" alt="A bench press session in progress: two sets of 155 lb for 8 ticked off, the rest timer counting down from 2:29." />
        </section>

        <section className="lp-row lp-row--flip">
          <div className="lp-row__copy">
            <p className="lp-kicker">Progress</p>
            <h2>See if you're actually getting stronger.</h2>
            <p>
              Every lift gets its own chart of your estimated one-rep max, session by session. A flat
              line for three weeks is hard to argue with. So is a rising one.
            </p>
          </div>
          <Shot src="/shots/app-progress.webp" alt="Bench press chart rising from about 166 to 196 lb estimated max over a month." />
        </section>

        <section className="lp-row">
          <div className="lp-row__copy">
            <p className="lp-kicker">Food</p>
            <h2>Calories without the spreadsheet.</h2>
            <p>
              Snap a meal or type "two eggs and toast" and it fills in calories and protein. After a
              few weeks it compares what you ate with what the scale did and tells you your real
              maintenance number, not a formula's guess.
            </p>
          </div>
          <Shot src="/shots/app-food.webp" alt="Food screen showing a real maintenance estimate of 2,500 kcal a day from 21 days of logs." />
        </section>

        <section className="lp-also">
          <h2>Also in there</h2>
          <dl className="lp-also__list">
            {ALSO.map(([t, d]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="lp-price">
          <h2>What it costs</h2>
          <p>
            Free. That covers workout plans, set logging with the rest timer, meal photos, history and
            the coach, with 10 AI requests a day.
          </p>
          {import.meta.env.VITE_PRO_LIVE === '1' ? (
            <p>
              If you want more, Pro is $6.99 a month or $39.99 a year: 300 AI requests a day, a
              strength chart for every lift and your real maintenance calories. Cancel any time.
            </p>
          ) : (
            <p>A paid plan with more AI each day is on the way. The free plan stays free.</p>
          )}
          <Button onClick={() => setView('signup')}>Start free</Button>
        </section>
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
