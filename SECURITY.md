# Política de seguridad

**Kairos · Web** es la interfaz (SPA) de Kairos. Todo el código de este
repositorio se ejecuta en el navegador y **no contiene secretos**: las
credenciales de Canvas, la clave de sesión, los usuarios y la base de datos viven
en el backend privado.

## Reglas

- **Nunca** subas al repositorio `.env`, tokens, contraseñas, cookies, claves de
  API ni datos de personas (nombres, correos, matrículas, capturas con datos
  reales). Usa datos sintéticos en pruebas y documentación.
- La API se consume en el mismo origen (`/api/*`); en desarrollo, Vite hace
  proxy a `UAX_CV_API_PROXY_TARGET` (por defecto `http://localhost:8000`).
- No guardes secretos en `localStorage`: las claves `cv-*` solo contienen
  preferencias de interfaz (tema, tamaño de paneles, última sección, borradores
  de caché no sensibles).
- El acceso se controla con la sesión del backend y las *capabilities* del
  usuario (`AuthProvider.can(...)`); no confíes solo en ocultar botones: las
  comprobaciones reales viven en la API.
- Antes de cada commit: `git status --ignored` y revisa que no se cuelen logs,
  `dist/`, `node_modules/` ni archivos locales.

## Dependencias

- Instala con `npm ci` (lockfile) y revisa `npm audit` al actualizar.
- Reporta vulnerabilidades por el canal interno de la oficina; no abras issues
  públicos con datos reales.
