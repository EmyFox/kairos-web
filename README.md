# Kairos · Web

**Interfaz web de Kairos**, el visor académico de Canvas para la **Universidad
Anáhuac Xalapa**: cursos, módulos, tareas, rúbricas, comentarios, checklists de
revisión, producción editorial y seguimiento de programas en una SPA de React.

**Demo en vivo:** <https://kairosuax.click>

**Repositorio:** `EmyFox/kairos-web` · **Stack:** React 18 + Vite + Tailwind CSS 4 + Radix UI + Framer Motion + React Router · **Licencia:** no uso — todos los derechos reservados (ver [`LICENSE`](LICENSE))

> Este repositorio contiene **solo el frontend**. La API (`/api/*`), la
> autenticación, SQLite y la operación viven en un backend privado. El demo en
> vivo usa su propio backend; para desarrollo local, Vite hace proxy de `/api`
> a `http://localhost:8000` (configurable con `UAX_CV_API_PROXY_TARGET`).
>
> Canvas LMS es marca de Instructure, Inc.; UAX y sus logotipos pertenecen a la
> universidad. Ver [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

## Funcionalidades

- **Inicio y catálogo** (`/integracion`): portada con búsqueda, rail de cursos,
  carátulas, filtros y accesos rápidos; paleta de comandos (`Ctrl/⌘ + K`).
- **Curso** (`/course/:courseId/*`): tabla de contenido con módulos, páginas,
  tareas y archivos; lector de contenido enriquecido con enlaces internos de
  Canvas interceptados; rúbricas; progreso de lectura; navegación anterior /
  siguiente y última sección recordada por cuenta.
- **Comentarios y notas**: hilos por bloque y por recurso, menciones a personas
  con autocompletado, no leídos, marcar como visto y resumen por curso.
- **Checklists de revisión**: listas por materia y por ítem, evidencias
  adjuntas, estados, filtros y barra lateral de avance.
- **Producción editorial**: vista por curso (etapas, tareas, estados, fechas,
  responsables, alertas) y línea de producción global en `/produccion`.
- **Equipo**: directorio de personas y roles (`/equipo`), ficha de cada persona,
  asignaciones por materia y por área, con iconografía propia por rol.
- **Programa** (`/programa/:slug`): tablero Kanban, calendario, línea de tiempo,
  tabla, matriz de avance, tareas y actualizaciones del programa.
- **Mi trabajo** (`/mi-trabajo`): tareas, notificaciones y actividad asignada.
- **Administración** (`/users`): usuarios, roles, activación por enlace,
  restablecer contraseña, revocar sesiones y auditoría.
- **Experiencia**: tema claro/oscuro, densidad de interfaz, dispositivo
  simulado (escritorio / tablet / teléfono), preferencias de movimiento,
  atajos de teclado y estados de carga/error cuidados.

## Tecnología

| Pieza | Uso |
|---|---|
| React 18 + React Router 6 | SPA con rutas anidadas por curso y programa |
| Vite 5 + `@vitejs/plugin-react` | Desarrollo, proxy `/api` y build con chunks manuales (`motion`, `radix`, `icons`, `vendor`) |
| Tailwind CSS 4 | Estilos utilitarios y tema |
| Radix UI | Diálogos, menús, selectores, separadores y slots accesibles |
| Framer Motion | Animaciones y transiciones respetuosas de `prefers-reduced-motion` |
| Lucide + Sonner | Iconografía y avisos |
| `node:test` + esbuild | Pruebas unitarias de lógica pura (`npm test`) |

## Desarrollo

Requisitos: **Node.js 20+** y npm 10+.

```bash
npm ci            # instalar dependencias
npm run dev       # servidor de desarrollo en http://localhost:5173 (proxy /api -> :8000)
npm test          # 7 pruebas unitarias de lógica (workspace, programa, última sección, roles, CSV)
npm run build     # build de producción en dist/
npm run preview   # servir dist/ localmente
```

Si tu backend no está en `http://localhost:8000`:

```powershell
$env:UAX_CV_API_PROXY_TARGET = 'http://127.0.0.1:8000'
npm run dev
```

Sin backend, la SPA carga y muestra la pantalla de acceso; las vistas que
consumen `/api/*` necesitan la API de Kairos (privada) para funcionar.

## Rutas principales

| Ruta | Vista |
|---|---|
| `/` | Inicio |
| `/integracion` | Catálogo de cursos |
| `/course/:courseId/*` | Curso (contenido, tareas, archivos, comentarios, checklist, producción, equipo) |
| `/produccion` | Línea de producción global |
| `/equipo` | Directorio de equipo y roles |
| `/programa/:slug` | Programa (tablero, calendario, timeline, tabla, matriz) |
| `/mi-trabajo` | Tareas y notificaciones propias |
| `/users` | Administración de usuarios |
| `/activar/:token` | Activación de cuenta |

## Estructura

```text
├── src/
│   ├── App.jsx                 Rutas, layout y arranque
│   ├── api.js                  Cliente de /api/* (timeout, caché de Canvas, errores)
│   ├── auth.jsx                AuthProvider, sesión y capabilities
│   ├── theme.jsx · brand.js    Tema claro/oscuro y marca
│   ├── components/             111 componentes: curso, programa, workspace, checklists, UI…
│   ├── lib/                    Utilidades puras y hooks (CSV, fechas, atajos, unread…)
│   ├── assets/                 Logos y portadas
│   └── index.css               Tailwind + estilos globales
├── tests/                      Pruebas node:test + fixture team_catalog.json
├── public/                     favicon
├── index.html · vite.config.js · package.json
└── docs/                       Documentación del frontend
```

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/README.md`](docs/README.md) | Índice |
| [`docs/arquitectura.md`](docs/arquitectura.md) | Rutas, capas, cliente API, autenticación, estado y decisiones |
| [`SECURITY.md`](SECURITY.md) | Política de seguridad y qué nunca se publica |
| [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) | Dependencias, marcas y atribuciones |
| [`LICENSE`](LICENSE) | Licencia de no uso — todos los derechos reservados |

## Licencia

**No uso — todos los derechos reservados.** Ver [`LICENSE`](LICENSE).
El código se publica únicamente para consulta y evaluación de portafolio.
**No se concede licencia de uso de ningún tipo:** queda prohibido usar, ejecutar,
instalar, compilar, desplegar, copiar, reproducir, distribuir, publicar,
modificar, adaptar o incorporar el proyecto a otros productos o servicios, con o
sin fines de lucro. Lo único permitido es visualizar el repositorio en GitHub y
citar su enlace con atribución al autor.
