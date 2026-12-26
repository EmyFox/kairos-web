import {
  Accessibility,
  Blocks,
  BookOpen,
  CalendarClock,
  Clapperboard,
  ClipboardList,
  Code2,
  Compass,
  Crown,
  GraduationCap,
  Mic,
  MessagesSquare,
  Palette,
  PanelsTopLeft,
  PenLine,
  Scissors,
  Server,
  ShieldCheck,
  SpellCheck,
  Subtitles,
  UserRound,
  Users,
  Video,
  Workflow,
} from 'lucide-react'
import { cn } from '../lib/utils'

// Los slugs provienen de team_roles.icon (team_catalog.json).
export const ROLE_ICONS = {
  crown: Crown,
  calendar: CalendarClock,
  graduation: GraduationCap,
  book: BookOpen,
  pen: PenLine,
  layout: Workflow,
  palette: Palette,
  panels: PanelsTopLeft,
  clapper: Clapperboard,
  video: Video,
  scissors: Scissors,
  captions: Subtitles,
  mic: Mic,
  clipboard: ClipboardList,
  code: Code2,
  blocks: Blocks,
  shield: ShieldCheck,
  spell: SpellCheck,
  accessibility: Accessibility,
  server: Server,
  messages: MessagesSquare,
  users: Users,
}

const CATEGORY_ICONS = {
  'direccion y coordinacion': Compass,
  'contenido academico': BookOpen,
  'diseno y recursos': Palette,
  'produccion audiovisual': Clapperboard,
  'plataforma y calidad': ShieldCheck,
  operacion: Server,
}

const SIZES = {
  xs: { box: 'h-[18px] w-[18px] rounded-md', icon: 'h-3 w-3' },
  sm: { box: 'h-6 w-6 rounded-lg', icon: 'h-3.5 w-3.5' },
  md: { box: 'h-9 w-9 rounded-xl', icon: 'h-[18px] w-[18px]' },
  lg: { box: 'h-11 w-11 rounded-2xl', icon: 'h-5 w-5' },
}

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function roleColor(value) {
  const color = String(value || '').trim()
  if (/^#[0-9a-f]{6}$/i.test(color) || /^#[0-9a-f]{3}$/i.test(color)) return color
  return '#475569'
}

function inkFor(color) {
  const raw = color.slice(1)
  const hex = raw.length === 3 ? raw.split('').map((char) => char + char).join('') : raw
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 170 ? '#241C14' : '#FFFFFF'
}

export function teamCategoryIcon(category) {
  return CATEGORY_ICONS[normalize(category)] || Users
}

/** Marcador visual de una función profesional. El nombre del rol va siempre en texto. */
export function RoleIcon({ role, size = 'md', className }) {
  const iconKey = role?.icon || role?.role_icon || ''
  const Icon = ROLE_ICONS[iconKey] || UserRound
  const background = roleColor(role?.color || role?.role_color)
  const dimensions = SIZES[size] || SIZES.md
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center shadow-sm ring-1 ring-inset ring-white/20',
        dimensions.box,
        className
      )}
      style={{ backgroundColor: background, color: inkFor(background) }}
    >
      <Icon strokeWidth={2.2} className={dimensions.icon} />
    </span>
  )
}

export default RoleIcon
