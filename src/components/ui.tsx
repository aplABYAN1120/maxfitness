import { motion, type HTMLMotionProps, type Variants } from 'framer-motion'
import type { ReactNode } from 'react'

export const sectionVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1], staggerChildren: 0.05 },
  },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2 } },
}

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 24 } },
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
      <span className="stat__value">{value}</span>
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
  hint?: string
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
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      {...rest}
    >
      {children}
    </motion.button>
  )
}
