import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import ContentPreview from './ContentPreview'
import RichContentViewer from './RichContentViewer'
import Rubric from './Rubric'
import Badge from './ui/badge'

function fmtDate(s) {
  if (!s) return '—'
  try {
    return new Date(s).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })
  } catch {
    return s
  }
}

const GRADING_LABELS = {
  points: 'Puntos',
  percent: 'Porcentaje',
  letter_grade: 'Calificación con letras',
  gpa_scale: 'Escala GPA',
  pass_fail: 'Aprobado / No aprobado',
  not_graded: 'Sin calificación',
}

function labelGradingType(t) {
  if (!t) return '—'
  return GRADING_LABELS[t] || t
}

const SUBMISSION_LABELS = {
  online_text_entry: 'Texto en línea',
  online_url: 'URL',
  online_upload: 'Archivo',
  media_recording: 'Grabación',
  student_annotation: 'Anotación',
  online_quiz: 'Cuestionario',
  discussion_topic: 'Foro',
  external_tool: 'Herramienta externa',
  none: 'Sin entrega',
  on_paper: 'En papel',
}

function labelSubmissionTypes(arr) {
  if (!arr || !arr.length) return '—'
  return arr.map((t) => SUBMISSION_LABELS[t] || t).join(', ')
}

function boolLabel(v) {
  if (v === true) return 'Sí'
  if (v === false) return 'No'
  return '—'
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-line bg-canvas p-3 dark:border-line-dark dark:bg-canvas-dark">
      <div className="text-[11px] font-bold uppercase tracking-wide text-ink/45 dark:text-ink-dark/45">{label}</div>
      <div className="mt-1 text-sm font-semibold text-ink dark:text-ink-dark">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-ink/45 dark:text-ink-dark/45">{hint}</div>}
    </div>
  )
}

function Section({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-xl border border-line bg-surface2/40 dark:border-line-dark dark:bg-surface2-dark/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="text-xs font-bold uppercase tracking-wide text-ink/60 dark:text-ink-dark/60">{title}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-ink/40 transition-transform dark:text-ink-dark/40 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  )
}

export default function AssignmentBody({ assignment, annotations, mode, presetStatus, onCreateBlockComment, onUpdateComment, onDeleteComment }) {
  const a = assignment
  const workflow = a.workflow_state || (a.published === false ? 'unpublished' : a.published === true ? 'published' : null)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {a.html_url && (
          <a href={a.html_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-600 underline underline-offset-2 dark:text-brand-400">
            Ver en Canvas
          </a>
        )}
        {workflow && <Badge variant={workflow === 'published' ? 'accent' : 'outline'}>{workflow}</Badge>}
        {a.published === false && <Badge variant="outline">No publicada</Badge>}
        {a.omit_from_final_grade ? <Badge variant="outline">No cuenta para calificación final</Badge> : null}
        {a.hide_in_gradebook ? <Badge variant="outline">Oculta en calificaciones</Badge> : null}
        {a.muted || a.post_manually ? <Badge variant="outline">Calificación manual</Badge> : null}
        {a.is_quiz_assignment ? <Badge>Cuestionario</Badge> : null}
        {a.restrict_quantitative_data ? <Badge variant="outline">Datos cuantitativos restringidos</Badge> : null}
      </div>

      {(a.lock_info || a.lock_explanation || a.locked_for_user) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="font-semibold">Bloqueada</div>
          <div className="mt-1 text-amber-800 dark:text-amber-200/80">
            {a.lock_explanation || a.lock_info?.explanation || (a.locked_for_user ? 'Bloqueada para este usuario.' : '')}
          </div>
          {a.lock_info?.unlock_at && <div className="mt-1 text-xs opacity-70">Desbloqueo: {fmtDate(a.lock_info.unlock_at)}</div>}
        </div>
      )}

      <Section title="Calificación">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Puntos posibles" value={a.points_possible ?? '—'} />
          <Stat label="Tipo de calificación" value={labelGradingType(a.grading_type)} />
          <Stat label="Grupo de calificación" value={a.assignment_group_id != null ? String(a.assignment_group_id) : '—'} />
          <Stat label="Escala" value={a.grading_standard_id != null ? String(a.grading_standard_id) : '—'} />
          <Stat label="Moderada" value={boolLabel(a.moderated_grading)} hint={a.grader_count ? `${a.grader_count} evaluadores` : undefined} />
          <Stat label="Anónima" value={boolLabel(a.anonymous_grading)} />
          <Stat label="Por entregar" value={a.needs_grading_count != null ? String(a.needs_grading_count) : '—'} />
          <Stat label="En periodo cerrado" value={boolLabel(a.in_closed_grading_period)} />
        </div>
      </Section>

      <Section title="Fechas y visibilidad">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Entrega" value={fmtDate(a.due_at)} />
          <Stat label="Disponible desde" value={fmtDate(a.unlock_at)} />
          <Stat label="Disponible hasta" value={fmtDate(a.lock_at)} />
          <Stat label="Solo con overrides" value={boolLabel(a.only_visible_to_overrides)} />
        </div>
        {Array.isArray(a.all_dates) && a.all_dates.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-ink/50 dark:text-ink-dark/50">
                  <th className="py-1 pr-2 font-semibold">Sección</th>
                  <th className="py-1 pr-2 font-semibold">Entrega</th>
                  <th className="py-1 pr-2 font-semibold">Disponible</th>
                  <th className="py-1 font-semibold">Cierre</th>
                </tr>
              </thead>
              <tbody>
                {a.all_dates.map((d, i) => (
                  <tr key={i} className="border-t border-line/60 dark:border-line-dark/60">
                    <td className="py-1 pr-2">{d.title || d.base ? 'Base' : `Fila ${i + 1}`}</td>
                    <td className="py-1 pr-2">{fmtDate(d.due_at)}</td>
                    <td className="py-1 pr-2">{fmtDate(d.unlock_at)}</td>
                    <td className="py-1">{fmtDate(d.lock_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {Array.isArray(a.overrides) && a.overrides.length > 0 && (
          <div className="mt-3 text-xs text-ink/70 dark:text-ink-dark/70">
            <span className="font-semibold">Overrides:</span> {a.overrides.length} · {a.overrides.map((o) => o.title || o.id).join(', ')}
          </div>
        )}
        {Array.isArray(a.assignment_visibility) && a.assignment_visibility.length > 0 && (
          <div className="mt-1 text-xs text-ink/60 dark:text-ink-dark/60">Visibilidad: {a.assignment_visibility.length} secciones</div>
        )}
      </Section>

      <Section title="Entrega">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Tipos de entrega" value={labelSubmissionTypes(a.submission_types)} />
          <Stat label="Extensiones permitidas" value={(a.allowed_extensions && a.allowed_extensions.length ? a.allowed_extensions.join(', ') : '—')} />
          <Stat label="Intentos permitidos" value={a.allowed_attempts != null ? String(a.allowed_attempts) : '—'} />
        </div>
        {a.turnitin_enabled ? <div className="mt-2 text-xs text-ink/60 dark:text-ink-dark/60">Turnitin habilitado</div> : null}
        {a.vericite_enabled ? <div className="mt-1 text-xs text-ink/60 dark:text-ink-dark/60">VeriCite habilitado</div> : null}
      </Section>

      <Section title="Grupo y revisión entre pares">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Categoría de grupo" value={a.group_category_id != null ? String(a.group_category_id) : '—'} />
          <Stat label="Calif. individual en grupo" value={boolLabel(a.grade_group_students_individually)} />
          <Stat label="Peer reviews" value={boolLabel(a.peer_reviews)} hint={a.peer_review_count != null ? `${a.peer_review_count} revisiones` : undefined} />
          <Stat label="Auto-asignar" value={boolLabel(a.automatic_peer_reviews)} />
          <Stat label="Anónimas" value={boolLabel(a.anonymous_peer_reviews)} />
          <Stat label="Intra-grupo" value={boolLabel(a.intra_group_peer_reviews)} />
          <Stat label="Asignar el" value={fmtDate(a.peer_reviews_assign_at)} />
          <Stat label="Foro / discusión" value={a.discussion_topic ? `Tema ${a.discussion_topic.id ?? ''}`.trim() || 'Sí' : '—'} />
        </div>
      </Section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Posición" value={a.position != null ? String(a.position) : '—'} />
        <Stat label="Creada" value={fmtDate(a.created_at)} />
        <Stat label="Actualizada" value={fmtDate(a.updated_at)} />
      </div>

      <ContentPreview>
        <RichContentViewer html={a.description} resourceType="assignment" resourceId={String(a.id)} annotations={annotations} mode={mode} presetStatus={presetStatus} onCreateBlockComment={onCreateBlockComment} onUpdateComment={onUpdateComment} onDeleteComment={onDeleteComment} />
        <Rubric
          rubric={a.rubric}
          settings={a.rubric_settings}
          useForGrading={a.use_rubric_for_grading}
          freeForm={a.free_form_criterion_comments}
          pointsPossible={a.points_possible}
          resourceType="assignment"
          resourceId={String(a.id)}
          annotations={annotations}
          mode={mode}
          presetStatus={presetStatus}
          onCreate={onCreateBlockComment}
          onUpdate={onUpdateComment}
          onDelete={onDeleteComment}
        />
      </ContentPreview>
    </div>
  )
}
