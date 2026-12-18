import {
  motion,
  useReducedMotion,
  type HTMLMotionProps,
  type Variants,
} from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'

// Chalkline motion: soft, short, never bouncy. House curve ~200ms ease-out,
// entrances rise 8px + fade, exits are ~140ms fade-only (no movement).
const CHALKLINE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]

export const sectionVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: CHALKLINE_EASE, staggerChildren: 0.04 },
  },
  exit: { opacity: 0, transition: { duration: 0.14, ease: CHALKLINE_EASE } },
}

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2, ease: CHALKLINE_EASE } },
}

/**
 * Wraps a Variants object so that, when the user prefers reduced motion, every
 * variant collapses to an opacity-only transition (no rise/slide/scale).
 * Usage: `const variants = useReducedMotionVariants(sectionVariants)`.
 */
function useReducedMotionVariants(variants: Variants): Variants {
  const prefersReducedMotion = useReducedMotion()
  if (!prefersReducedMotion) return variants

  const reduced: Variants = {}
  for (const [key, def] of Object.entries(variants)) {
    if (typeof def === 'function') {
      reduced[key] = def
      continue
    }
    const opacity = (def as Record<string, unknown>)?.opacity
    reduced[key] = {
      opacity: typeof opacity === 'number' ? opacity : 1,
      transition: { duration: 0.15 },
    }
  }
  return reduced
}

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <motion.header className="section-header" variants={itemVariants}>
      <div>
        <h2>{title}</h2>
        {subtitle ? <p className="section-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="section-actions">{actions}</div> : null}
    </motion.header>
  )
}

export function Card({
  children,
  className = '',
  ...rest
}: HTMLMotionProps<'div'> & { children: ReactNode; className?: string }) {
  return (
    <motion.div className={`card ${className}`.trim()} variants={itemVariants} {...rest}>
      {children}
    </motion.div>
  )
}

// Matches an optional non-numeric prefix, a leading number (with optional
// thousands separators / decimal), and whatever trails it.
const LEADING_NUMBER_RE = /^([^\d]*)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/

type ParsedNumber = {
  prefix: string
  number: number
  decimals: number
  grouped: boolean
  suffix: string
}

function parseLeadingNumber(raw: string): ParsedNumber | null {
  const match = LEADING_NUMBER_RE.exec(raw)
  if (!match) return null
  const [, prefix, numStr, suffix] = match
  const number = parseFloat(numStr.replace(/,/g, ''))
  if (Number.isNaN(number)) return null
  const decimalMatch = numStr.match(/\.(\d+)$/)
  return {
    prefix,
    number,
    decimals: decimalMatch ? decimalMatch[1].length : 0,
    grouped: numStr.includes(','),
    suffix,
  }
}

function formatNumber(value: number, decimals: number, grouped: boolean): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: grouped,
  })
}

/** Animates the leading numeric portion of `value` from 0 up to its final
 * value on mount, preserving any non-numeric prefix/suffix. Renders
 * non-numeric values unchanged, and skips the animation under
 * prefers-reduced-motion. */
function CountUpValue({ value }: { value: ReactNode }) {
  const prefersReducedMotion = useReducedMotion()
  const isAnimatable = typeof value === 'string' || typeof value === 'number'
  const parsed = isAnimatable ? parseLeadingNumber(String(value)) : null

  // requestAnimationFrame is suspended while the document is hidden, so a figure
  // mounted in a background tab would otherwise sit at 0 indefinitely. The count
  // is decoration; the number is the content.
  const documentHidden = typeof document !== 'undefined' && document.hidden
  const shouldAnimate = Boolean(parsed) && !prefersReducedMotion && !documentHidden

  const zeroed = parsed
    ? `${parsed.prefix}${formatNumber(0, parsed.decimals, parsed.grouped)}${parsed.suffix}`
    : null

  // `progress` holds the interpolated string mid-count and null the rest of the
  // time, so the final figure renders straight from props and can never be left
  // stranded at a stale value.
  const [progress, setProgress] = useState<string | null>(shouldAnimate ? zeroed : null)
  const [countingFor, setCountingFor] = useState<ReactNode>(value)

  // Render-phase adjustment rather than an effect: restarting the count belongs
  // in the render that observed the new value, not a frame later.
  if (countingFor !== value) {
    setCountingFor(value)
    setProgress(shouldAnimate ? zeroed : null)
  }

  useEffect(() => {
    if (!shouldAnimate || !parsed) return

    const { prefix, number, decimals, grouped, suffix } = parsed
    const duration = 700
    const start = performance.now()
    let raf = 0

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      if (t < 1) {
        const eased = 1 - Math.pow(1 - t, 3)
        setProgress(`${prefix}${formatNumber(number * eased, decimals, grouped)}${suffix}`)
        raf = requestAnimationFrame(tick)
      } else {
        setProgress(null)
      }
    }
    raf = requestAnimationFrame(tick)

    // If the tab goes hidden mid-count, settle on the final figure rather than
    // resuming a stale animation whenever the user comes back.
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf)
        setProgress(null)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisibility)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return <>{progress ?? value}</>
}

export function StatCard({
  label,
  value,
  hint,
  accent = 'accent',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  accent?: 'accent' | 'lime' | 'cyan' | 'amber' | 'rose'
}) {
  return (
    <motion.div className={`stat stat--${accent}`} variants={itemVariants}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">
        <CountUpValue value={value} />
      </span>
      {hint ? <span className="stat__hint">{hint}</span> : null}
    </motion.div>
  )
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  )
}

export function Pill({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'accent' | 'lime' | 'cyan' | 'amber' | 'rose'
}) {
  return <span className={`pill pill--${tone}`}>{children}</span>
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <motion.div className="empty" variants={itemVariants}>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div className="empty__action">{action}</div> : null}
    </motion.div>
  )
}

export function Button({
  variant = 'primary',
  children,
  className = '',
  ...rest
}: HTMLMotionProps<'button'> & {
  variant?: 'primary' | 'ghost' | 'danger'
  children: ReactNode
  className?: string
}) {
  return (
    <motion.button
      type="button"
      className={`btn btn--${variant} ${className}`.trim()}
      whileTap={{ scale: 0.98 }}
      {...rest}
    >
      {children}
    </motion.button>
  )
}

/** Fades + rises 8px into place the first time it scrolls into view. */
export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  const variants = useReducedMotionVariants({
    hidden: { opacity: 0, y: 8 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.2, ease: CHALKLINE_EASE, delay },
    },
  })

  return (
    <motion.div
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
    >
      {children}
    </motion.div>
  )
}
