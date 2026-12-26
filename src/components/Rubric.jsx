import { useRef } from 'react'
import Badge from './ui/badge'
import BlockGutter from './BlockGutter'

function fmtPoints(n) {
  const v = Number(n)
  if (Number.isNaN(v)) return String(n ?? '')
  if (Number.isInteger(v)) return String(v)
  return String(Math.round(v * 100) / 100)
}

function criterionAnchorId(criterion, index) {
  return `rubric-criterion-${encodeURIComponent(String(criterion?.id ?? index))}`
}

export default function Rubric({ rubric, settings, useForGrading, freeForm, pointsPossible, title = 'Rúbrica', resourceType, resourceId, annotations = [], mode, presetStatus, onCreate, onUpdate, onDelete }) {
  const frameRef = useRef(null)
  const contentRef = useRef(null)
  const hasRubric = Array.isArray(rubric) && rubric.length > 0
  const effectiveTitle = settings?.title || title
  const hidePoints = Boolean(settings?.hide_points)
  const hideScoreTotal = Boolean(settings?.hide_score_total)
  const freeFormComments = settings?.free_form_criterion_comments ?? freeForm
  const settingsPoints = settings?.points_possible

  if (!hasRubric) {
    if (!settings) return null
    return (
      <div ref={frameRef} className="rich-frame relative">
        <div ref={contentRef} className="annotation-surface rubric-card rounded-2xl border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark">
          <div data-annotation-eid="rubric-summary">
            <h2 className="mb-2 flex flex-wrap items-center gap-2 text-lg font-bold text-ink dark:text-ink-dark">
              {effectiveTitle}
              <Badge variant="outline">Sin criterios</Badge>
              {settingsPoints != null && !hideScoreTotal && <Badge variant="accent">{fmtPoints(settingsPoints)} pts</Badge>}
            </h2>
            <p className="text-sm text-ink/60 dark:text-ink-dark/60">Esta tarea tiene configuración de rúbrica pero no hay criterios definidos.</p>
          </div>
        </div>
        <BlockGutter frameRef={frameRef} contentRef={contentRef} resourceType={resourceType} resourceId={resourceId} annotations={annotations} onCreate={onCreate} onUpdate={onUpdate} onDelete={onDelete} mode={mode} presetStatus={presetStatus} orderGroup="rubric" />
      </div>
    )
  }

  const maxRatings = Math.max(...rubric.map((c) => (c.ratings || []).length))
  const headerRatings = rubric.find((c) => (c.ratings || []).length === maxRatings)?.ratings || []

  const pad = (ratings) => {
    const list = ratings || []
    const out = list.map((r) => ({ r, key: r.id }))
    for (let i = list.length; i < maxRatings; i++) out.push({ r: null, key: `pad-${i}` })
    return out
  }

  return (
    <div ref={frameRef} className="rich-frame relative">
    <div ref={contentRef} className="annotation-surface rubric-card rounded-2xl border border-line bg-surface p-5 dark:border-line-dark dark:bg-surface-dark">
      <div data-annotation-eid="rubric-summary" className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink dark:text-ink-dark">
          {effectiveTitle}
          <Badge variant="accent">{rubric.length}</Badge>
          {settingsPoints != null && !hideScoreTotal && (
            <Badge variant="outline">{fmtPoints(settingsPoints)} pts totales</Badge>
          )}
          {pointsPossible != null && settingsPoints != null && Number(pointsPossible) !== Number(settingsPoints) && !hideScoreTotal && (
            <span className="text-xs font-normal text-ink/50 dark:text-ink-dark/50">Tarea: {fmtPoints(pointsPossible)} pts</span>
          )}
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {useForGrading === true && <Badge>Usada para calificar</Badge>}
          {useForGrading === false && <Badge variant="outline">Solo referencia</Badge>}
          {freeFormComments ? <Badge variant="outline">Comentarios libres</Badge> : null}
          {hidePoints && <Badge variant="outline">Puntos ocultos</Badge>}
          {hideScoreTotal && <Badge variant="outline">Total oculto</Badge>}
        </div>
      </div>
      {(hidePoints || hideScoreTotal) && (
        <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          {hidePoints ? 'La rúbrica oculta los puntos por criterio. ' : ''}
          {hideScoreTotal ? 'El total de la rúbrica está oculto para el estudiante.' : ''}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border border-line bg-surface2 px-3 py-2 text-left font-semibold text-ink/60 dark:border-line-dark dark:bg-surface2-dark dark:text-ink-dark/60">
                Criterio
              </th>
              {headerRatings.map((r) => (
                <th
                  key={r.id}
                  className="border border-line bg-surface2 px-3 py-2 text-center font-bold text-ink/80 dark:border-line-dark dark:bg-surface2-dark dark:text-ink-dark/80"
                >
                  {hidePoints ? '—' : `${fmtPoints(r.points)} pts`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rubric.map((c, criterionIndex) => (
              <tr key={c.id} data-annotation-eid={criterionAnchorId(c, criterionIndex)} className="align-top">
                <td className="border border-line px-3 py-2.5 dark:border-line-dark">
                  <div className="font-semibold leading-snug text-ink dark:text-ink-dark">{c.description}</div>
                  {c.long_description && (
                    <div className="mt-0.5 text-xs text-ink/55 dark:text-ink-dark/55">{c.long_description}</div>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {c.learning_outcome_id && <Badge variant="outline">Outcome {String(c.learning_outcome_id).slice(0, 8)}</Badge>}
                    {c.ignore_for_scoring && <Badge variant="outline">No puntúa</Badge>}
                    {c.criterion_use_range && <Badge variant="outline">Rango</Badge>}
                    {c.mastery_points != null && <Badge variant="outline">Dominio {fmtPoints(c.mastery_points)}</Badge>}
                  </div>
                  {!hidePoints && (
                    <div className="mt-1 text-xs font-bold text-brand-600 dark:text-brand-400">{fmtPoints(c.points)} pts</div>
                  )}
                </td>
                {pad(c.ratings).map(({ r, key }) =>
                  r ? (
                    <td key={key} className="border border-line px-3 py-2.5 text-center dark:border-line-dark">
                      {!hidePoints && <div className="font-bold text-brand-600 dark:text-brand-400">{fmtPoints(r.points)}</div>}
                      <div className="mt-1 leading-snug text-ink/75 dark:text-ink-dark/75">{r.description}</div>
                      {r.long_description && (
                        <div className="mt-1 text-xs leading-snug text-ink/55 dark:text-ink-dark/55">{r.long_description}</div>
                      )}
                    </td>
                  ) : (
                    <td key={key} className="border border-line px-3 py-2.5 dark:border-line-dark" />
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    <BlockGutter frameRef={frameRef} contentRef={contentRef} resourceType={resourceType} resourceId={resourceId} annotations={annotations} onCreate={onCreate} onUpdate={onUpdate} onDelete={onDelete} mode={mode} presetStatus={presetStatus} orderGroup="rubric" />
    </div>
  )
}
