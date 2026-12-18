// Generates the website / PWA icons in the MAXfitness brand (deep green + cream),
// matching the Android launcher icon from scripts/gen-android-assets.mjs.
// Run: node scripts/gen-icons.mjs
//
// Outputs:
//   public/icon-source.svg        — 1024px master (full mark)
//   public/favicon.svg            — browser tab icon (bold "M", readable at 16px)
//   public/icons/icon-192.png     — Android home screen
//   public/icons/icon-512.png     — Android home screen, large / splash
//   public/icons/icon-maskable-512.png — adaptive icon, mark inside the safe zone
//   public/icons/apple-touch-icon.png  — iOS home screen (180, opaque; iOS rounds it)
//   public/icons/favicon-32.png, favicon-16.png

import sharp from 'sharp'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC = join(ROOT, 'public')
const OUT = join(PUBLIC, 'icons')

const GREEN = '#1f5c40'
const GREEN_D = '#163f2c'
const CREAM = '#f4f7f1'
const SUB = '#b9cdbf'
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif"

const defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GREEN}"/><stop offset="1" stop-color="${GREEN_D}"/></linearGradient></defs>`

// Full mark: "MAX" over a bar and "FITNESS" (same as the Android icon).
function mark(scale) {
  return `<g transform="translate(512,512) scale(${scale})" text-anchor="middle">
    <text y="60" font-family="${FONT}" font-weight="800" font-size="330" letter-spacing="-2" fill="${CREAM}">MAX</text>
    <rect x="-200" y="125" width="400" height="16" rx="8" fill="${CREAM}" opacity="0.9"/>
    <text y="250" font-family="${FONT}" font-weight="600" font-size="104" letter-spacing="10" fill="${SUB}">FITNESS</text>
  </g>`
}

const square = (inner, radius = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${defs}<rect width="1024" height="1024" rx="${radius}" fill="url(#g)"/>${inner}</svg>`

// Small sizes: a single bold "M" — the full wordmark is unreadable below ~48px.
const monogram = (radius) =>
  square(`<text x="512" y="738" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="660" fill="${CREAM}">M</text>`, radius)

const fullSvg = square(mark(0.78))
const maskableSvg = square(mark(0.6)) // ~80% safe zone circle
const roundedSvg = square(mark(0.78), 200) // browsers/launchers that don't mask
const faviconSvg = monogram(220)

async function png(svg, size, file) {
  await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toFile(join(OUT, file))
  console.log(`✓ ${file} (${size}x${size})`)
}

async function main() {
  await mkdir(OUT, { recursive: true })
  await writeFile(join(PUBLIC, 'icon-source.svg'), fullSvg + '\n')
  await writeFile(join(PUBLIC, 'favicon.svg'), faviconSvg + '\n')
  console.log('✓ icon-source.svg, favicon.svg')

  await png(roundedSvg, 192, 'icon-192.png')
  await png(roundedSvg, 512, 'icon-512.png')
  await png(maskableSvg, 512, 'icon-maskable-512.png')
  await png(fullSvg, 180, 'apple-touch-icon.png')
  await png(faviconSvg, 32, 'favicon-32.png')
  await png(faviconSvg, 16, 'favicon-16.png')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
