// Records real MAXfitness app flows (demo data, canned AI replies) as 30fps phone clips.
// usage: node record.mjs <scene> [outDir]   scenes: plan | food | progress | coach | home
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { data } from './seed.mjs'

const scene = process.argv[2]
const OUT = process.argv[3] || 'clips'
const W = 390, H = 844, DPR = 2
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- canned AI replies (realistic, matching what the backend returns) ----
const workoutReply = {
  workout: {
    name: 'Push day: heavy bench',
    duration: 60,
    notes: 'Bench went up 5 lb last week with reps to spare, so today starts at 155 lb. Keep 1-2 reps in the tank on every set.',
    exercises: [
      { name: 'Bench Press', sets: 4, reps: '5-7', rest: '150s', notes: 'Pause the first rep of each set' },
      { name: 'Incline Dumbbell Press', sets: 3, reps: '8-10', rest: '2 min' },
      { name: 'Overhead Press', sets: 3, reps: '6-8', rest: '2 min' },
      { name: 'Cable Fly', sets: 3, reps: '12-15', rest: '60s' },
      { name: 'Lateral Raise', sets: 3, reps: '12-15', rest: '60s' },
      { name: 'Triceps Pushdown', sets: 3, reps: '10-12', rest: '60s' },
    ],
  },
  usage: { inputTokens: 900, outputTokens: 400, totalTokens: 1300, costUsd: 0.001 },
}
const mealReply = {
  meal: {
    name: 'Chicken burrito bowl, double chicken',
    description: 'Double chicken, brown rice, black beans, salsa and cheese',
    calories: 985, protein: 82, carbs: 96, fat: 28,
    confidence: 'high', servingNote: 'One standard restaurant bowl', warnings: [],
  },
  usage: { inputTokens: 300, outputTokens: 120, totalTokens: 420, costUsd: 0.0003 },
}
const coachMsgs = [
  { id: 'q1', role: 'user', content: 'My bench has been stuck at 155 for two weeks. What should I change?' },
  { id: 'a1', role: 'assistant', content: "Your logs show 155 lb for 6, 6, 5 three sessions in a row, and you're eating about 300 kcal under maintenance, so a short stall is normal on a cut.\n\nNext 3 sessions:\n- Drop to 145 lb and add a paused first rep\n- Add one set of incline dumbbell press\n- Sleep 7+ hours the night before push day\n\nThen retest 155. Most people break a stall like this within two weeks." },
]

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [`--window-size=${W},${H}`],
})
const page = await browser.newPage()
await page.setViewport({ width: W, height: H, deviceScaleFactor: DPR, isMobile: true, hasTouch: false })

await page.setRequestInterception(true)
page.on('request', async (req) => {
  const u = new URL(req.url())
  if (!u.pathname.startsWith('/api/')) return req.continue()
  const json = (body, delay = 0) => setTimeout(() => req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }), delay)
  if (u.pathname === '/api/health') return json({ ok: true })
  if (u.pathname === '/api/workout') return json(workoutReply, 1700)
  if (u.pathname === '/api/parse-meal') return json(mealReply, 1500)
  return req.respond({ status: 404, contentType: 'application/json', body: '{"error":"not in demo"}' })
})

await page.goto('http://localhost:5174/', { waitUntil: 'networkidle0' })
await page.evaluate((d, coach) => {
  localStorage.clear()
  for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v))
  localStorage.setItem('maxfit:coachMessages', JSON.stringify(coach))
}, data, scene === 'coach' ? [] : coachMsgs)
await page.reload({ waitUntil: 'networkidle0' })
// Recording polish: hide the token-cost line and the dev install prompt; add a tap ripple.
await page.addStyleTag({ content: `
  .planner__usage, .install-prompt { display: none !important; }
  .tap-dot { position: fixed; z-index: 99999; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%;
    background: rgba(255,255,255,.55); border: 2px solid rgba(0,0,0,.18); pointer-events: none;
    animation: tapdot .5s ease-out forwards; }
  @keyframes tapdot { from { transform: scale(.4); opacity: 1 } to { transform: scale(1.5); opacity: 0 } }
` })
await page.evaluate(() => {
  addEventListener('mousedown', (e) => {
    const d = document.createElement('div'); d.className = 'tap-dot'
    d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'
    document.body.appendChild(d); setTimeout(() => d.remove(), 600)
  }, true)
})
await sleep(800)

// ---- helpers ----
async function tapEl(handle) {
  await handle.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  await sleep(450)
  const b = await handle.boundingBox()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down(); await sleep(70); await page.mouse.up()
}
async function tapText(text, scope = 'button') {
  const h = await page.evaluateHandle((t, s) => [...document.querySelectorAll(s)].find((b) => b.offsetParent !== null && b.innerText.trim().replace(/\s+/g, ' ').startsWith(t)), text, scope)
  if (!h.asElement()) throw new Error('no element: ' + text)
  await tapEl(h)
}
async function tapSel(sel) { const h = await page.waitForSelector(sel, { visible: true }); await tapEl(h) }
async function scrollBy(y, steps = 30, el = null) {
  for (let i = 0; i < steps; i++) {
    await page.evaluate((dy, s) => { const t = s ? document.querySelector(s) : null; (t || window).scrollBy(0, dy) }, y / steps, el)
    await sleep(16)
  }
}
const nav = (label) => page.evaluate((l) => [...document.querySelectorAll('.bottom-nav button')].find((b) => b.innerText.trim() === l)?.click(), label)

// ---- screencast capture ----
const cdp = await page.createCDPSession()
const frames = []
cdp.on('Page.screencastFrame', async ({ data: img, metadata, sessionId }) => {
  frames.push({ t: metadata.timestamp, img })
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
})
async function start() { await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * DPR, maxHeight: H * DPR, everyNthFrame: 1 }) }
// Nudge a repaint so static stretches still produce frames.
let ticking = true
;(async () => { while (ticking) { await page.evaluate(() => { document.body.style.outline = document.body.style.outline ? '' : '0px solid transparent' }).catch(() => {}); await sleep(100) } })()

const scenes = {
  async home() {
    await sleep(1500); await scrollBy(420, 50); await sleep(900); await scrollBy(-420, 30); await sleep(600)
  },
  async plan() {
    await sleep(900)
    await nav('Train'); await sleep(1100)
    await tapText('Push'); await sleep(350)
    await tapText('Full gym'); await sleep(350)
    await tapText('Heavy'); await sleep(450)
    await tapText('Generate workout'); await sleep(2600)
    await scrollBy(380, 45); await sleep(1300)
    await tapText('Start workout'); await sleep(1400)
    for (const n of [1, 2]) { await tapSel(`[aria-label="Complete set ${n}"]`); await sleep(1100) }
    await sleep(800)
  },
  async food() {
    await sleep(1200)
    await tapSel('.sum__snap'); await sleep(900)
    await tapText('Text'); await sleep(500)
    await page.focus('.snap__text-mode textarea')
    await page.keyboard.type('chipotle bowl, double chicken, brown rice, black beans, salsa', { delay: 38 })
    await sleep(400)
    await tapText('Analyze'); await sleep(2900)
    await tapText('Add to today'); await sleep(2200)
  },
  async progress() {
    await nav('More'); await sleep(900)
    await tapText('Progress', '.ios-list button, .ios-list a, .ios-list li'); await sleep(1300)
    await tapText('Bench Press'); await sleep(1600)
    await scrollBy(300, 40); await sleep(1500); await scrollBy(-300, 30); await sleep(700)
  },
  async coach() {
    // Stream the canned answer word by word, the way the real coach streams from Gemini.
    await page.evaluate((answer) => {
      const orig = window.fetch
      window.fetch = (u, o) => {
        if (!String(u).includes('/api/coach')) return orig(u, o)
        const enc = new TextEncoder(); const words = answer.split(/(?<= )/)
        const body = new ReadableStream({ async start(c) {
          await new Promise((r) => setTimeout(r, 900))
          for (const w of words) { c.enqueue(enc.encode('data: ' + JSON.stringify({ delta: w }) + '\n\n')); await new Promise((r) => setTimeout(r, 32)) }
          c.enqueue(enc.encode('data: [DONE]\n\n')); c.close()
        } })
        return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }))
      }
    }, coachMsgs[1].content)
    await nav('Coach'); await sleep(1200)
    await page.focus('.coach__form input, .coach__form textarea')
    await page.keyboard.type(coachMsgs[0].content, { delay: 30 })
    await sleep(300)
    await tapText('Send'); await sleep(8200)
  },
}
if (!scenes[scene]) throw new Error('unknown scene ' + scene)
await start()
const t0 = Date.now() / 1000
await scenes[scene]()
ticking = false
await sleep(200)
await cdp.send('Page.stopScreencast')
await browser.close()

// ---- frames -> constant 30fps mp4 ----
const dir = path.join(OUT, scene + '_frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
let list = ''
frames.forEach((f, i) => {
  const name = `f${String(i).padStart(5, '0')}.jpg`
  fs.writeFileSync(path.join(dir, name), Buffer.from(f.img, 'base64'))
  const next = frames[i + 1]?.t ?? f.t + 0.2
  list += `file '${name}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}\n`
})
list += `file 'f${String(frames.length - 1).padStart(5, '0')}.jpg'\n`
fs.writeFileSync(path.join(dir, 'list.txt'), list)
const mp4 = path.resolve(OUT, scene + '.mp4')
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-vf', `fps=30,scale=${W * DPR}:${H * DPR}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', mp4], { cwd: dir })
console.log(`${scene}: ${frames.length} frames over ${(frames.at(-1).t - frames[0].t).toFixed(1)}s (wall ${(Date.now() / 1000 - t0).toFixed(1)}s) -> ${mp4}`)
