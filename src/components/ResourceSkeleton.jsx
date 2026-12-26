import Skeleton from './ui/skeleton'

export default function ResourceSkeleton({ type = 'page' }) {
  if (type === 'module') {
    return <div aria-label="Cargando módulo" role="status" className="overflow-hidden rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"><div className="space-y-2 border-b border-line p-6 dark:border-line-dark"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-3 w-20" /></div><div className="divide-y divide-line dark:divide-line-dark">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="flex items-center gap-3 p-5"><Skeleton className="h-9 w-9 rounded-xl" /><Skeleton className="h-4 flex-1" /><Skeleton className="h-6 w-16 rounded-full" /></div>)}</div></div>
  }
  const assignment = type === 'assignment'
  return <div aria-label={assignment ? 'Cargando tarea' : 'Cargando página'} role="status" className="rounded-2xl border border-line bg-surface p-6 dark:border-line-dark dark:bg-surface-dark"><Skeleton className="h-5 w-20 rounded-full" /><Skeleton className="mt-3 h-7 w-2/3" /><div className="mt-8 space-y-3">{assignment && <div className="grid grid-cols-2 gap-3"><Skeleton className="h-16 rounded-xl" /><Skeleton className="h-16 rounded-xl" /></div>}<Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-[94%]" /><Skeleton className="h-4 w-[82%]" /><Skeleton className="mt-5 h-28 w-full rounded-xl" /><Skeleton className="h-4 w-[88%]" /></div>{assignment && <Skeleton className="mt-7 h-36 w-full rounded-xl" />}</div>
}
