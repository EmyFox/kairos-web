import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowLeft, Copy, Eye, EyeOff, KeyRound, Link2, LogOut, RefreshCw, Search, ShieldCheck, UserCheck, UserPlus, Users, UserX } from 'lucide-react'
import { createActivationLink, createUser, listUserAudit, listUsers, resetUserPassword, revokeUserSessions, updateUser } from '../api'
import { useAuth } from '../auth'
import Button from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'

const ROLES = [
  { id: 'viewer', label: 'Visor', desc: 'Consulta materias y bitácoras' },
  { id: 'supervisor', label: 'Supervisor', desc: 'Comenta y modera revisiones' },
  { id: 'editor', label: 'Editor', desc: 'Gestiona fichas y producción' },
  { id: 'admin', label: 'Super admin', desc: 'Control total, incluidos usuarios' },
]
const ACTIONS = {
  'user.created': 'creó la cuenta',
  'user.updated': 'actualizó la cuenta',
  'user.password_reset': 'restableció la contraseña',
  'user.sessions_revoked': 'cerró las sesiones',
  'user.activation_link': 'generó enlace de activación',
  'user.activated': 'activó su cuenta',
}
const fieldClass = 'h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none transition-colors focus:border-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark'

function roleLabel(role) {
  return ROLES.find((item) => item.id === role)?.label || role
}

function formatDate(value, empty = 'Nunca') {
  return value ? new Date(value).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : empty
}

function makePassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
  const bytes = new Uint32Array(18)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join('')
}

export default function UsersAdmin() {
  const { can, user, logout } = useAuth()
  const [items, setItems] = useState([])
  const [audit, setAudit] = useState([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('viewer')
  const [editing, setEditing] = useState(null)
  const [editRole, setEditRole] = useState('viewer')
  const [newPassword, setNewPassword] = useState('')
  const [showCreatePassword, setShowCreatePassword] = useState(false)
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [activationLink, setActivationLink] = useState(null)
  const [linkBusy, setLinkBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(null)

  const reload = useCallback(async () => {
    const [users, events] = await Promise.all([listUsers(), listUserAudit()])
    setItems(users)
    setAudit(events)
  }, [])

  useEffect(() => {
    if (!can('user.manage')) return
    reload().catch((e) => setError(String(e.message || e)))
  }, [can, reload])

  const filtered = useMemo(() => items.filter((item) => {
    const needle = query.trim().toLowerCase()
    const matchesText = item.username.toLowerCase().includes(needle) || roleLabel(item.role).toLowerCase().includes(needle)
    const matchesStatus = status === 'all'
      || (status === 'active' ? item.active && !item.pending : status === 'pending' ? item.active && item.pending : !item.active)
    return matchesText && matchesStatus
  }), [items, query, status])

  const perform = async (action, message) => {
    if (busy) return
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await action()
      await reload()
      setDone(message)
    } catch (err) {
      setError(String(err.message || err))
      throw err
    } finally {
      setBusy(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    const cleanUsername = username.trim()
    const withoutPassword = password.length === 0
    try {
      await perform(
        () => createUser({ username: cleanUsername, password: withoutPassword ? null : password, role }),
        withoutPassword
          ? `Usuario “${cleanUsername}” creado sin contraseña; queda pendiente de activación.`
          : `Usuario “${cleanUsername}” creado.`
      )
      setUsername('')
      setPassword('')
      setRole('viewer')
    } catch { /* el aviso ya está visible */ }
  }

  const openEdit = (item) => {
    setEditing(item)
    setEditRole(item.role)
    setNewPassword('')
    setShowResetPassword(false)
    setActivationLink(null)
    setLinkBusy(false)
    setError(null)
  }

  const generateActivationLink = async () => {
    if (!editing || linkBusy) return
    setLinkBusy(true)
    setError(null)
    setDone(null)
    try {
      const result = await createActivationLink(editing.username)
      setActivationLink({ ...result, url: `${window.location.origin}${result.path}` })
      setDone(`Enlace de activación generado para “${editing.username}”.`)
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setLinkBusy(false)
    }
  }

  const copyActivationLink = async () => {
    if (!activationLink) return
    try {
      await navigator.clipboard.writeText(activationLink.url)
      setDone('Enlace de activación copiado al portapapeles.')
    } catch {
      setError('No se pudo copiar automáticamente; selecciona el enlace y cópialo manualmente.')
    }
  }

  const saveRole = async () => {
    try {
      await perform(() => updateUser(editing.username, { role: editRole }), `Rol de “${editing.username}” actualizado.`)
      setEditing(null)
    } catch { /* el diálogo conserva los datos */ }
  }

  const resetPassword = async () => {
    try {
      await perform(() => resetUserPassword(editing.username, newPassword), `Contraseña de “${editing.username}” restablecida; sus sesiones se cerraron.`)
      const isSelf = editing.username === user.username
      setEditing(null)
      if (isSelf) await logout()
    } catch { /* el diálogo conserva los datos */ }
  }

  const toggleActive = async (item) => {
    try {
      await perform(
        () => updateUser(item.username, { active: !item.active }),
        item.active ? `“${item.username}” fue desactivado.` : `“${item.username}” fue reactivado.`
      )
    } catch { /* el aviso ya está visible */ }
  }

  const closeSessions = async () => {
    try {
      await perform(() => revokeUserSessions(editing.username), `Se cerraron las sesiones de “${editing.username}”.`)
      setEditing(null)
    } catch { /* el diálogo conserva los datos */ }
  }

  if (!can('user.manage')) return <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-ink/55 dark:text-ink-dark/55">No tienes permisos para administrar usuarios.</div>

  const pendingCount = items.filter((item) => item.active && item.pending).length
  const activeCount = items.filter((item) => item.active && !item.pending).length
  const adminCount = items.filter((item) => item.active && item.role === 'admin').length

  return (
    <div className="min-h-screen bg-canvas dark:bg-canvas-dark">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md dark:border-line-dark dark:bg-surface-dark/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link to="/integracion" aria-label="Volver al catálogo" className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink/70 hover:bg-surface2 dark:border-line-dark dark:text-ink-dark/70 dark:hover:bg-surface2-dark"><ArrowLeft className="h-4 w-4" /></Link>
          <div><h1 className="font-bold text-ink dark:text-ink-dark">Gestión de usuarios</h1><p className="text-xs text-ink/45 dark:text-ink-dark/45">Accesos, roles y seguridad de UAX CV</p></div>
          <span className="ml-auto hidden rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 sm:block dark:bg-brand-950/35 dark:text-brand-300">Sesión: {user.username}</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {(error || done) && <div role="status" className={`rounded-xl border p-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300' : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-green-900 dark:bg-green/10 dark:text-green'}`}>{error || done}</div>}

        <div className="grid gap-3 sm:grid-cols-3">
          {[[Users, 'Usuarios', items.length, 'Cuentas registradas'], [UserCheck, 'Activos', activeCount, `${pendingCount} sin contraseña · ${items.filter((item) => !item.active).length} desactivados`], [ShieldCheck, 'Administradores', adminCount, 'Con acceso total']].map(([Icon, label, value, detail]) => <div key={label} className="rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/35 dark:text-brand-300"><Icon className="h-5 w-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-ink/40 dark:text-ink-dark/40">{label}</p><p className="text-2xl font-bold text-ink dark:text-ink-dark">{value}</p></div></div><p className="mt-2 text-xs text-ink/45 dark:text-ink-dark/45">{detail}</p></div>)}
        </div>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark">
          <div className="mb-4"><h2 className="flex items-center gap-2 text-lg font-bold text-ink dark:text-ink-dark"><UserPlus className="h-5 w-5 text-brand-500" /> Crear usuario</h2><p className="mt-1 text-sm text-ink/50 dark:text-ink-dark/50">La cuenta se crea activa. La contraseña es opcional: si la dejas vacía, la cuenta queda pendiente y no podrá iniciar sesión hasta asignarle una. Si se captura, debe tener al menos 10 caracteres.</p></div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 md:grid-cols-[1fr_1.2fr_auto]">
              <label className="text-xs font-semibold text-ink/60 dark:text-ink-dark/60">Usuario<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" placeholder="nombre.apellido" className={`${fieldClass} mt-1.5`} /></label>
              <label className="text-xs font-semibold text-ink/60 dark:text-ink-dark/60">Contraseña (opcional)<div className="relative mt-1.5"><input type={showCreatePassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Vacía = cuenta pendiente" className={`${fieldClass} pr-11`} /><button type="button" aria-label={showCreatePassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowCreatePassword((value) => !value)} className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg text-ink/40 hover:bg-surface2 dark:text-ink-dark/40 dark:hover:bg-surface2-dark">{showCreatePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div><Button className="mt-2" type="button" variant="outline" size="sm" onClick={() => { setPassword(makePassword()); setShowCreatePassword(true) }}>Generar segura</Button></label>
              <Button type="submit" className="self-end" disabled={busy || username.trim().length < 3 || (password.length > 0 && password.length < 10)}><UserPlus className="h-4 w-4" />Crear</Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">{ROLES.map((item) => <label key={item.id} className={`cursor-pointer rounded-xl border p-3 transition-colors ${role === item.id ? 'border-brand-400 bg-brand-50 dark:border-brand-600 dark:bg-brand-950/30' : 'border-line bg-canvas hover:border-brand-200 dark:border-line-dark dark:bg-canvas-dark'}`}><input type="radio" name="role" value={item.id} checked={role === item.id} onChange={() => setRole(item.id)} className="sr-only" /><span className="block text-sm font-bold text-ink dark:text-ink-dark">{item.label}</span><span className="mt-0.5 block text-xs leading-relaxed text-ink/45 dark:text-ink-dark/45">{item.desc}</span></label>)}</div>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm dark:border-line-dark dark:bg-surface-dark">
          <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-end dark:border-line-dark"><div className="flex-1"><h2 className="text-lg font-bold text-ink dark:text-ink-dark">Directorio</h2><p className="text-sm text-ink/45 dark:text-ink-dark/45">Cambiar un rol o desactivar una cuenta cierra todas sus sesiones.</p></div><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-ink-dark/35" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar usuario o rol" className={`${fieldClass} pl-9 sm:w-64`} /></div><select value={status} onChange={(e) => setStatus(e.target.value)} className={`${fieldClass} sm:w-40`}><option value="all">Todos</option><option value="active">Activos</option><option value="pending">Sin contraseña</option><option value="inactive">Desactivados</option></select></div>
          <div className="divide-y divide-line dark:divide-line-dark">{filtered.map((item) => <article key={item.id} className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1.2fr)_0.7fr_0.8fr_auto] sm:items-center sm:px-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="truncate font-bold text-ink dark:text-ink-dark">{item.username}</p>{item.username === user.username && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">Tú</span>}<span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${!item.active ? 'bg-surface2 text-ink/45 dark:bg-surface2-dark dark:text-ink-dark/45' : item.pending ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/35 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-green/10 dark:text-green'}`}>{!item.active ? 'Desactivado' : item.pending ? 'Sin contraseña' : 'Activo'}</span></div><p className="mt-1 text-xs text-ink/40 dark:text-ink-dark/40">Creado {formatDate(item.created_at)}{item.active && item.pending ? ' · Pendiente de asignar contraseña' : ''}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wide text-ink/35 dark:text-ink-dark/35">Rol</p><p className="mt-1 text-sm font-semibold text-ink/70 dark:text-ink-dark/70">{roleLabel(item.role)}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wide text-ink/35 dark:text-ink-dark/35">Último acceso</p><p className="mt-1 text-xs text-ink/55 dark:text-ink-dark/55">{formatDate(item.last_login_at)}</p><p className="mt-0.5 text-[11px] text-ink/35 dark:text-ink-dark/35">{item.session_count} sesión(es)</p></div><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" size="sm" onClick={() => openEdit(item)}>Gestionar</Button><Button variant="outline" size="sm" disabled={busy || item.username === user.username} onClick={() => toggleActive(item)}>{item.active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}{item.active ? 'Desactivar' : 'Activar'}</Button></div></article>)}{filtered.length === 0 && <p className="p-8 text-center text-sm text-ink/45 dark:text-ink-dark/45">No hay usuarios que coincidan con los filtros.</p>}</div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark"><h2 className="flex items-center gap-2 text-lg font-bold text-ink dark:text-ink-dark"><Activity className="h-5 w-5 text-brand-500" /> Actividad administrativa</h2><p className="mt-1 text-sm text-ink/45 dark:text-ink-dark/45">Registro de acciones sensibles; nunca guarda contraseñas.</p><div className="mt-4 divide-y divide-line dark:divide-line-dark">{audit.slice(0, 20).map((event) => <div key={event.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center"><p className="flex-1 text-ink/70 dark:text-ink-dark/70"><strong>{event.actor_username}</strong> {ACTIONS[event.action] || event.action} de <strong>{event.target_username}</strong>.</p><time className="text-xs text-ink/40 dark:text-ink-dark/40">{formatDate(event.created_at)}</time></div>)}{audit.length === 0 && <p className="py-5 text-sm text-ink/40 dark:text-ink-dark/40">Todavía no hay acciones registradas.</p>}</div></section>
      </main>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Gestionar {editing?.username}</DialogTitle><DialogDescription>Cambios de rol y contraseña se aplican inmediatamente y quedan auditados.</DialogDescription></DialogHeader>
          <div className="mt-5 space-y-5">
            <section><label className="text-xs font-bold uppercase tracking-wide text-ink/45 dark:text-ink-dark/45">Rol de acceso</label><select value={editRole} onChange={(e) => setEditRole(e.target.value)} className={`${fieldClass} mt-2`}>{ROLES.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.desc}</option>)}</select><Button className="mt-2" variant="outline" size="sm" disabled={busy || editRole === editing?.role} onClick={saveRole}><ShieldCheck className="h-4 w-4" />Guardar rol</Button></section>
            {editing?.pending && (
              <section className="border-t border-line pt-5 dark:border-line-dark">
                <h3 className="text-xs font-bold uppercase tracking-wide text-ink/45 dark:text-ink-dark/45">Enlace de activación</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink/55 dark:text-ink-dark/55">Genera un enlace de un solo uso para que la persona cree su propia contraseña. Vence en 7 días y es válido hasta activar la cuenta.</p>
                {activationLink && (
                  <div className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                    <div className="flex gap-2">
                      <input readOnly value={activationLink.url} onFocus={(event) => event.target.select()} aria-label="Enlace de activación" className={`${fieldClass} min-w-0 flex-1 font-mono text-[11px]`} />
                      <Button type="button" variant="outline" size="sm" onClick={copyActivationLink}><Copy className="h-3.5 w-3.5" />Copiar</Button>
                    </div>
                    <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">Vence: {formatDate(activationLink.expires_at)}</p>
                  </div>
                )}
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={generateActivationLink} disabled={linkBusy}>
                  {linkBusy ? <RefreshCw className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <Link2 className="h-3.5 w-3.5" />}
                  {activationLink ? 'Generar nuevo enlace' : 'Generar enlace de activación'}
                </Button>
              </section>
            )}
            <section className="border-t border-line pt-5 dark:border-line-dark"><label className="text-xs font-bold uppercase tracking-wide text-ink/45 dark:text-ink-dark/45">{editing?.pending ? 'Asignar contraseña directamente' : 'Nueva contraseña'}</label>{editing?.pending && <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Esta cuenta está pendiente de contraseña y todavía no puede iniciar sesión. Al asignarle una se habilitará su acceso.</p>}<div className="relative mt-2"><input type={showResetPassword ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" className={`${fieldClass} pr-11`} /><button type="button" aria-label={showResetPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowResetPassword((value) => !value)} className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg text-ink/40 hover:bg-surface2 dark:text-ink-dark/40 dark:hover:bg-surface2-dark">{showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div><Button className="mt-2 mr-2" type="button" variant="outline" size="sm" onClick={() => { setNewPassword(makePassword()); setShowResetPassword(true) }}>Generar segura</Button><Button className="mt-2" variant="outline" size="sm" disabled={busy || newPassword.length < 10} onClick={resetPassword}><KeyRound className="h-4 w-4" />{editing?.pending ? 'Asignar contraseña' : 'Restablecer y cerrar sesiones'}</Button>{editing?.username === user.username && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Si cambias tu propia contraseña, tendrás que iniciar sesión de nuevo.</p>}</section>
            <section className="border-t border-line pt-5 dark:border-line-dark"><Button variant="outline" disabled={busy || editing?.username === user.username || !editing?.session_count} onClick={closeSessions}><LogOut className="h-4 w-4" />Cerrar todas sus sesiones</Button><p className="mt-2 text-xs text-ink/40 dark:text-ink-dark/40">No modifica la contraseña ni desactiva la cuenta.</p></section>
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setEditing(null)}>Cerrar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
