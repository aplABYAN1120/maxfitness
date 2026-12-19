import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { answerConfirm, useConfirmRequest } from '../lib/confirm'
import { Button } from './ui'

/** Renders whatever askConfirm() is currently asking. Mount once, near the app root. */
export function ConfirmDialog() {
  const req = useConfirmRequest()
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!req) return
    // Focus the safe choice so Enter never destroys data by accident.
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') answerConfirm(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req])

  return (
    <AnimatePresence>
      {req && (
        <motion.div
          key="confirm"
          className="confirm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div className="confirm__scrim" onClick={() => answerConfirm(false)} />
          <motion.div
            className="confirm__box"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={req.body ? 'confirm-body' : undefined}
            initial={{ y: 16, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 16, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <h2 id="confirm-title">{req.title}</h2>
            {req.body && <p id="confirm-body">{req.body}</p>}
            <div className="confirm__actions">
              <Button ref={cancelRef} variant="ghost" onClick={() => answerConfirm(false)}>
                {req.cancelLabel ?? 'Cancel'}
              </Button>
              <Button variant={req.danger ? 'danger' : 'primary'} onClick={() => answerConfirm(true)}>
                {req.confirmLabel ?? 'OK'}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
