import { CheckCircle2, CircleX, Clock4, LayoutGrid, MessageSquare, RefreshCw, Wrench } from 'lucide-react'

/**
 * Fuente única de metadatos por estado de comentario/pendiente.
 * Lo consumen PendientesDrawer, PendientesSummaryBanner, BlockGutter y CommentsPanel.
 */
export const STATUS_META = {
  todos: {
    label: 'Todos',
    icon: LayoutGrid,
    activeClass: 'bg-ink text-white dark:bg-ink-dark dark:text-ink',
    inactiveClass: 'text-ink/60 dark:text-ink-dark/60',
    dot: 'bg-ink dark:bg-ink-dark',
    variant: 'default',
  },
  faltante: {
    label: 'Faltante',
    icon: CircleX,
    activeClass: 'bg-red-500 text-white',
    inactiveClass: 'text-red-600 border-red-300/50 dark:text-red dark:border-red/40',
    dot: 'bg-red-500',
    variant: 'danger',
  },
  pendiente: {
    label: 'Pendiente',
    icon: Clock4,
    hint: 'En espera de recursos',
    activeClass: 'bg-amber-500 text-white',
    inactiveClass: 'text-amber-700 border-amber-300/50 dark:text-yellow dark:border-yellow/40',
    dot: 'bg-amber-500',
    variant: 'warning',
  },
  en_trabajo: {
    label: 'En trabajo',
    icon: Wrench,
    activeClass: 'bg-blue-500 text-white',
    inactiveClass: 'text-blue-600 border-blue-300/50 dark:text-sapphire dark:border-sapphire/40',
    dot: 'bg-blue-500',
    variant: 'default',
  },
  completado: {
    label: 'Completado',
    icon: CheckCircle2,
    activeClass: 'bg-emerald-500 text-white',
    inactiveClass: 'text-emerald-600 border-emerald-300/50 dark:text-green dark:border-green/40',
    dot: 'bg-emerald-500',
    variant: 'success',
  },
  correccion: {
    label: 'Corrección',
    icon: RefreshCw,
    activeClass: 'bg-amber-500 text-white',
    inactiveClass: 'text-amber-700 border-amber-300/50 dark:text-yellow dark:border-yellow/40',
    dot: 'bg-amber-500',
    variant: 'warning',
  },
  resuelto: {
    label: 'Resuelto',
    icon: CheckCircle2,
    activeClass: 'bg-violet-500 text-white',
    inactiveClass: 'text-violet-600 border-violet-300/50 dark:text-mauve dark:border-mauve/40',
    dot: 'bg-violet-500',
    variant: 'accent',
  },
  comentario: {
    label: 'Comentario',
    icon: MessageSquare,
    hint: 'Solo comentario, sin estado de pendiente',
    activeClass: 'bg-surface2 text-ink dark:bg-surface2-dark dark:text-ink-dark',
    inactiveClass: 'text-ink/60 border-line dark:text-ink-dark/60 dark:border-line-dark',
    dot: 'bg-line dark:bg-line-dark',
    variant: 'surface',
  },
}

export const STATUS_FILTERS = [
  { value: '', ...STATUS_META.todos },
  { value: 'faltante', ...STATUS_META.faltante },
  { value: 'pendiente', ...STATUS_META.pendiente },
  { value: 'correccion', ...STATUS_META.correccion },
  { value: 'en_trabajo', ...STATUS_META.en_trabajo },
  { value: 'completado', ...STATUS_META.completado },
  { value: 'resuelto', ...STATUS_META.resuelto },
  { value: 'comentario', ...STATUS_META.comentario },
]

export const TRACKING_STATUSES = ['faltante', 'pendiente', 'en_trabajo', 'correccion', 'completado', 'resuelto']
export const ACTIVE_STATUSES = ['faltante', 'pendiente', 'en_trabajo', 'correccion']

export const statusMeta = (s) => STATUS_META[s] || STATUS_META.pendiente
