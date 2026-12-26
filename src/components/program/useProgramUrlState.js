import { useCallback, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PRODUCTION_STATUSES } from '../../lib/production'
import { VALID_RISKS, VIEW_IDS, isValidMonthKey, parseOrder, todayMonthKey } from './programUtils'

const URL_KEYS = {
  view: 'vista',
  q: 'q',
  estado: 'estado',
  ciclo: 'ciclo',
  alertas: 'alertas',
  riesgo: 'riesgo',
  orden: 'orden',
  mes: 'mes',
}

const DEFAULTS = {
  view: 'avances',
  q: '',
  estado: 'todos',
  ciclo: 'todos',
  alertas: false,
  riesgo: '',
  orden: 'default',
}

function isValidOrder(value) {
  if (!value || value === 'default' || value === 'nombre-asc' || value === 'entrega-asc') return true
  return Boolean(parseOrder(value))
}

function isValidEstado(value) {
  return value === 'todos' || value === 'sin_configurar' || PRODUCTION_STATUSES.includes(value)
}

// Aplica todo el parche sobre una sola copia de los parámetros para no pisar
// cambios cuando se limpian o combinan varios filtros a la vez.
function applyPatch(current, patch, todayMonth = todayMonthKey()) {
  const next = new URLSearchParams(current)
  for (const [key, rawValue] of Object.entries(patch || {})) {
    const param = URL_KEYS[key]
    if (!param) continue
    if (key === 'mes') {
      if (!rawValue || !isValidMonthKey(rawValue) || rawValue === todayMonth) next.delete(param)
      else next.set(param, String(rawValue))
      continue
    }
    if (key === 'alertas') {
      if (rawValue) next.set(param, '1')
      else next.delete(param)
      continue
    }
    const fallback = DEFAULTS[key]
    if (rawValue === undefined || rawValue === null || rawValue === fallback || rawValue === '') next.delete(param)
    else next.set(param, String(rawValue))
  }
  return next
}

export function useProgramUrlState() {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramsRef = useRef(searchParams)
  const syncedSearchRef = useRef(searchParams)
  // Sincroniza solo cuando la URL cambia (p. ej. atrás/adelante); los parches
  // encadenados del mismo evento actualizan paramsRef sin perder cambios.
  if (searchParams !== syncedSearchRef.current) {
    syncedSearchRef.current = searchParams
    paramsRef.current = searchParams
  }

  const state = useMemo(() => {
    const rawView = searchParams.get(URL_KEYS.view)
    const rawEstado = searchParams.get(URL_KEYS.estado) || 'todos'
    const rawCiclo = searchParams.get(URL_KEYS.ciclo) || 'todos'
    const rawRiesgo = searchParams.get(URL_KEYS.riesgo) || ''
    const rawOrden = searchParams.get(URL_KEYS.orden) || 'default'
    const rawMes = searchParams.get(URL_KEYS.mes) || ''
    return {
      view: VIEW_IDS.includes(rawView) ? rawView : DEFAULTS.view,
      q: searchParams.get(URL_KEYS.q) || '',
      estado: isValidEstado(rawEstado) ? rawEstado : 'todos',
      ciclo: rawCiclo,
      alertas: searchParams.get(URL_KEYS.alertas) === '1',
      riesgo: VALID_RISKS.includes(rawRiesgo) ? rawRiesgo : '',
      orden: isValidOrder(rawOrden) ? rawOrden : 'default',
      mes: isValidMonthKey(rawMes) ? rawMes : todayMonthKey(),
    }
  }, [searchParams])

  const update = useCallback((patch) => {
    const next = applyPatch(paramsRef.current, patch)
    paramsRef.current = next
    setSearchParams(next, { replace: true })
  }, [setSearchParams])

  const clearFilters = useCallback(() => {
    update({ q: '', estado: 'todos', ciclo: 'todos', alertas: false, riesgo: '', orden: 'default' })
  }, [update])

  const clearScopeFilters = useCallback(() => {
    update({ estado: 'todos', ciclo: 'todos', alertas: false, riesgo: '' })
  }, [update])

  const viewSearch = useCallback((nextView) => {
    const next = new URLSearchParams(paramsRef.current)
    if (!VIEW_IDS.includes(nextView) || nextView === DEFAULTS.view) next.delete(URL_KEYS.view)
    else next.set(URL_KEYS.view, nextView)
    const query = next.toString()
    return query ? `?${query}` : ''
  }, [])

  return { ...state, update, clearFilters, clearScopeFilters, viewSearch }
}
