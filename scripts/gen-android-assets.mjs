// Generates Android (and iOS, when ios/ exists) launcher icons, splash screens, and the Play Store icon
// in the current MAXfitness brand (deep green #1f5c40 + cream #f4f7f1 / #e9ece7).
// Run: node scripts/gen-android-assets.mjs   (then: npm run android:sync)
import sharp from 'sharp'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RES = join(ROOT, 'android', 'app', 'src', 'main', 'res')
const STORE = join(ROOT, 'store-assets')

const GREEN = '#1f5c40'
const GREEN_D = '#163f2c'
const CREAM = '#f4f7f1'
const PAPER = '#e9ece7'
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif"

// The mark: bold "MAX" over a short bar and "FITNESS". Drawn in a 1024 box;
// `scale` shrinks it toward the centre (adaptive icons need a 66% safe zone).
function mark(color, sub, scale = 1) {
  return `<g transform="translate(512,512) scale(${scale})" text-anchor="middle">
    <text y="60" font-family="${FONT}" font-weight="800" font-size="330" letter-spacing="-2" fill="${color}">MAX</text>
    <rect x="-200" y="125" width="400" height="16" rx="8" fill="${color}" opacity="0.9"/>
    <text y="250" font-family="${FONT}" font-weight="600" font-size="104" letter-spacing="10" fill="${sub}">FITNESS</text>
  </g>`
}
const svg = (inner, bg) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GREEN}"/><stop offset="1" stop-color="${GREEN_D}"/></linearGradient></defs>
  ${bg ?? ''}${inner}</svg>`)

// Full-bleed square (legacy icon + Play Store); round variant gets a circle.
const fullIcon = svg(mark(CREAM, '#b9cdbf', 0.78), `<rect width="1024" height="1024" fill="url(#g)"/>`)
const roundIcon = svg(mark(CREAM, '#b9cdbf', 0.7), `<circle cx="512" cy="512" r="512" fill="url(#g)"/>`)
// Adaptive foreground: transparent, mark inside the safe zone. Background = green colour.
const foreground = svg(mark(CREAM, '#b9cdbf', 0.56))

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }

async function png(src, w, h, out, bg) {
  let img = sharp(src, { density: 300 }).resize(w, h, { fit: 'contain', background: bg ?? { r: 0, g: 0, b: 0, alpha: 0 } })
  await img.png({ compressionLevel: 9 }).toFile(out)
}

async function main() {
  for (const [d, k] of Object.entries(DENSITIES)) {
    const dir = join(RES, `mipmap-${d}`)
    await mkdir(dir, { recursive: true })
    await png(fullIcon, 48 * k, 48 * k, join(dir, 'ic_launcher.png'))
    await png(roundIcon, 48 * k, 48 * k, join(dir, 'ic_launcher_round.png'))
    await png(foreground, 108 * k, 108 * k, join(dir, 'ic_launcher_foreground.png'))
  }
  await writeFile(
    join(RES, 'values', 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${GREEN}</color>\n</resources>\n`,
  )

  // Splash (pre-Android-12 devices): green mark centred on the app's paper colour.
  const splashMark = svg(mark(GREEN, "#4b5347", 0.62))
  const splashSizes = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] }
  const paper = { r: 0xe9, g: 0xec, b: 0xe7, alpha: 1 }
  for (const [d, [w, h]] of Object.entries(splashSizes)) {
    for (const [orient, W, H] of [['port', w, h], ['land', h, w]]) {
      const dir = join(RES, `drawable-${orient}-${d}`)
      await mkdir(dir, { recursive: true })
      const side = Math.round(Math.min(W, H) * 0.9)
      const logo = await sharp(splashMark, { density: 300 }).resize(side, side).png().toBuffer()
      await sharp({ create: { width: W, height: H, channels: 4, background: paper } })
        .composite([{ input: logo, gravity: 'center' }])
        .png({ compressionLevel: 9 })
        .toFile(join(dir, 'splash.png'))
    }
  }
  const logo = await sharp(splashMark, { density: 300 }).resize(432, 432).png().toBuffer()
  await sharp({ create: { width: 480, height: 480, channels: 4, background: paper } })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toFile(join(RES, 'drawable', 'splash.png'))

  // Play Store icon: 512x512, full-bleed, no transparency.
  await mkdir(STORE, { recursive: true })
  await sharp(fullIcon, { density: 300 }).resize(512, 512).flatten({ background: GREEN }).png().toFile(join(STORE, 'play-icon-512.png'))
  console.log('Android icons, splash, and store icon generated. PAPER', PAPER)

  // iOS (if the ios/ project exists): one 1024 opaque icon (Apple rejects alpha; iOS rounds the corners)
  // and the 2732² launch image Capacitor's storyboard uses (centred mark on paper, survives any crop).
  const IOS = join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets')
  try {
    await sharp(fullIcon, { density: 300 }).resize(1024, 1024).flatten({ background: GREEN }).removeAlpha().png()
      .toFile(join(IOS, 'AppIcon.appiconset', 'AppIcon-512@2x.png'))
    const iosLogo = await sharp(splashMark, { density: 300 }).resize(1100, 1100).png().toBuffer()
    const splash = await sharp({ create: { width: 2732, height: 2732, channels: 4, background: paper } })
      .composite([{ input: iosLogo, gravity: 'center' }]).png({ compressionLevel: 9 }).toBuffer()
    for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'])
      await writeFile(join(IOS, 'Splash.imageset', name), splash)
    console.log('iOS icon and launch images generated.')
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
