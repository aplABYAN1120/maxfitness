import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from './ui'

interface Props {
  slug: 'terms' | 'privacy'
  onBack: () => void
}

const TITLES: Record<Props['slug'], string> = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
}

// Tiny markdown renderer — handles the subset we actually use in legal docs.
// Order matters: heading lines before paragraphs, lists before paragraphs.
function renderMarkdown(md: string): React.ReactNode[] {
  const out: React.ReactNode[] = []
  const lines = md.split('\n')
  let i = 0
  let key = 0
  const nextKey = () => `md-${key++}`

  function renderInline(text: string): React.ReactNode[] {
    const nodes: React.ReactNode[] = []
    // Process **bold**, *italic*, and [text](url) links.
    let remaining = text
    const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\))/
    while (true) {
      const m = remaining.match(re)
      if (!m) {
        if (remaining) nodes.push(remaining)
        break
      }
      const before = remaining.slice(0, m.index!)
      if (before) nodes.push(before)
      if (m[2]) nodes.push(<strong key={nextKey()}>{m[2]}</strong>)
      else if (m[3]) nodes.push(<em key={nextKey()}>{m[3]}</em>)
      else if (m[4] && m[5]) {
        nodes.push(
          <a key={nextKey()} href={m[5]} target="_blank" rel="noreferrer">
            {m[4]}
          </a>,
        )
      }
      remaining = remaining.slice((m.index ?? 0) + m[0].length)
    }
    return nodes
  }

  while (i < lines.length) {
    const line = lines[i]

    if (line.startsWith('# ')) {
      out.push(<h1 key={nextKey()}>{renderInline(line.slice(2))}</h1>)
      i++
    } else if (line.startsWith('## ')) {
      out.push(<h2 key={nextKey()}>{renderInline(line.slice(3))}</h2>)
      i++
    } else if (line.startsWith('### ')) {
      out.push(<h3 key={nextKey()}>{renderInline(line.slice(4))}</h3>)
      i++
    } else if (line.match(/^[-*]\s/)) {
      // Collect consecutive list items
      const items: React.ReactNode[] = []
      while (i < lines.length && lines[i].match(/^[-*]\s/)) {
        items.push(<li key={nextKey()}>{renderInline(lines[i].replace(/^[-*]\s/, ''))}</li>)
        i++
      }
      out.push(<ul key={nextKey()}>{items}</ul>)
    } else if (line.trim() === '') {
      i++
    } else {
      // Paragraph — collect until blank line or new block
      const para: string[] = [line]
      i++
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !lines[i].startsWith('#') &&
        !lines[i].match(/^[-*]\s/)
      ) {
        para.push(lines[i])
        i++
      }
      out.push(<p key={nextKey()}>{renderInline(para.join(' '))}</p>)
    }
  }
  return out
}

export function LegalPage({ slug, onBack }: Props) {
  const [content, setContent] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/legal/${slug}.md`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`Could not load ${slug}.md (${r.status})`)
        return r.text()
      })
      .then((text) => {
        if (!cancelled) setContent(text)
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Load failed.')
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  return (
    <div className="legal">
      <header className="legal__nav">
        <Button variant="ghost" onClick={onBack}>← Back</Button>
        <div className="login__brand">
          <span className="nav__brand-mark">MAX</span>
          <span className="nav__brand-rest">fitness</span>
        </div>
      </header>
      <motion.article
        className="legal__article"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {error ? (
          <>
            <h1>{TITLES[slug]}</h1>
            <p className="muted">Failed to load. {error}</p>
            <Button variant="ghost" onClick={() => location.reload()}>Reload</Button>
          </>
        ) : content ? (
          renderMarkdown(content)
        ) : (
          <p className="muted">Loading…</p>
        )}
      </motion.article>
    </div>
  )
}
