import { useEffect, useMemo, useRef, useState } from 'react'
import { useMentionable } from '../lib/useMentionable'
import Textarea from './ui/textarea'

/** Extrae @consulta justo antes del caret (o null). */
function queryBeforeCaret(value, caret) {
  const before = value.slice(0, caret)
  const match = before.match(/(^|[\s>(])@([A-Za-z0-9._-]{0,64})$/)
  return match ? { query: match[2], start: caret - match[2].length - 1 } : null
}

/**
 * Textarea con autocompletado de @menciones (↑↓/Enter/Escape/clic).
 * Misma apariencia que Textarea; el resto de props se heredan.
 */
export default function MentionTextarea({ value, onChange, ...props }) {
  const users = useMentionable()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [match, setMatch] = useState(null)
  const boxRef = useRef(null)

  const options = useMemo(() => {
    if (!match) return []
    const q = match.query.toLowerCase()
    return users
      .filter((u) => u.username.toLowerCase().startsWith(q))
      .slice(0, 6)
  }, [users, match])

  useEffect(() => {
    setActive(0)
  }, [match?.query])

  useEffect(() => {
    if (match && options.length === 0) setOpen(false)
  }, [match, options.length])

  const complete = (username, textarea) => {
    if (!match || !textarea) return
    const end = textarea.selectionStart
    const next = `${value.slice(0, match.start)}@${username} ${value.slice(end)}`
    onChange?.({ target: { value: next } })
    setOpen(false)
    setMatch(null)
    window.requestAnimationFrame(() => {
      const pos = match.start + username.length + 2
      textarea.focus()
      textarea.setSelectionRange(pos, pos)
    })
  }

  return (
    <div ref={boxRef} className="relative">
      <Textarea
        {...props}
        value={value}
        onChange={(event) => {
          onChange?.(event)
          const found = queryBeforeCaret(event.target.value, event.target.selectionStart)
          setMatch(found)
          setOpen(Boolean(found))
        }}
        onKeyDown={(event) => {
          if (!open || options.length === 0) { props.onKeyDown?.(event); return }
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((i) => (i + 1) % options.length)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((i) => (i - 1 + options.length) % options.length)
          } else if (event.key === 'Enter' || event.key === 'Tab') {
            event.preventDefault()
            complete(options[active].username, event.target)
          } else if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            setOpen(false)
            setMatch(null)
          } else { props.onKeyDown?.(event) }
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
      />
      {open && options.length > 0 && (
        <div
          role="listbox"
          aria-label="Mencionar usuario"
          className="absolute inset-x-0 bottom-full z-30 mb-1 overflow-hidden rounded-xl border border-line bg-surface shadow-popover dark:border-line-dark dark:bg-surface-dark"
        >
          {options.map((u, i) => (
            <button
              key={u.username}
              type="button"
              role="option"
              aria-selected={i === active}
              onMouseDown={(event) => {
                event.preventDefault()
                complete(u.username, boxRef.current?.querySelector('textarea'))
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors ${
                i === active ? 'bg-surface2 dark:bg-surface2-dark' : ''
              }`}
            >
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-100 to-brand-200 text-xs font-extrabold text-brand-800 dark:from-brand-800 dark:to-brand-900 dark:text-brand-200">
                {u.username.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-bold text-ink dark:text-ink-dark">@{u.username}</span>
                <span className="block text-[11px] text-ink/45 dark:text-ink-dark/45">{u.role}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
