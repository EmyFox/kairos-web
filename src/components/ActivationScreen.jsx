import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Eye, EyeOff, KeyRound, LoaderCircle } from 'lucide-react'
import { activateAccount } from '../api'
import BrandMark from './ui/BrandMark'
import Button from './ui/button'
import Input from './ui/input'

export default function ActivationScreen() {
  const { token = '' } = useParams()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(null)

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    setError(null)
    if (password.length < 10) {
      setError('La contraseña debe tener al menos 10 caracteres.')
      return
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    try {
      const result = await activateAccount(token, password)
      setDone(result?.username || 'tu cuenta')
    } catch (activationError) {
      setError(activationError?.message || 'No se pudo activar la cuenta.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8 dark:bg-canvas-dark">
      <section className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-popover dark:border-line-dark dark:bg-surface-dark sm:p-8">
        <div className="flex items-center gap-3">
          <BrandMark size="md" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300">Kairos</p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">Activa tu cuenta</h1>
          </div>
        </div>

        {done ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">Cuenta activada</p>
                <p className="mt-1 leading-relaxed">La cuenta <strong>{done}</strong> ya tiene contraseña y está lista para usarse.</p>
              </div>
            </div>
            <Button asChild className="w-full">
              <Link to="/">Ir a iniciar sesión</Link>
            </Button>
          </div>
        ) : (
          <>
            <p className="mt-4 text-sm leading-relaxed text-ink/60 dark:text-ink-dark/60">
              Crea tu contraseña para activar tu cuenta de equipo. El enlace es de un solo uso y vence en 7 días.
            </p>
            <form onSubmit={submit} className="mt-5 space-y-3">
              {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
              <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
                Nueva contraseña
                <div className="relative mt-1">
                  <Input type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" placeholder="Mínimo 10 caracteres" className="h-11 pr-11" />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink/40 hover:bg-surface2 dark:text-ink-dark/40 dark:hover:bg-surface2-dark">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
              <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
                Confirmar contraseña
                <Input type={showPassword ? 'text' : 'password'} value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" placeholder="Repite la contraseña" className="mt-1 h-11" />
              </label>
              <Button type="submit" className="mt-2 w-full" disabled={busy || !password || !confirm}>
                {busy ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <KeyRound className="h-4 w-4" />}
                Activar cuenta
              </Button>
            </form>
            <p className="mt-4 text-center text-xs font-semibold text-ink/45 dark:text-ink-dark/45">
              <Link to="/" className="text-brand-700 hover:underline dark:text-brand-300">Volver al inicio de sesión</Link>
            </p>
          </>
        )}
      </section>
    </main>
  )
}
