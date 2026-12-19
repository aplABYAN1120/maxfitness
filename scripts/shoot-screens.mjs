// Captures real MAXfitness screens with realistic demo data, iPhone size @3x.
import puppeteer from 'puppeteer-core'
const OUT = process.argv[2]
const URL = 'http://localhost:5174/'
const LB = 0.45359237
const day = (n) => { const d = new Date('2026-12-19T12:00:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

// 10 sessions over 5 weeks, small honest progression with the odd missed rep
const lifts = [
  ['Bench Press', '6-8', '150s', 135, 5],
  ['Overhead Press', '8-10', '2 min', 85, 2.5],
  ['Back Squat', '5', '240s', 185, 5],
  ['Barbell Row', '8-10', '2 min', 125, 5],
]
const workouts = []
for (let i = 0; i < 10; i++) {
  const ago = 33 - i * 3.5 | 0
  const exercises = lifts.map(([name, reps, rest, base, inc]) => {
    const w = (base + Math.floor(i / 2) * inc) * LB
    const top = Number(String(reps).split('-').pop())
    return { name, sets: 3, reps, rest, log: [0, 1, 2].map((k) => ({ weightKg: w, reps: Math.max(top - k - (rnd() < 0.25 ? 1 : 0), 3), done: true })) }
  })
  const date = day(ago)
  workouts.push({ id: 'w' + i, date, name: i % 2 ? 'Full Body B' : 'Full Body A', split: 'full', duration: 60, exercises,
    session: { startedAt: date + 'T22:10:00.000Z', finishedAt: date + 'T23:05:00.000Z', setsDone: 12, volumeKg: 5000, prs: [] } })
}
const bodyWeights = Array.from({ length: 24 }, (_, i) => ({ id: 'b' + i, date: day(i * 1.5 | 0), weightKg: +(78 + i * 0.055 + (rnd() - 0.5) * 0.6).toFixed(2) }))
const kcal = [2210, 2340, 2185, 2420, 2265, 2050, 2390, 2295, 2160, 2480, 2240, 2310, 2120, 2275, 2365, 2195, 2330, 2250, 2410, 2140, 2285]
const calories = kcal.map((c, i) => ({ id: 'c' + i, date: day(i), calories: c, protein: 150 + (i * 7) % 25, carbs: 200 + (i * 13) % 50, fat: 62 + (i * 5) % 15 }))
const data = {
  'maxfit:profile': { name: 'Alex', goal: 'Build muscle', sex: 'male', birthDate: '2003-06-01', heightCm: 178, startWeightKg: 79.5, goalWeightKg: 75, activityLevel: 'moderate', onboardedAt: '2026-11-10T00:00:00.000Z' },
  'maxfit:workouts': workouts.reverse(), 'maxfit:bodyWeights': bodyWeights, 'maxfit:calories': calories,
  'maxfit:phases': [{ id: 'p1', type: 'cutting', startDate: '2026-11-21', targetCalories: 2290 }], 'maxfit:weightUnit': 'lb',
}

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
await page.goto(URL, { waitUntil: 'networkidle0' })
await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v)) }, data)
await page.reload({ waitUntil: 'networkidle0' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const go = async (label) => { await page.evaluate((l) => [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === l)?.click(), label); await wait(1200); await page.evaluate(() => window.scrollTo(0, 0)); await wait(300) }
const shot = async (name) => { await page.screenshot({ path: `${OUT}/${name}.webp`, type: "webp", quality: 82 }); console.log('shot', name) }

await go('Progress'); await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText.startsWith('Bench Press'))?.click()); await wait(1200); await page.evaluate(() => window.scrollTo(0, 0)); await shot('app-progress')
await go('Calories'); await shot('app-food')
await go('History'); await wait(400)
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText.includes('Do again'))?.click()); await wait(1500)
for (const n of [1, 2]) { await page.click(`[aria-label="Complete set ${n}"]`); await wait(500) }
await page.evaluate(() => document.querySelector('.live__scroll')?.scrollTo(0, 0)); await wait(1500)
await shot('app-live')
await browser.close()
