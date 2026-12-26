import { Fragment, useMemo } from 'react'
import { isKnownUser, useMentionable } from '../lib/useMentionable'

const MENTION_RE = /(^|[\s>(])@([A-Za-z0-9._-]{3,64})/g

/** Texto con @menciones válidas resaltadas estilo Notion. */
export default function MentionText({ text, className }) {
  const users = useMentionable()
  const parts = useMemo(() => {
    const out = []
    let last = 0
    let m
    MENTION_RE.lastIndex = 0
    while ((m = MENTION_RE.exec(text || '')) !== null) {
      if (m.index > last) out.push(text.slice(last, m.index))
      const name = m[2]
      if (isKnownUser(users, name)) {
        out.push(m[1])
        out.push({ mention: name })
      } else {
        out.push(m[0])
      }
      last = m.index + m[0].length
    }
    if (last < (text || '').length) out.push((text || '').slice(last))
    return out
  }, [text, users])

  return (
    <p className={className}>
      {parts.map((part, i) =>
        typeof part === 'string' ? (
          <Fragment key={i}>{part}</Fragment>
        ) : (
          <span
            key={i}
            className="rounded-md bg-brand-100 px-1 py-px font-semibold text-brand-800 dark:bg-brand-900/50 dark:text-brand-200"
          >
            @{part.mention}
          </span>
        )
      )}
    </p>
  )
}
