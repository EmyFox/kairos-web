import { useEffect } from 'react'

function isTypingTarget(target) {
  return Boolean(target && (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  ))
}

export default function useHotkeys(handlers) {
  useEffect(() => {
    const onKeyDown = (event) => {
      const primary = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()
      const typing = isTypingTarget(event.target)

      let action = null
      if (primary && !event.shiftKey && key === 'k') action = handlers.commandPalette
      else if (primary && !event.shiftKey && event.key === '\\') action = handlers.toggleSidebar
      else if (primary && event.shiftKey && key === 'p') action = handlers.toggleTracking
      else if (primary && event.shiftKey && key === 'n') action = handlers.quickPending
      else if (!primary && !event.altKey && !event.shiftKey && event.key === 'Escape') action = handlers.escape
      else if (!typing && !primary && !event.altKey && !event.shiftKey && event.key === 'ArrowLeft') action = handlers.previous
      else if (!typing && !primary && !event.altKey && !event.shiftKey && event.key === 'ArrowRight') action = handlers.next

      if (!action || (typing && !primary && event.key !== 'Escape')) return
      event.preventDefault()
      action(event)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handlers])
}

