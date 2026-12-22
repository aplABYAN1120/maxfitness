# MAXfitness marketing kit

Everything needed to market MAXfitness. Made 2026-12-22. The plan behind it is in the vault:
`Projects/MAXfitness-Launch-Marketing.md`.

**Where ads point:** `https://mxftness.org` until the app is on Google Play *and* Pro can be
bought inside the Android app (Play Billing). Pro sold on the web (Stripe) is the only way
paid installs make money today.

**Honesty rules for every post and ad:** the videos use demo data, so never present the
numbers as someone's real results ("I gained 30 lb on bench" is out). Strength charts and
300 AI requests a day are **Pro**; say "start free", not "100% free".

## Videos (`videos/`, 1080×1920, 30fps, silent)

| File | Length | Hook | Best for |
|---|---|---|---|
| `stop-paying-for-3-apps.mp4` | 17.5s | Stop paying for 3 fitness apps | Paid ads (strongest offer), TikTok |
| `ai-plans-my-workout.mp4` | 17.7s | I let AI plan my push day | TikTok/Reels organic |
| `log-food-by-typing.mp4` | 15.0s | Log lunch in 5 seconds | Reels, calorie-counting audiences |
| `coach-reads-my-logs.mp4` | 15.2s | Bench stuck at the same weight? | Lifting audiences, Shorts |
| `my-bench-progress.mp4` | 9.5s | Every set you log builds this chart | Pro / retargeting |

- They are silent on purpose. **Add a trending sound inside TikTok/Instagram when you
  post.** Trending audio gets more reach than anything baked in.
- On-screen text sits in the top third, clear of TikTok/Reels buttons and captions.
- Re-make them after the app changes: start the `maxfitness-demo` preview server, then
  `node source/record.mjs <plan|food|coach|progress|home>` and `node source/compose.mjs`
  (run from a folder with puppeteer-core installed; see the scripts' headers).

## Posting plan (free, no talking, no face)

- **3 posts a week**, same video to TikTok, Instagram Reels and YouTube Shorts.
- Week 1: 3-apps, AI plan, food. Week 2: coach, bench, then repost the best one with a new hook.
- After 2 weeks, keep the format of whichever got the most views and make new versions of
  it (Claude can render new hooks in minutes).
- Turn comments off or ignore them; no DMs needed.

### Captions (copy and paste)

**stop-paying-for-3-apps**
> One app for your gym log, calories and an AI coach that actually reads your workouts. Start free at mxftness.org
> #gymtok #fitnessapp #workoutplan #caloriecounting #macros #gymmotivation

**ai-plans-my-workout**
> Told it push day, heavy, full gym. It looked at what I lifted last week and set today's weights. Link: mxftness.org
> #pushday #gymtok #workoutplan #aifitness #progressiveoverload #benchpress

**log-food-by-typing**
> No scanning barcodes. Type what you ate, get calories and protein. mxftness.org
> #caloriecounting #macros #highprotein #mealprep #fitnessapp #cuttingdiet

**coach-reads-my-logs**
> Generic advice vs a coach that sees your actual sets and calories. mxftness.org
> #benchpress #plateau #gymtips #strengthtraining #aicoach #gymtok

**my-bench-progress**
> Every set you log turns into a chart for that lift. mxftness.org
> #progressiveoverload #benchpress #gymprogress #strengthtraining #fitnessapp

## Paid ads (only after the plan's "before spending a dollar" steps)

Spending money is always your click. Start with **Meta (Instagram + Facebook) → mxftness.org,
$10/day for 14 days**, three videos at once: 3-apps, food, AI plan. Cut any ad with no
signups after about $30.

### Meta ad text

- **Primary text 1:** Your gym log, calorie tracker and AI coach in one app. The coach reads what you actually lifted and plans your next session. Start free.
- **Primary text 2:** Type what you ate and get calories and protein in seconds. Log every set with a rest timer. Start free at mxftness.org.
- **Primary text 3:** Stuck on bench? Get a plan built from your own logs, not generic advice.
- **Headlines:** `Start free today` · `One app for gym + food` · `An AI coach that reads your logs`
- **Description:** `Free plan. Pro $6.99/mo.`
- **Call to action button:** Sign up
- **Audience:** US, 18–34, interests weight training / bodybuilding / calorie counting. Advantage+ audience on once there's signup data.

### Google App campaign (after Play launch + Play Billing)

Headlines (≤30 characters):
- `Gym log + AI coach`
- `Plan your next workout`
- `Log meals by typing`
- `Track every set and PR`
- `Start free today`

Descriptions (≤90 characters):
- `Log sets with a rest timer, track calories, and get workouts built from your own logs.`
- `Type what you ate and get calories and protein. Your AI coach sees the whole picture.`
- `One app for workouts, food and progress. Start free, upgrade when you want more.`

Videos: upload all five. Images: `store-assets/screens/`.

## Google Play listing

- **App name (30):** `MAXfitness: AI Gym & Macros`
- **Short description (80):** `Log sets live, track macros by typing, and get workouts that adapt to you.`
- **Full description:**

```
MAXfitness is a gym log, calorie tracker and AI coach in one app.

PLAN
Pick a split, your equipment and how hard you want to go. MAXfitness builds the session from what you actually lifted recently and sets today's weights.

LOG
Log every set live with a rest timer, plate math and your numbers from last time. Personal records are flagged when you finish.

EAT
Snap a photo of your meal or just type what you ate. Get calories, protein, carbs and fat in seconds, and watch your day fill up.

COACH
Ask the AI coach anything. It can see your phase, your recent workouts and your calories, so the answers are about you, not generic advice.

FREE PLAN
Workout plans, live set logging, meal logging, history and the coach, with 10 AI requests a day.

PRO ($6.99/month or $39.99/year)
300 AI requests a day, a strength chart for every lift, and your real maintenance calories from your own data. Cancel any time.

Your data syncs to your account and you can delete your account at any time in Settings.
Privacy policy: https://mxftness.org/legal/privacy.md
```

- **Screenshot captions** (for `store-assets/screens/`): "Your day in three rings" · "A workout built from your logs" · "A coach that reads your training" · "Type a meal, get macros" · "Every lift, charted"
- **Category:** Health & Fitness. **Tags:** Workout tracker, Calorie counter, Personal trainer.

## One-time posts (no follow-up needed)

**Reddit** (only subs that allow self-promotion, for example r/SideProject and r/alphaandbetausers; read each sub's rules first):

> **I built a gym log that plans your next workout from what you actually lifted**
>
> MAXfitness combines a set-by-set gym log (rest timer, plate math, PRs), calorie tracking where you just type what you ate, and an AI coach that can see your workouts and calories. Free plan, Pro is $6.99/mo. Web: mxftness.org. Android app is in testing. Feedback welcome.

**Product Hunt** (on Play launch day):
- **Tagline (60):** `Gym log, calorie tracker and AI coach in one app`
- **Description:** `Plan workouts from your own lifting history, log every set live, track macros by typing what you ate, and ask a coach that can see your data.`
