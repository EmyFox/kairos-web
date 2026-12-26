const RULES = [
  { status: 'faltante', hints: ['falta', 'faltan', 'faltante', 'sin archivo', 'no existe', 'no hay', 'pendiente de subir', 'por subir', 'vacío', 'vacio', 'placeholder', 'recurso pendiente'] },
  { status: 'correccion', hints: ['corrige', 'corregir', 'corrección', 'correccion', 'mal ', 'incorrecto', 'incorrecta', 'ajusta', 'ajustar', 'ajuste', 'cambia', 'cambiar', 'cambio', 'error', 'erróneo', 'erroneo', 'revisar', 'mejorar', 'sobra', 'duplicado', 'typo', 'ortografía', 'ortografia'] },
  { status: 'en_trabajo', hints: ['trabajando', 'en proceso', 'avanzando', 'lo veo', 'encargado', 'asignado'] },
  { status: 'completado', hints: ['listo', 'terminado', 'completado', 'ya está', 'ya esta', 'subido', 'agregado', 'añadido', 'anadido', 'corregido', 'arreglado'] },
  { status: 'resuelto', hints: ['verificado', 'validado', 'confirmado', 'cerrado', 'resuelto'] },
  { status: 'comentario', hints: ['?', 'nota:', 'nota ', 'opinión', 'opinion', 'sugiero', 'sugerencia', 'pregunta', 'duda', 'fyi', 'ojo:', 'contexto'] },
]

const SCORES = { faltante: 3, correccion: 3, comentario: 2, en_trabajo: 2, completado: 2, resuelto: 2, pendiente: 0 }

/**
 * Sugiere un estado según el texto (heurística local, sin IA externa).
 * Devuelve { status, reason } o null si no hay señal clara.
 */
export function suggestStatus(text) {
  const t = ` ${(text || '').toLocaleLowerCase('es')} `
  if (!t.trim()) return null
  let best = null
  for (const rule of RULES) {
    let hits = 0
    let first = null
    for (const hint of rule.hints) {
      if (t.includes(hint)) {
        hits += 1
        if (first == null) first = hint
      }
    }
    if (hits > 0) {
      const score = hits * (SCORES[rule.status] || 1)
      if (!best || score > best.score) best = { status: rule.status, score, hint: first }
    }
  }
  if (!best || best.score < 2) return null
  const reason =
    best.status === 'comentario'
      ? 'parece pregunta u observación'
      : best.status === 'faltante'
        ? `menciona “${best.hint}”`
        : best.status === 'correccion'
          ? `pide “${best.hint}”`
          : `menciona “${best.hint}”`
  return { status: best.status, reason }
}

export const STATUS_LABEL = {
  faltante: 'faltante',
  pendiente: 'pendiente',
  en_trabajo: 'en trabajo',
  correccion: 'corrección',
  completado: 'completado',
  resuelto: 'resuelto',
  comentario: 'comentario',
}
