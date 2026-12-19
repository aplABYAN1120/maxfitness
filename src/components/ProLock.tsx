// Shows Pro-only content blurred behind an unlock card for free users. Pro (or unknown) renders as-is.
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { openUpgrade, useProState } from '../lib/pro'

interface Props {
  title: string
  body: string
  reason: string
  children: ReactNode
}

export function ProLock({ title, body, reason, children }: Props) {
  const state = useProState()
  if (state !== 'free') return <>{children}</>
  return (
    <div className="pro-lock">
      <div className="pro-lock__content" aria-hidden="true" inert>
        {children}
      </div>
      <div className="pro-lock__card">
        <span className="pro-lock__icon"><Icon name="lock" size={20} /></span>
        <h3>{title}</h3>
        <p>{body}</p>
        <button type="button" className="btn btn--primary" onClick={() => openUpgrade(reason)}>
          Unlock with Pro
        </button>
      </div>
    </div>
  )
}
