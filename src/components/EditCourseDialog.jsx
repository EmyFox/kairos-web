import { useEffect, useRef, useState } from 'react'
import { Check, Eye, EyeOff, Image as ImageIcon, Link2, SlidersHorizontal, UploadCloud } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { linkCatalogCourse, setCourseMeta } from '../api'
import { useAuth } from '../auth'
import { cn } from '../lib/utils'
import { CanvasMark, H5PMark, NotionMark } from './ServiceMarks'
import GeneratedCourseCover from './GeneratedCourseCover'
import { COURSE_COVER_PRESETS, presetCourseCover } from '../lib/courseCover'

function SectionTitle({ icon: Icon, title, description }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/45 dark:text-brand-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div>
        <h3 className="text-sm font-bold text-ink dark:text-ink-dark">{title}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-ink/45 dark:text-ink-dark/45">{description}</p>
      </div>
    </div>
  )
}

function FieldLabel({ children }) {
  return <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink/50 dark:text-ink-dark/50">{children}</label>
}

export default function EditCourseDialog({ open, onOpenChange, course, catalogEntry, canvasUrl, meta, cover, cicloOptions = [], categoryOptions = [], onSaved }) {
  const { can } = useAuth()
  const canHide = can('course.meta.hide')
  const canImage = can('course.image.manage')
  const isLinked = Boolean(course?.id)
  const displayFallback = course?.name || catalogEntry?.nombre || 'Materia'
  const [name, setName] = useState('')
  const [ciclo, setCiclo] = useState('')
  const [category, setCategory] = useState('')
  const [canvasLink, setCanvasLink] = useState('')
  const [notionUrl, setNotionUrl] = useState('')
  const [h5pUrl, setH5pUrl] = useState('')
  const [coverChoice, setCoverChoice] = useState('pending')
  const [hidden, setHidden] = useState(false)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setName(meta?.display_name || displayFallback)
    setCiclo(meta?.ciclo || catalogEntry?.ciclo || course?.term?.name || '')
    setCategory(meta?.category || catalogEntry?.category || '')
    setCanvasLink(catalogEntry?.canvas_url || canvasUrl || '')
    setNotionUrl(meta?.notion_url || '')
    setH5pUrl(meta?.h5p_url || '')
    setCoverChoice(meta?.image_filename ? 'custom' : meta?.cover_preset || 'pending')
    setHidden(!!meta?.hidden)
    setFile(null)
    setPreview(null)
  }, [open, course, catalogEntry, canvasUrl, meta, displayFallback])

  const onFile = (event) => {
    const nextFile = event.target.files?.[0]
    if (!nextFile) return
    setFile(nextFile)
    setCoverChoice('custom')
    const reader = new FileReader()
    reader.onload = () => setPreview(reader.result)
    reader.readAsDataURL(nextFile)
  }

  const selectPreset = (presetId) => {
    setCoverChoice(presetId)
    setFile(null)
    setPreview(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const save = async () => {
    if (!isLinked) {
      if (!catalogEntry?.catalog_key || !canvasLink.trim()) {
        toast.error('Agrega el enlace del curso de Canvas')
        return
      }
      setBusy(true)
      try {
        await linkCatalogCourse(catalogEntry.catalog_key, canvasLink.trim())
        toast.success('Materia enlazada con Canvas')
        onOpenChange(false)
        onSaved?.()
      } catch (error) {
        toast.error(String(error.message || error))
      } finally {
        setBusy(false)
      }
      return
    }

    if (coverChoice === 'custom' && !file && !meta?.image_filename) {
      toast.error('Selecciona un archivo para usar una portada personalizada')
      return
    }
    setBusy(true)
    const form = new FormData()
    form.append('display_name', name.trim())
    form.append('ciclo', ciclo.trim())
    form.append('category', category.trim())
    form.append('notion_url', notionUrl.trim())
    form.append('notion_url_present', 'true')
    form.append('h5p_url', h5pUrl.trim())
    form.append('h5p_url_present', 'true')
    form.append('cover_preset', coverChoice === 'custom' ? meta?.cover_preset || 'pending' : coverChoice)
    if (canHide) form.append('hidden', hidden ? 'true' : 'false')
    if (canImage && file) form.append('image', file)
    if (canImage && coverChoice !== 'custom' && meta?.image_filename) form.append('remove_image', 'true')
    try {
      await setCourseMeta(course.id, form)
      toast.success('Ficha actualizada')
      onOpenChange(false)
      onSaved?.()
    } catch (error) {
      toast.error(String(error.message || error))
    } finally {
      setBusy(false)
    }
  }

  const currentPreview = preview || (coverChoice === 'custom' && cover?.url ? cover.url : presetCourseCover(coverChoice))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto p-0">
        <DialogHeader className="border-b border-line px-6 py-5 pr-14 dark:border-line-dark">
          <DialogTitle>{isLinked ? 'Editar ficha de la materia' : 'Enlazar materia con Canvas'}</DialogTitle>
          <DialogDescription>
            {isLinked ? 'Organiza la información, los enlaces y la portada desde un solo lugar.' : 'Conecta esta materia pendiente con su curso institucional de Canvas.'}
          </DialogDescription>
        </DialogHeader>

        {!isLinked ? (
          <div className="space-y-5 px-6 py-5">
            <div className="rounded-2xl border border-line bg-canvas p-4 dark:border-line-dark dark:bg-canvas-dark">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink/40 dark:text-ink-dark/40">Materia del catálogo</p>
              <p className="mt-1 font-bold text-ink dark:text-ink-dark">{displayFallback}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-ink/50 dark:text-ink-dark/50">
                <span>{catalogEntry?.ciclo}</span>
                {catalogEntry?.category && <span>• {catalogEntry.category}</span>}
              </div>
            </div>
            <section className="rounded-2xl border border-line p-4 dark:border-line-dark">
              <SectionTitle icon={Link2} title="Ruta institucional" description="Pega la dirección completa del curso. El ID se detectará automáticamente." />
              <FieldLabel>Enlace de Canvas</FieldLabel>
              <div className="relative">
                <CanvasMark className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#d6402f]" />
                <Input type="url" value={canvasLink} onChange={(event) => setCanvasLink(event.target.value)} placeholder="https://anahuac.instructure.com/courses/1234" className="pl-9" maxLength={2048} autoFocus />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink/45 dark:text-ink-dark/45">Sólo se aceptan cursos del Canvas institucional. Un mismo curso no puede enlazarse con dos materias.</p>
            </section>
          </div>
        ) : (
          <div className="space-y-5 px-6 py-5">
            <section className="rounded-2xl border border-line p-4 dark:border-line-dark">
              <SectionTitle icon={SlidersHorizontal} title="Información académica" description="Datos visibles en el catálogo y dentro de la materia." />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><FieldLabel>Nombre visible</FieldLabel><Input value={name} onChange={(event) => setName(event.target.value)} placeholder={displayFallback} /></div>
                <div>
                  <FieldLabel>Fase o ciclo</FieldLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {cicloOptions.map((value) => (
                      <button key={value} type="button" onClick={() => setCiclo(value)} aria-pressed={ciclo === value} className={cn('rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors', ciclo === value ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-950/35 dark:text-brand-300' : 'border-line text-ink/55 hover:border-brand-300 dark:border-line-dark dark:text-ink-dark/55')}>
                        {value}
                      </button>
                    ))}
                  </div>
                  <Input value={ciclo} onChange={(event) => setCiclo(event.target.value)} placeholder="Escribe una fase o ciclo" className="mt-2" maxLength={80} />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink/40 dark:text-ink-dark/40">Elige una opción existente o escribe una nueva. Al guardar, la materia se moverá a esa sección.</p>
                </div>
                <div>
                  <FieldLabel>Categoría académica</FieldLabel>
                  <Input value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Maestría, Especialidad…" list="academic-categories-list" maxLength={80} />
                  <datalist id="academic-categories-list">{categoryOptions.map((value) => <option key={value} value={value} />)}</datalist>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-line p-4 dark:border-line-dark">
              <SectionTitle icon={Link2} title="Enlaces externos" description="Accesos directos disponibles desde la ficha de la materia." />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel>Canvas</FieldLabel>
                  <div className="relative"><CanvasMark className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#d6402f]" /><Input value={canvasLink} readOnly className="bg-surface2 pl-9 text-ink/55 dark:bg-surface2-dark dark:text-ink-dark/55" /></div>
                </div>
                <div>
                  <FieldLabel>Notion</FieldLabel>
                  <div className="relative"><NotionMark className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-ink/45 dark:text-ink-dark/45" /><Input type="url" value={notionUrl} onChange={(event) => setNotionUrl(event.target.value)} placeholder="https://…notion.so/…" className="pl-9" maxLength={2048} /></div>
                </div>
                <div>
                  <FieldLabel>H5P</FieldLabel>
                  <div className="relative"><H5PMark className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#2571b1]" /><Input type="url" value={h5pUrl} onChange={(event) => setH5pUrl(event.target.value)} placeholder="https://…h5p.com/content/…" className="pl-9" maxLength={2048} /></div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-line p-4 dark:border-line-dark">
              <SectionTitle icon={ImageIcon} title="Portada de producción" description="Elige un estado visual o utiliza una imagen personalizada. Recomendado: 1600 × 600 px." />
              {canImage ? (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {COURSE_COVER_PRESETS.map((preset) => {
                      const selected = coverChoice === preset.id
                      return (
                        <button key={preset.id} type="button" aria-pressed={selected} onClick={() => selectPreset(preset.id)} className={cn('overflow-hidden rounded-xl border text-left transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500', selected ? 'border-brand-500 shadow-[0_0_0_2px_rgba(249,115,22,0.14)] dark:border-brand-400' : 'border-line hover:border-brand-200 dark:border-line-dark dark:hover:border-brand-800')}>
                          <span className="relative block h-20 overflow-hidden bg-white">{preset.url ? <img src={preset.url} alt="" className="h-full w-full object-cover" /> : <GeneratedCourseCover className="h-full w-full" />}{selected && <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white shadow"><Check className="h-3 w-3" /></span>}</span>
                          <span className="block border-t border-line px-2.5 py-2 dark:border-line-dark"><span className="block text-xs font-bold text-ink dark:text-ink-dark">{preset.label}</span><span className="mt-0.5 block text-[10px] text-ink/40 dark:text-ink-dark/40">{preset.description}</span></span>
                        </button>
                      )
                    })}
                  </div>
                  <div className={cn('mt-3 rounded-xl border p-3', coverChoice === 'custom' ? 'border-brand-400 bg-brand-50/45 dark:border-brand-700 dark:bg-brand-950/20' : 'border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark')}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      {currentPreview ? <img src={currentPreview} alt="Vista previa de la portada" className="h-20 w-full rounded-lg border border-line bg-white object-cover sm:w-36 dark:border-line-dark" /> : <GeneratedCourseCover className="h-20 w-full rounded-lg border border-line sm:w-36 dark:border-line-dark" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink dark:text-ink-dark">Imagen personalizada</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink/45 dark:text-ink-dark/45">PNG, JPG, WebP o GIF. Al elegir un estado visual se retirará la imagen manual actual.</p>
                        {meta?.image_width ? (
                          <p className="mt-1 text-[11px] font-semibold leading-relaxed text-ink/50 dark:text-ink-dark/50">
                            Portada actual: {meta.image_width} × {meta.image_height} px{meta.image_width < 1000 ? ' · se recomienda una imagen más ancha para pantallas grandes.' : ''}
                          </p>
                        ) : null}
                      </div>
                      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={onFile} />
                      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}><UploadCloud className="h-4 w-4" />{meta?.image_filename ? 'Cambiar archivo' : 'Subir imagen'}</Button>
                    </div>
                  </div>
                </>
              ) : currentPreview ? <img src={currentPreview} alt="Portada actual" className="h-32 w-full rounded-xl border border-line bg-white object-cover dark:border-line-dark" /> : <GeneratedCourseCover className="h-32 w-full rounded-xl border border-line dark:border-line-dark" />}
            </section>

            {canHide && (
              <section className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-canvas p-4 dark:border-line-dark dark:bg-canvas-dark">
                <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-ink/55 shadow-sm dark:bg-surface-dark dark:text-ink-dark/55">{hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</span><div><p className="text-sm font-bold text-ink dark:text-ink-dark">{hidden ? 'Ocultada del catálogo' : 'Visible en el catálogo'}</p><p className="text-xs text-ink/45 dark:text-ink-dark/45">Controla únicamente su visibilidad dentro de UAX CV.</p></div></div>
                <button type="button" role="switch" aria-checked={hidden} onClick={() => setHidden((value) => !value)} className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500', hidden ? 'bg-brand-500' : 'bg-surface2 dark:bg-surface2-dark')}><span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', hidden ? 'translate-x-[22px]' : 'translate-x-0.5')} /></button>
              </section>
            )}
          </div>
        )}

        <DialogFooter className="sticky bottom-0 mt-0 border-t border-line bg-surface/95 px-6 py-4 backdrop-blur dark:border-line-dark dark:bg-surface-dark/95">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="button" onClick={save} disabled={busy}>{busy ? 'Guardando…' : isLinked ? 'Guardar cambios' : 'Enlazar materia'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
