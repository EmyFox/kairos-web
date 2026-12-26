import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react'
import { readTocMinimized, writeTocMinimized } from './lib/tocState'

const TocChromeContext = createContext(null)

/**
 * Estado compartido del índice "En esta página": el HUD lo abre/cierra y el
 * shell reserva espacio para que la vista previa se estire o ajuste.
 */
export function TocChromeProvider({ courseId, children, rail = null }) {
  const [minimized, setMinimized] = useState(() => readTocMinimized(courseId))

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('toc-expanded', !minimized)
    return () => document.documentElement.classList.remove('toc-expanded')
  }, [minimized])

  useLayoutEffect(() => {
    writeTocMinimized(courseId, minimized)
  }, [courseId, minimized])

  const value = useMemo(() => ({ minimized, setMinimized, rail }), [minimized, rail])
  return <TocChromeContext.Provider value={value}>{children}</TocChromeContext.Provider>
}

export function useTocChrome() {
  return useContext(TocChromeContext)
}
