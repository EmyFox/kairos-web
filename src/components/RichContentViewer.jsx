import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../App'
import { useTheme } from '../theme'
import { fileUrl, resolveUrl } from '../api'
import BlockGutter from './BlockGutter'
import TableOfContents from './TableOfContents'
import { useCourse } from '../courseContext'

function routeByResolved(r, navigate, url, currentCourseId, openFilePreview, linkInfo) {
  const fallback = r?.fallback_url || url
  let cid = r?.course_id || currentCourseId
  const { type, id } = r || {}
  // Sin identificación útil: salida externa segura.
  if (!type || type === 'external' || !id) {
    window.open(fallback, '_blank', 'noopener')
    return
  }
  // Confirmación cross-course: no salir de la materia sin avisar.
  if (r?.course_id && currentCourseId && String(r.course_id) !== String(currentCourseId)) {
    const ok = window.confirm(
      `Este enlace es de otra materia (curso ${r.course_id}). Estás en ${currentCourseId}.\n¿Quieres ir a la otra materia?`
    )
    if (!ok) return
    cid = r.course_id
  }
  if (!cid) {
    window.open(fallback, '_blank', 'noopener')
    return
  }
  // Si Canvas indica contexto de módulo, respeta la secuencia del módulo.
  if (r?.module_item_id && (type === 'page' || type === 'assignment')) {
    navigate(`/course/${cid}/item/${encodeURIComponent(r.module_item_id)}`)
    return
  }
  switch (type) {
    case 'assignment':
      navigate(`/course/${cid}/assignment/${id}`)
      break
    case 'page':
      navigate(`/course/${cid}/page/${encodeURIComponent(id)}`)
      break
    case 'module_item':
      navigate(`/course/${cid}/item/${id}`)
      break
    case 'module':
      navigate(`/course/${cid}/module/${id}`)
      break
    case 'course':
    case 'front_page':
    case 'syllabus':
      navigate(`/course/${cid}`)
      break
    case 'file': {
      // Vista previa como modal (decidir sin salir de la página).
      if (openFilePreview) {
        openFilePreview({ courseId: String(cid), fileId: String(id), verifier: r?.verifier || null, fallbackUrl: fallback, ...(linkInfo || {}) })
        break
      }
      const qs = new URLSearchParams()
      if (r?.verifier) qs.set('verifier', r.verifier)
      if (fallback) qs.set('fallback_url', fallback)
      const suffix = qs.toString() ? `?${qs.toString()}` : ''
      navigate(`/course/${cid}/file/${encodeURIComponent(id)}${suffix}`)
      break
    }
    case 'quiz':
      navigate(`/course/${cid}/quiz/${encodeURIComponent(id)}`)
      break
    case 'discussion':
      navigate(`/course/${cid}/discussion/${encodeURIComponent(id)}`)
      break
    case 'announcement':
      navigate(`/course/${cid}/announcement/${encodeURIComponent(id)}`)
      break
    case 'external_tool':
      navigate(`/course/${cid}/tool/${encodeURIComponent(id)}`)
      break
    default:
      window.open(fallback, '_blank', 'noopener')
  }
}

/* ---- Helpers de color para el tema "inteligente" del contenido ---- */

function parseColor(str) {
  if (!str) return null
  str = str.trim()
  let m = str.match(/^#([0-9a-f]{3,8})$/i)
  if (m) {
    let hex = m[1]
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join('')
    if (hex.length === 6) hex += 'ff'
    if (hex.length !== 8) return null
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: parseInt(hex.slice(6, 8), 16) / 255,
    }
  }
  m = str.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i
  )
  if (m) {
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] }
  }
  return null
}

function luminance({ r, g, b }) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

function rgbToHsl(r, g, b) {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  switch (max) {
    case r:
      h = (g - b) / d + (g < b ? 6 : 0)
      break
    case g:
      h = (b - r) / d + 2
      break
    default:
      h = (r - g) / d + 4
  }
  return { h: h * 60, s, l }
}

function hslToRgb(h, s, l) {
  h /= 360
  let r, g, b
  if (s === 0) {
    r = g = b = l
  } else {
    const hue2 = (p, q, t) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2(p, q, h + 1 / 3)
    g = hue2(p, q, h)
    b = hue2(p, q, h - 1 / 3)
  }
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) }
}

const THEME_TEXT = '#c6d0f5'

function applySmartTheme(root) {
  const touched = []
  for (const el of root.querySelectorAll('*')) {
    const bgStr = el.style.backgroundColor
    if (bgStr) {
      const c = parseColor(bgStr)
      if (c && c.a > 0.5 && luminance(c) > 0.5) {
        const hsl = rgbToHsl(c.r, c.g, c.b)
        const newL = Math.min(0.2, Math.max(0.12, hsl.l * 0.32))
        const newS = Math.min(hsl.s, 0.65)
        const rgb = hslToRgb(hsl.h, newS, newL)
        const prev = el.style.getPropertyValue('background-color')
        el.style.backgroundColor = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
        touched.push({ el, prop: 'background-color', prev })
      }
    }
    const colStr = el.style.color
    if (colStr) {
      const c = parseColor(colStr)
      if (c && c.a > 0.5 && luminance(c) < 0.45) {
        const hsl = rgbToHsl(c.r, c.g, c.b)
        const prev = el.style.getPropertyValue('color')
        if (hsl.s > 0.3) {
          const rgb = hslToRgb(hsl.h, hsl.s, Math.max(hsl.l, 0.62))
          el.style.color = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
        } else {
          el.style.color = THEME_TEXT
        }
        touched.push({ el, prop: 'color', prev })
      }
    }
  }
  return touched
}

function restoreSmartTheme(touched) {
  for (const { el, prop, prev } of touched) el.style.setProperty(prop, prev)
}

export default function RichContentViewer({ html, resourceType, resourceId, courseId, annotations, mode, presetStatus, onCreateBlockComment, onUpdateComment, onDeleteComment }) {
  const ref = useRef(null)
  const frameRef = useRef(null)
  const navigate = useNavigate()
  const { canvasBase } = useApp()
  const { contentTheme } = useTheme()
  const { contentZoom = 100, courseId: ctxCourseId, openFilePreview } = useCourse()
  const effectiveCourseId = courseId || ctxCourseId
  const touchedRef = useRef([])

  useEffect(() => {
    const root = ref.current
    if (!root) return

    const abs = (src) => {
      if (/^https?:/i.test(src)) return src
      if (src.startsWith('/')) return canvasBase + src
      return new URL(src, canvasBase).href
    }

    const isCanvasFile = (val) =>
      val.includes('/files/') ||
      val.includes('verifier=') ||
      val.includes('/download') ||
      val.includes('/preview')

    root.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src')
      if (src && isCanvasFile(src) && !src.startsWith('/api/')) {
        img.setAttribute('src', fileUrl(abs(src)))
      }
    })

    root.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href')
      if (href && isCanvasFile(href) && !href.startsWith('/api/')) {
        a.dataset.canvasFile = '1'
      }
    })

    let eid = 0
    const assign = (sel) => {
      for (const el of root.querySelectorAll(sel)) {
        if (el.getAttribute('data-annotation-eid')) continue
        if (!root.contains(el)) continue
        el.setAttribute('data-annotation-eid', `el-${eid++}`)
      }
    }
    assign('h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,figure,table,ul,ol,hr,img')
    // Conserva los IDs históricos de los bloques anteriores y agrega después
    // superficies que antes quedaban imposibles de seleccionar.
    assign('iframe,video,audio')
    for (const el of root.querySelectorAll('div,section')) {
      if (el.hasAttribute('data-annotation-eid')) continue
      const hasUsefulContent = (el.textContent || '').trim().length > 10 || el.querySelector('img,iframe,video,audio')
      if (hasUsefulContent) el.setAttribute('data-annotation-eid', `el-${eid++}`)
    }

    if (contentTheme) {
      touchedRef.current = applySmartTheme(root)
    } else {
      restoreSmartTheme(touchedRef.current)
      touchedRef.current = []
    }

    const onClick = async (e) => {
      const a = e.target.closest('a')
      if (!a) return
      const href = a.getAttribute('href')
      if (
        !href ||
        href.startsWith('/api/') ||
        href.startsWith('#') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:')
      )
        return

      // Relativos de Canvas (/courses/.../files/...) deben resolverse contra
      // canvasBase, no contra kairosuax.click (evita 400 en /api/file).
      const baseForRelative = canvasBase || window.location.origin
      let absolute
      try {
        absolute = /^https?:/i.test(href) ? href : new URL(href, baseForRelative).href
      } catch {
        return
      }
      let u
      try {
        u = new URL(absolute, baseForRelative)
      } catch {
        return
      }
      let canvasHostname = null
      try {
        canvasHostname = canvasBase ? new URL(canvasBase).hostname : null
      } catch {
        canvasHostname = null
      }
      const isCanvasLink =
        (canvasHostname && u.hostname === canvasHostname) ||
        /^\/courses\//.test(u.pathname) ||
        u.pathname.includes('/files/') ||
        Boolean(a.dataset.canvasFile)

      if (isCanvasLink) {
        e.preventDefault()
        try {
          const r = await resolveUrl(absolute)
          // Propiedades del botón/enlace original para el modal.
          const linkInfo = {
            linkText: (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) || null,
            linkTarget: a.getAttribute('target'),
            linkDownload: a.hasAttribute('download'),
          }
          // Archivos van al modal de vista previa (no navega ni descarga).
          routeByResolved(r, navigate, absolute, effectiveCourseId, openFilePreview, linkInfo)
        } catch {
          // Fallback: si era archivo, intenta proxy; si no, Canvas en pestaña.
          if (a.dataset.canvasFile) {
            try {
              window.location.href = fileUrl(absolute)
            } catch {
              window.open(absolute, '_blank', 'noopener')
            }
          } else {
            window.open(absolute, '_blank', 'noopener')
          }
        }
        return
      }

      if (a.target !== '_blank') {
        a.setAttribute('target', '_blank')
        a.setAttribute('rel', 'noopener')
      }
    }

    root.addEventListener('click', onClick)
    return () => {
      root.removeEventListener('click', onClick)
      restoreSmartTheme(touchedRef.current)
      touchedRef.current = []
    }
  }, [html, canvasBase, navigate, contentTheme, effectiveCourseId, openFilePreview])

  return (
    <div style={{ '--content-scale': contentZoom / 100 }}>
      {/* Viewport angosto (móvil real): índice inline compacto arriba del contenido.
          En preview iPad/teléfono con viewport xl se usa el mismo HUD flotante que desktop. */}
      <div className="xl:hidden">
        <TableOfContents rootRef={ref} contentKey={html} compact />
      </div>
      {/* La vista previa siempre va a ancho completo: el HUD de escritorio
          es un portal fixed (overlay) y nunca aprieta el contenido. */}
      <div ref={frameRef} className="rich-frame relative min-w-0">
        <div className="rich-content" ref={ref} dangerouslySetInnerHTML={{ __html: html || '' }} />
        <BlockGutter
          frameRef={frameRef}
          contentRef={ref}
          resourceType={resourceType}
          resourceId={resourceId}
          annotations={annotations}
          onCreate={onCreateBlockComment}
          onUpdate={onUpdateComment}
          onDelete={onDeleteComment}
          mode={mode}
          presetStatus={presetStatus}
        />
      </div>
      {/* HUD flotante de escritorio (portal fixed): mismo diseño en desktop
          y en preview iPad/teléfono; el propio HUD se oculta bajo xl. */}
      <div className="hidden xl:block" aria-hidden={false}>
        <TableOfContents rootRef={ref} contentKey={html} />
      </div>
    </div>
  )
}
