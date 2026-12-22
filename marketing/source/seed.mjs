const LB = 0.45359237
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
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
// Today: two real meals so far, so the home screen shows a day in progress
calories[0] = { id: 'c0', date: day(0), calories: 1240, protein: 96, carbs: 118, fat: 38, meals: [
  { id: 'm1', date: day(0), ts: day(0) + 'T13:05:00.000Z', name: 'Greek yogurt, granola and berries', calories: 420, protein: 32, carbs: 54, fat: 9, source: 'photo' },
  { id: 'm2', date: day(0), ts: day(0) + 'T17:40:00.000Z', name: 'Chicken burrito bowl', calories: 820, protein: 64, carbs: 64, fat: 29, source: 'photo' },
] }
const data = {
  'maxfit:profile': { name: 'Alex', goal: 'Build muscle', sex: 'male', birthDate: '2003-06-01', heightCm: 178, startWeightKg: 79.5, goalWeightKg: 75, activityLevel: 'moderate', onboardedAt: '2026-11-10T00:00:00.000Z' },
  'maxfit:workouts': workouts.reverse(), 'maxfit:bodyWeights': bodyWeights, 'maxfit:calories': calories,
  'maxfit:phases': [{ id: 'p1', type: 'cutting', startDate: '2026-11-21', targetCalories: 2290 }], 'maxfit:weightUnit': 'lb',
}
export { data }
