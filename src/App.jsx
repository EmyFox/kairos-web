import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { useAnimDisabled } from './lib/motionPref'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { RefreshCw, WifiOff } from 'lucide-react'
import { getInfo } from './api'
import { AuthProvider, useAuth } from './auth'
import { APP_NAME, APP_TAGLINE } from './brand'
import BrandMark from './components/ui/BrandMark'
import Button from './components/ui/button'
import CubeWall, { WallOverlay } from './components/ui/CubeWall'
import { CurtainProvider } from './components/ui/Curtain'
import ErrorBoundary from './components/ErrorBoundary'
import { EASE_OUT } from './lib/motion'
import { recallLastSection, rememberLastSection } from './lib/lastSection'

const CourseList = lazy(() => import('./components/CourseList'))
const CourseShell = lazy(() => import('./components/CourseShell'))
const LoginScreen = lazy(() => import('./components/LoginScreen'))
const ActivationScreen = lazy(() => import('./components/ActivationScreen'))
const UsersAdmin = lazy(() => import('./components/UsersAdmin'))
const MyWorkView = lazy(() => import('./components/MyWorkView'))
const ProgramView = lazy(() => import('./components/ProgramView'))
const WorkspaceHome = lazy(() => import('./components/workspace/WorkspaceHome'))
const TeamDirectory = lazy(() => import('./components/workspace/TeamDirectory'))

// Los marcadores del catálogo anteriores al panel usaban la raíz.
const catalogParams = ['programa', 'q', 'pendientes', 'trabajo', 'produccion', 'ocultas', 'orden']

function StartPage() {
  const { search, hash } = useLocation()
  const params = new URLSearchParams(search)
  if (catalogParams.some((key) => params.has(key))) {
    return <Navigate replace to={{ pathname: '/integracion', search, hash }} />
  }
  return <WorkspaceHome />
}

// Solo durante la sesión activa: volver desde materia o programa recupera la lista.
const ListHistory = createContext(null)

export function useListReturn(path) {
  const history = useContext(ListHistory)
  return history?.current.get(path)?.url || path
}

function WorkspaceNavigation({ children, canvasBase }) {
  const { user } = useAuth()
  const [courseIndex, setCourseIndex] = useState([])
  const history = useRef(new Map())
  const { pathname, search } = useLocation()
  const action = useNavigationType()
  const url = pathname + search
  const previousPath = useRef(null)
  useEffect(() => {
    rememberLastSection(user?.username, pathname)
  }, [user?.username, pathname])
  useLayoutEffect(() => {
    const previous = previousPath.current
    previousPath.current = pathname
    if (pathname.startsWith('/course/')) return
    const saved = history.current.get(pathname)
    const remember = ['/', '/integracion', '/produccion', '/equipo', '/mi-trabajo'].includes(pathname) || pathname.startsWith('/programa/')
    if (remember) history.current.set(pathname, { url, top: window.scrollY })
    const returning = action === 'POP' || previous?.startsWith('/course/') || previous?.startsWith('/programa/')
    const top = returning && saved?.url === url ? saved.top : 0
    let observer
    let timer
    if (previous !== pathname) {
      window.scrollTo(0, top)
      if (top > window.scrollY) {
        // Las tablas llegan después del cambio de ruta.
        observer = new ResizeObserver(() => {
          window.scrollTo(0, top)
          if (window.scrollY >= top) observer.disconnect()
        })
        observer.observe(document.body)
        timer = window.setTimeout(() => observer.disconnect(), 2500)
      }
    }
    return () => {
      observer?.disconnect()
      window.clearTimeout(timer)
      if (remember) history.current.set(pathname, { url, top: window.scrollY })
    }
  }, [pathname, url, action])
  return (
    <AppContext.Provider value={{ canvasBase, courseIndex, setCourseIndex }}>
      <ListHistory.Provider value={history}>{children}</ListHistory.Provider>
    </AppContext.Provider>
  )
}

export const AppContext = createContext({ canvasBase: '', courseIndex: [], setCourseIndex: () => {} })

export function useApp() {
  return useContext(AppContext)
}

function Splash({ message = 'Preparando tu espacio de revisión…', overlay = false, phase = 'cover', onDone = null, onCoverReady = null }) {
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  // El muro animado habla solo: texto únicamente cuando está quieto.
  const showText = reduced || animOff
  if (animOff) {
    return (
      <div role="status" aria-live="polite" className={overlay ? 'pointer-events-none fixed inset-0 z-50 flex items-center justify-center' : 'flex min-h-screen items-center justify-center bg-canvas px-4 dark:bg-canvas-dark'}>
        <div className="flex flex-col items-center text-center">
          <h1 className="sr-only">{APP_NAME}</h1>
          <WallOverlay tagline={APP_TAGLINE} message={message} />
        </div>
      </div>
    )
  }
  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={reduced ? undefined : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduced ? undefined : { opacity: 0 }}
      transition={reduced ? { duration: 0 } : { duration: 0.35, ease: EASE_OUT }}
      className={overlay
        ? 'pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden'
        : 'relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas dark:bg-canvas-dark'}
    >
      <CubeWall cover pace="fast" phase={phase} onDone={onDone} onCoverReady={onCoverReady} className="absolute inset-0 h-full w-full" />
      <h1 className="sr-only">{APP_NAME}</h1>
      {showText && <WallOverlay tagline={APP_TAGLINE} message={message} />}
    </motion.div>
  )
}

function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])
  if (online) return null
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-[90] -translate-x-1/2 rounded-full border border-amber-300 bg-amber-100 px-4 py-2 text-xs font-bold text-amber-900 shadow-popover dark:border-yellow/40 dark:bg-[#3b3525] dark:text-yellow">
      Sin conexión a internet. Algunas acciones pueden fallar.
    </div>
  )
}

function Gate({ canvasBase }) {
  const { user, loading, can } = useAuth()
  const reduced = useReducedMotion()
  const location = useLocation()
  // Solo decide la entrada inicial de cada cuenta; después, Inicio es navegable.
  const resumedFor = useRef(null)
  if (loading) return <Splash message="Verificando tu sesión…" />
  if (!user) {
    resumedFor.current = null
    if (location.pathname.startsWith('/activar/')) {
      return <Suspense fallback={<Splash />}><ActivationScreen /></Suspense>
    }
    return <Suspense fallback={<Splash />}><LoginScreen /></Suspense>
  }
  if (resumedFor.current !== user.username) {
    resumedFor.current = user.username
    if (location.pathname === '/' && !location.search && !location.hash) {
      const section = recallLastSection(user.username)
      if (section && section !== '/' && (section !== '/users' || can('user.manage'))) {
        return <Navigate replace to={section} />
      }
    }
  }
  return (
    <motion.div initial={reduced ? undefined : { opacity: 0, x: -42 }} animate={{ opacity: 1, x: 0 }} transition={reduced ? { duration: 0 } : { duration: 0.38, ease: EASE_OUT }}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white focus:shadow-lg">Saltar al contenido</a>
      <WorkspaceNavigation key={`${user.username}:${user.role}`} canvasBase={canvasBase}>
      <Suspense fallback={<Splash />}>
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<StartPage />} />
            <Route path="/produccion" element={<WorkspaceHome linesOnly />} />
            <Route path="/equipo" element={<TeamDirectory />} />
            <Route path="/integracion" element={<CourseList />} />
            <Route path="/course/:courseId/*" element={<CourseShell />} />
            <Route path="/mi-trabajo" element={<MyWorkView />} />
            <Route path="/programa/:slug" element={<ProgramView />} />
            <Route path="/activar/:token" element={<ActivationScreen />} />
            <Route path="/users" element={<UsersAdmin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </Suspense>
      </WorkspaceNavigation>
      <OfflineBanner />
    </motion.div>
  )
}

function ConnectionFailure({ error, onRetry }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 dark:bg-canvas-dark">
      <section role="alert" className="w-full max-w-md rounded-3xl border border-amber-200 bg-surface p-7 text-center shadow-popover dark:border-amber-900 dark:bg-surface-dark">
        <BrandMark size="lg" />
        <div className="mx-auto mt-5 flex w-fit items-center gap-2 text-amber-700 dark:text-amber-300"><WifiOff className="h-5 w-5" /><h1 className="font-bold">Kairos no puede conectar</h1></div>
        <p className="mt-3 text-sm leading-relaxed text-ink/60 dark:text-ink-dark/60">{error}</p>
        <Button type="button" className="mt-5" onClick={onRetry}><RefreshCw className="h-4 w-4" />Reintentar conexión</Button>
      </section>
    </main>
  )
}

export default function App() {
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  const [canvasBase, setCanvasBase] = useState('')
  const [infoLoading, setInfoLoading] = useState(true)
  const [infoError, setInfoError] = useState(null)
  // Cortina: al cargar, la app se monta DETRÁS y el muro se destruye
  // revelándola; `booted` cae cuando la caída termina (con red de seguridad).
  // El remate espera info lista Y muro construido: rápida pero completa.
  const [booted, setBooted] = useState(false)
  const [coverReady, setCoverReady] = useState(false)
  const bootPhase = infoLoading || (!coverReady && !reduced && !animOff) ? 'cover' : 'drop'
  useEffect(() => {
    if (infoLoading || booted) return undefined
    const timer = window.setTimeout(() => setBooted(true), reduced || animOff ? 400 : 12000)
    return () => window.clearTimeout(timer)
  }, [animOff, booted, infoLoading, reduced])
  const loadInfo = useCallback(() => {
    setInfoLoading(true)
    setInfoError(null)
    getInfo()
      .then((info) => {
        // La disponibilidad de Canvas no determina el acceso a producción local.
        setCanvasBase(info.canvas_base || '')
      })
      .catch((error) => setInfoError(error?.message || 'El servidor no respondió.'))
      .finally(() => setInfoLoading(false))
  }, [])
  useEffect(() => {
    loadInfo()
  }, [loadInfo])

  if (infoError) return <ConnectionFailure error={infoError} onRetry={loadInfo} />

  return (
      <MotionConfig reducedMotion={animOff ? 'always' : 'user'}>
      <AuthProvider>
        <CurtainProvider>
        {(!infoLoading || booted) && (
          <div className="flex min-h-screen flex-col">
            <div className="flex-1">
              <Gate canvasBase={canvasBase} />
            </div>
          </div>
        )}
        <AnimatePresence>
          {!booted && (infoLoading || !animOff) && (
            <Splash
              key="boot-splash"
              overlay={!infoLoading}
              phase={bootPhase}
              message={infoLoading ? 'Conectando con los servicios académicos…' : 'Listo'}
              onDone={() => window.setTimeout(() => setBooted(true), 250)}
              onCoverReady={() => setCoverReady(true)}
            />
          )}
        </AnimatePresence>
        </CurtainProvider>
      </AuthProvider>
      </MotionConfig>
  )
}
