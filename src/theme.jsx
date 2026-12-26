import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext({
  theme: 'light',
  toggle: () => {},
  contentTheme: false,
  toggleContentTheme: () => {},
})

export function useTheme() {
  return useContext(ThemeContext)
}

function initialTheme() {
  if (typeof window === 'undefined') return 'light'
  const stored = window.localStorage.getItem('cv-theme')
  if (stored === 'light' || stored === 'dark') return stored
  const hour = new Date().getHours()
  const isNight = hour >= 20 || hour < 6
  if (isNight) return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function initialContentTheme() {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem('cv-content-theme') === 'on'
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme)
  // El contenido es independiente y arranca en claro (se respeta lo guardado).
  const [contentTheme, setContentTheme] = useState(initialContentTheme)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    window.localStorage.setItem('cv-theme', theme)
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('content-theme', contentTheme)
    window.localStorage.setItem('cv-content-theme', contentTheme ? 'on' : 'off')
  }, [contentTheme])

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
        contentTheme,
        toggleContentTheme: () => setContentTheme((v) => !v),
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}