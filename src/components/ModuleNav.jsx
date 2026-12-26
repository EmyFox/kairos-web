import { ChevronLeft, ChevronRight } from 'lucide-react'
import Button from './ui/button'

export default function ModuleNav({ prevId, nextId, moduleName, onNavigate }) {
  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <Button variant="outline" size="sm" disabled={!prevId} onClick={() => onNavigate(prevId)}>
        <ChevronLeft className="h-4 w-4" />
        Anterior
      </Button>
      <span className="truncate text-sm font-semibold text-ink/55 dark:text-ink-dark/55">
        {moduleName || ''}
      </span>
      <Button variant="outline" size="sm" disabled={!nextId} onClick={() => onNavigate(nextId)}>
        Siguiente
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  )
}