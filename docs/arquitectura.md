# Arquitectura del frontend

Kairos · Web es una **SPA React 18 + Vite** que consume la API de Kairos en el
mismo origen (`/api/*`). No tiene backend propio ni secretos: la sesión y los
permisos los valida la API.

```text
Navegador
┌─────────────────────────────────────────────────────────────────────┐
│  App.jsx (rutas + layout)                                           │
│   ├── AuthProvider (auth.jsx)  →  /api/me, login, logout, caps      │
│   ├── api.js                   →  fetch('/api/…') + timeouts/caché  │
│   ├── CourseShell / CourseList / ProgramView / TeamDirectory / …   │
│   └── components/ui, lib/, theme, motionPref                        │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ /api/*  (proxy de Vite en desarrollo)
                      Backend privado de Kairos (no incluido)
```

## Rutas (`src/App.jsx`)

| Ruta | Componente | Qué hace |
|---|---|---|
| `/` | `StartPage` | Inicio con accesos y redirección a última sección. |
| `/integracion` | `CourseList` | Catálogo de cursos, búsqueda y carátulas. |
| `/produccion` | `WorkspaceHome (linesOnly)` | Línea de producción global. |
| `/equipo` | `TeamDirectory` | Directorio de personas, roles y asignaciones. |
| `/course/:courseId/*` | `CourseShell` | Curso: contenido, tareas, archivos, comentarios, checklists, producción, equipo y logs. |
| `/mi-trabajo` | `MyWorkView` | Tareas y notificaciones de la persona usuaria. |
| `/programa/:slug` | `ProgramView` | Tablero, calendario, timeline, tabla y matriz de avance del programa. |
| `/activar/:token` | `ActivationScreen` | Activación de cuenta con token. |
| `/users` | `UsersAdmin` | Administración de usuarios y auditoría. |
| `*` | redirección a `/` | Rutas desconocidas. |

`CommandPalette` y los atajos (`lib/useHotkeys`, `ShortcutsHelp`) están
disponibles de forma global.

## Cliente de API (`src/api.js`)

- `request()` centraliza `fetch('/api/…')`: **timeout de 20 s** con
  `AbortController`, cabecera JSON, normalización de errores
  (`status`, `code`, `retryable`, `retryAfterMs`) y evento
  `uax:session-expired` cuando la API responde 401.
- **Caché de Canvas**: respuestas del proxy de Canvas en memoria (TTL 5 min,
  límite 60 entradas) con `prefetchCanvas`, `peekCanvasCache` y
  `fetchAssignmentFull`.
- Funciones agrupadas por dominio: cursos y catálogo, progreso, equipo y
  directorio, checklists y evidencias, producción y tareas, programa,
  comentarios y menciones, usuarios y auditoría, imágenes de curso y archivos.
- Las URL de archivos pasan por `/api/file?url=…` y las carátulas por
  `/api/course-image/:id` para que el navegador nunca hable directo con Canvas.

## Autenticación y permisos (`src/auth.jsx`)

- `AuthProvider` mantiene `user`, `loading`, `notice`; al montar llama a
  `/api/me` y escucha `uax:session-expired`.
- `login`, `logout`, `getMe` viven en `api.js`; la sesión la mantiene el backend.
- `can(capability)` comprueba `user.capabilities` para mostrar u ocultar
  acciones; **la API siempre vuelve a validar**.
- La pantalla de acceso (`LoginScreen`) y la de activación
  (`ActivationScreen`) son las únicas visibles sin sesión.

## Estado y utilidades

- **Sin store global**: el estado de servidor se carga por vista con hooks y
  `fetch`; el estado de interfaz vive en componentes y en `localStorage`
  (`cv-theme`, `cv-content-theme`, `cv-device`, `cv-sidebar-*`,
  `cv-anim-off`, última sección por cuenta, borradores de UI).
- `src/lib/` reúne lógica pura y testeable: `workspace.js` (producción,
  alertas, líneas), `programUtils.js` (fechas, CSV, plan, capturas, riesgo),
  `lastSection.js`, `checklist.js`, `courseSummary.js`, `reveal.js`,
  `motionPref.js`, `useUnread`, `useResourceNav`, `useMentionable`, etc.
- `src/components/workspace/` y `src/components/program/` separan los dos
  espacios de trabajo grandes; `components/ui/` contiene primitivos de interfaz
  (botón, diálogo, inputs, marca, animaciones de cortina).

## Build y rendimiento

- `vite.config.js` define `manualChunks`: `motion`, `radix`, `icons` y
  `vendor`, además de `index` y chunks por vista (carga diferida con
  `React.lazy`).
- Proxy de desarrollo: `/api` → `UAX_CV_API_PROXY_TARGET`
  (`http://localhost:8000` por defecto).
- Animaciones respetan `prefers-reduced-motion` y la preferencia local
  `cv-anim-off`.

## Pruebas

`tests/workspace.test.cjs` usa `node:test` y compila los módulos fuente con
`esbuild` para probar lógica sin navegador:

1. Panel de producción (líneas sin materias, ciclos, cero vs. ausencia).
2. Alertas agregadas y alcance de tareas visibles.
3. Independencia de plan, capturas y riesgo en las vistas del programa.
4. Calendario (eventos del mismo día, terminados fuera).
5. Última sección por cuenta sin conservar materias ni programas.
6. Catálogo de roles: todos los iconos existen y las áreas tienen marcador
   (fixture `tests/fixtures/team_catalog.json`, copia del catálogo del backend).
7. CSV: ceros iniciales, faltantes y neutralización de fórmulas.

```bash
npm test       # 7/7
npm run build  # verificado
```
