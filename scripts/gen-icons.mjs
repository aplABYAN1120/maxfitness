// Generates all PWA icons + iOS-specific assets from public/icon-source.svg.
// Run: node scripts/gen-icons.mjs
//
// Outputs to public/icons/:
//   icon-192.png        — Android home screen
//   icon-512.png        — Android home screen, large
//   icon-maskable-512.png — same as 512 but with safe zone for Android adaptive icons
//   apple-touch-icon.png — iOS home screen (180x180)
//   favicon-32.png
//   favicon-16.png

import sharp from 'sharp'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SOURCE = join(ROOT, 'public', 'icon-source.svg')
const OUT = join(ROOT, 'public', 'icons')

const SIZES = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'favicon-32.png', size: 32 },
  { name: 'favicon-16.png', size: 16 },
]

async function main() {
  await mkdir(OUT, { recursive: true })
  const svg = await readFile(SOURCE)

  for (const { name, size } of SIZES) {
    await sharp(svg, { density: 384 })
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toFile(join(OUT, name))
    console.log(`✓ ${name} (${size}x${size})`)
  }

  // Maskable icon: shrink content to 80% center for Android safe zone padding.
  const maskableSize = 512
  const innerSize = Math.round(maskableSize * 0.8)
  const inner = await sharp(svg, { density: 384 })
    .resize(innerSize, innerSize)
    .png()
    .toBuffer()

  await sharp({
    create: {
      width: maskableSize,
      height: maskableSize,
      channels: 4,
      background: { r: 17, g: 20, b: 26, alpha: 1 }, // #11141a, app surface dark
    },
  })
    .composite([
      {
        input: inner,
        top: Math.round((maskableSize - innerSize) / 2),
        left: Math.round((maskableSize - innerSize) / 2),
      },
    ])
    .png({ compressionLevel: 9 })
    .toFile(join(OUT, 'icon-maskable-512.png'))
  console.log(`✓ icon-maskable-512.png (${maskableSize}x${maskableSize}, 80% safe zone)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
