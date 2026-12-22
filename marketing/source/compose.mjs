// Builds 1080x1920 ad videos from the recorded app clips: dark brand background, the phone
// recording with rounded corners, a changing text block in the top safe area, and an end card.
// usage: node compose.mjs [name ...]   (no args = all)
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const require = createRequire('C:/Users/abyan/projects/maxfitness/package.json')
const sharp = require('sharp')

const CW = 1080, CH = 1920
const PH = 1600, PW = Math.round(PH * 780 / 1688), PX = Math.round((CW - PW) / 2), PY = 470
const END = 2.6 // end card seconds
const BUILD = 'build', OUT = 'out'
fs.mkdirSync(BUILD, { recursive: true }); fs.mkdirSync(OUT, { recursive: true })

const ICON = 'C:/Users/abyan/projects/maxfitness/store-assets/play-icon-512.png'
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// ---- the five ads (captions are on-screen text; keep them short) ----
const ADS = {
  'ai-plans-my-workout': {
    hook: 'I let AI plan my push day',
    segments: [
      { clip: 'plan', from: 1.3, to: 16.7 },
    ],
    captions: [
      [0, 3.0, 'I let AI plan my push day', 'hook'],
      [3.0, 6.0, 'It reads what you actually lifted last week'],
      [6.0, 9.4, 'and sets today\u2019s weights'],
      [9.4, 15.4, 'Then log every set. Rest timer included.'],
    ],
  },
  'log-food-by-typing': {
    segments: [{ clip: 'food', from: 0.6, to: 13.3 }],
    captions: [
      [0, 3.0, 'Log lunch in 5 seconds', 'hook'],
      [3.0, 7.4, 'Just type what you ate'],
      [7.4, 10.0, 'AI counts calories and protein'],
      [10.0, 12.7, 'and your day updates instantly'],
    ],
  },
  'coach-reads-my-logs': {
    segments: [{ clip: 'coach', from: 0.4, to: 13.3 }],
    captions: [
      [0, 2.8, 'Bench stuck at the same weight?', 'hook'],
      [2.8, 6.0, 'Ask a coach that reads your logs'],
      [6.0, 12.9, 'You get a plan built from your own numbers'],
    ],
  },
  'stop-paying-for-3-apps': {
    segments: [
      { clip: 'home', from: 0, to: 2.6 },
      { clip: 'plan', from: 12.2, to: 15.6 },
      { clip: 'food', from: 9.0, to: 12.4 },
      { clip: 'coach', from: 8.4, to: 12.0 },
      { clip: 'progress', from: 2.6, to: 5.8 },
    ],
    captions: [
      [0, 2.6, 'Stop paying for 3 fitness apps', 'hook'],
      [2.6, 6.0, 'Gym log with rest timer'],
      [6.0, 9.4, 'Calorie and macro tracker'],
      [9.4, 13.0, 'AI coach that knows your training'],
      [13.0, 16.2, 'Strength charts for every lift'],
    ],
  },
  'my-bench-progress': {
    segments: [{ clip: 'progress', from: 1.6, to: 8.8 }],
    captions: [
      [0, 2.6, 'Every set you log builds this chart', 'hook'],
      [2.6, 7.2, 'Watch your estimated max climb, session by session'],
    ],
  },
}

// ---- static layers ----
async function svgPng(svg, file) { await sharp(Buffer.from(svg)).png().toFile(file); return file }

async function background() {
  return svgPng(`<svg width="${CW}" height="${CH}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#173b2b"/><stop offset="1" stop-color="#07130d"/></linearGradient>
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="28"/></filter>
    </defs>
    <rect width="${CW}" height="${CH}" fill="url(#g)"/>
    <rect x="${PX - 6}" y="${PY + 26}" width="${PW + 12}" height="${PH}" rx="70" fill="#000" opacity="0.55" filter="url(#s)"/>
    <rect x="${PX - 10}" y="${PY - 10}" width="${PW + 20}" height="${PH + 40}" rx="74" fill="#0b0b0c"/>
  </svg>`, `${BUILD}/bg.png`)
}
async function mask() {
  return svgPng(`<svg width="${PW}" height="${PH}" xmlns="http://www.w3.org/2000/svg"><rect width="${PW}" height="${PH + 80}" rx="64" fill="#fff"/></svg>`, `${BUILD}/mask.png`)
}

// Word-wrap by an approximate glyph width so long captions become 2 lines.
function wrap(text, size, maxW) {
  const words = text.split(' '); const lines = []; let cur = ''
  const w = (s) => s.length * size * 0.53
  for (const word of words) { const t = cur ? cur + ' ' + word : word; if (w(t) > maxW && cur) { lines.push(cur); cur = word } else cur = t }
  if (cur) lines.push(cur)
  if (lines.length !== 2) return lines
  // Balance two lines: pick the split that minimizes the longer line.
  let best = null
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ')
    const m = Math.max(a.length, b.length)
    if (w(a) <= maxW && w(b) <= maxW && (!best || m < best.m)) best = { m, l: [a, b] }
  }
  return best ? best.l : lines
}
async function caption(text, kind, file) {
  const hook = kind === 'hook'
  const size = hook ? 78 : 64
  const lines = wrap(text, size, 900)
  const lh = size * 1.16
  const blockH = lines.length * lh
  const top = 250 - blockH / 2 // centered in the 90..420 band
  const tspans = lines.map((l, i) => `<text x="${CW / 2}" y="${top + size * 0.92 + i * lh}" text-anchor="middle" font-family="Segoe UI" font-weight="800" font-size="${size}" fill="${hook ? '#ffffff' : '#eafff3'}">${esc(l)}</text>`).join('')
  const pill = hook ? '' : `<rect x="${CW / 2 - 34}" y="${top - 34}" width="68" height="8" rx="4" fill="#3ddc84"/>`
  return svgPng(`<svg width="${CW}" height="${CH}" xmlns="http://www.w3.org/2000/svg">${pill}${tspans}</svg>`, file)
}
async function endcard() {
  const icon = await sharp(ICON).resize(260, 260).composite([{ input: Buffer.from(`<svg width="260" height="260"><rect width="260" height="260" rx="58" fill="#fff"/></svg>`), blend: 'dest-in' }]).png().toBuffer()
  const base = await sharp(`${BUILD}/bg-plain.png`).composite([{ input: icon, top: 520, left: (CW - 260) / 2 }]).png().toBuffer()
  const text = `<svg width="${CW}" height="${CH}" xmlns="http://www.w3.org/2000/svg">
    <text x="${CW / 2}" y="930" text-anchor="middle" font-family="Segoe UI" font-weight="800" font-size="104" fill="#fff">MAXfitness</text>
    <text x="${CW / 2}" y="1020" text-anchor="middle" font-family="Segoe UI" font-weight="600" font-size="46" fill="#bfe8cf">Workouts · Food · AI coach</text>
    <rect x="${CW / 2 - 400}" y="1110" width="800" height="128" rx="64" fill="#3ddc84"/>
    <text x="${CW / 2}" y="1194" text-anchor="middle" font-family="Segoe UI" font-weight="800" font-size="54" fill="#07130d">Start free at mxftness.org</text>
  </svg>`
  await sharp(base).composite([{ input: Buffer.from(text) }]).png().toFile(`${BUILD}/end.png`)
}

await background(); await mask()
await svgPng(`<svg width="${CW}" height="${CH}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#173b2b"/><stop offset="1" stop-color="#07130d"/></linearGradient></defs><rect width="${CW}" height="${CH}" fill="url(#g)"/></svg>`, `${BUILD}/bg-plain.png`)
await endcard()

// ---- render ----
const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ADS)
for (const name of names) {
  const ad = ADS[name]
  // 1) phone track: cut + join the app segments
  const parts = ad.segments.map((s, i) => {
    const f = `${BUILD}/${name}_seg${i}.mp4`
    ff(['-ss', String(s.from), '-to', String(s.to), '-i', `clips/${s.clip}.mp4`, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-an', f])
    return f
  })
  const phone = `${BUILD}/${name}_phone.mp4`
  if (parts.length === 1) fs.copyFileSync(parts[0], phone)
  else {
    // short crossfades between segments
    const durs = ad.segments.map((s) => s.to - s.from); const X = 0.25
    let chain = ''; let prev = '[0:v]'; let off = 0
    for (let i = 1; i < parts.length; i++) {
      off += durs[i - 1] - X
      const out = i === parts.length - 1 ? '[v]' : `[x${i}]`
      chain += `${prev}[${i}:v]xfade=transition=fade:duration=${X}:offset=${off.toFixed(3)}${out};`
      prev = out
    }
    ff([...parts.flatMap((p) => ['-i', p]), '-filter_complex', chain.slice(0, -1), '-map', '[v]', '-c:v', 'libx264', '-crf', '14', phone])
  }
  const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', phone]).toString())

  // 2) caption layers
  const caps = []
  for (const [i, c] of ad.captions.entries()) caps.push({ file: await caption(c[2], c[3], `${BUILD}/${name}_cap${i}.png`), from: c[0], to: Math.min(c[1], dur) })

  // 3) composite: bg + masked phone + captions, then append end card
  const inputs = ['-loop', '1', '-t', String(dur), '-i', `${BUILD}/bg.png`, '-i', phone, '-loop', '1', '-t', String(dur), '-i', `${BUILD}/mask.png`]
  caps.forEach((c) => inputs.push('-loop', '1', '-t', String(dur), '-i', c.file))
  let fc = `[1:v]scale=${PW}:${PH}:flags=lanczos,format=rgba[ph];[2:v]format=gray[mk];[ph][mk]alphamerge[phm];[0:v][phm]overlay=${PX}:${PY}[b0];`
  caps.forEach((c, i) => {
    const fi = 0.18
    fc += `[${3 + i}:v]format=rgba,fade=t=in:st=${c.from}:d=${fi}:alpha=1,fade=t=out:st=${Math.max(c.from, c.to - fi)}:d=${fi}:alpha=1[c${i}];[b${i}][c${i}]overlay=0:0:enable='between(t,${c.from},${c.to})'[b${i + 1}];`
  })
  const body = `${BUILD}/${name}_body.mp4`
  ff([...inputs, '-filter_complex', fc.slice(0, -1).replace(new RegExp(`\\[b${caps.length}\\]$`), '[out]'), '-map', '[out]', '-r', '30', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', body])
  const end = `${BUILD}/end_${name}.mp4`
  ff(['-loop', '1', '-t', String(END), '-i', `${BUILD}/end.png`, '-vf', `fade=t=in:st=0:d=0.3,format=yuv420p`, '-r', '30', '-c:v', 'libx264', '-crf', '17', end])
  const final = `${OUT}/${name}.mp4`
  // Silent AAC track: some platforms reject video-only uploads. Add a trending sound in the app when posting.
  ff(['-i', body, '-i', end, '-f', 'lavfi', '-t', String(dur + END), '-i', 'anullsrc=r=44100:cl=stereo',
    '-filter_complex', `[0:v][1:v]xfade=transition=fade:duration=0.3:offset=${(dur - 0.3).toFixed(3)}[v]`,
    '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', final])
  console.log(`${name}: ${(dur + END - 0.3).toFixed(1)}s -> ${final}`)
}
