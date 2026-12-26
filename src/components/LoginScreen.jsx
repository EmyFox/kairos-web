import { useEffect, useState } from 'react'
import { Eye, EyeOff, LockKeyhole, LogIn, Moon, Sun, UserRound } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { APP_NAME } from '../brand'
import { useAuth } from '../auth'
import { useTheme } from '../theme'
import { EASE_OUT } from '../lib/motion'
import BrandLogo from './ui/BrandLogo'
import BrandMark from './ui/BrandMark'
import Button from './ui/button'
import LightSweep from './ui/LightSweep'

export default function LoginScreen() {
  const reduced = useReducedMotion()
  const { login, notice } = useAuth()
  const { theme, toggle } = useTheme()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [revealed, setRevealed] = useState(false)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setRevealed(true), reduced ? 0 : 900)
    return () => window.clearTimeout(timer)
  }, [reduced])

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await login(username, password, {
        beforeRefresh: async () => {
          setLeaving(true)
          if (!reduced) await new Promise((resolve) => window.setTimeout(resolve, 460))
        },
      })
    } catch (loginError) {
      setLeaving(false)
      setError(loginError.status === 401 ? 'Usuario o contraseña incorrectos' : String(loginError.message || loginError))
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-4 py-8 dark:bg-canvas-dark">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <LightSweep className="absolute inset-0 h-full w-full" />
      </div>
      {/* Viñeta neutra para que la tarjeta destaque sobre el muro */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25 dark:from-black/40 dark:via-transparent dark:to-black/60" />

      <AnimatePresence>
        {revealed && <motion.button initial={reduced ? undefined : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} type="button" onClick={toggle} aria-label="Cambiar tema" className="absolute right-5 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-white/35 bg-black/20 text-white shadow-sm backdrop-blur-[2px] transition hover:bg-black/30">{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</motion.button>}
      </AnimatePresence>

      <AnimatePresence>
        {revealed && (
          <motion.section initial={reduced ? undefined : { opacity: 0, y: 18, scale: 0.985 }} animate={{ opacity: leaving ? 0 : 1, x: leaving ? '28vw' : 0, y: 0, scale: leaving ? 0.985 : 1 }} transition={reduced ? { duration: 0 } : { duration: leaving ? 0.44 : 0.46, ease: EASE_OUT }} className="relative w-full max-w-md rounded-[28px] border border-white/60 bg-surface/82 p-7 shadow-[0_28px_90px_rgba(52,31,8,0.28)] backdrop-blur-[2px] dark:border-white/10 dark:bg-surface-dark/82 sm:p-9">
            <div className="flex flex-col items-center">
              <h1 className="sr-only">{APP_NAME}</h1>
              <BrandLogo size={64} />
              <BrandMark size="lg" animated className="mt-2" />
            </div>

            {notice && !error && <div role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">{notice}</div>}
            {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">{error}</div>}

            <form onSubmit={submit} className="mt-7 space-y-5">
              <div>
                <label htmlFor="username" className="mb-2 block text-sm font-bold text-ink dark:text-ink-dark">Usuario</label>
                <div className="relative"><UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-ink-dark/35" /><input id="username" name="username" autoComplete="username" autoFocus value={username} onChange={(event) => setUsername(event.target.value)} className="h-12 w-full rounded-xl border border-line bg-canvas/55 pl-10 pr-3 text-sm text-ink outline-none transition focus:border-brand-400 focus:bg-surface focus:ring-4 focus:ring-brand-400/12 dark:border-line-dark dark:bg-canvas-dark/35 dark:text-ink-dark dark:focus:bg-canvas-dark" /></div>
              </div>
              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-bold text-ink dark:text-ink-dark">Contraseña</label>
                <div className="relative"><LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-ink-dark/35" /><input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-xl border border-line bg-canvas/55 pl-10 pr-11 text-sm text-ink outline-none transition focus:border-brand-400 focus:bg-surface focus:ring-4 focus:ring-brand-400/12 dark:border-line-dark dark:bg-canvas-dark/35 dark:text-ink-dark dark:focus:bg-canvas-dark" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink/40 transition hover:bg-surface2 hover:text-ink dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
              </div>
              <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-[15px]" disabled={busy || leaving || !username.trim() || !password}><LogIn className="h-4 w-4" />{busy ? 'Entrando…' : 'Iniciar sesión'}</Button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  )
}
