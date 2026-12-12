# Instrucciones del proyecto

## Contexto

- Proyecto: **CS 1.6 CFG Builder** - web para la comunidad de Counter-Strike 1.6 (en español).
- Origen: creada con Antigravity.
- Registro de avances y pendientes: ver `NOTAS.md`.
- **Plan maestro para profesionalizar el sistema: ver `NOTA-ANTIGRAVITY.md` (leer antes de empezar).**

## Mapa del proyecto

- `index.html` — **portada principal**: perfil LuvIA 2 (mobile-first, modular).
- `clasica.html` — portada anterior (versión clásica, con chat global).
- `admin.html` — panel de administración (redes, secciones, publicidad).
- `app/cscfgbuilder/index.html` — aplicación principal (generador de CFG).
  - El panel admin reescribe su bloque `#social-networks-dynamic-section` vía API.
- `css/` — estilos del perfil nuevo: `tokens`, `base`, `layout`, `components`.
- `js/perfil/` — lógica del perfil nuevo (módulos ES). Datos en `js/perfil/config.js`.
  - Ver `PERFIL.md`.
- `chat/widget.js` + `chat/widget.css` — chat global (Firebase/Firestore; ver `chat/firestore.rules`).
  - Se usa en `clasica.html` (barra propia) y en la portada (integrado vía `css/chat.css` + `js/perfil/modules/chat.js`).
- `js/` — lógica antigua del sitio (CFG builder):
  - `app.js` (principal), `ui.js`, `data.js`, `security-checker.js`, `partner-loader.js`.
- `style.css` — hoja de estilos de la versión clásica (~97 KB).
- `tools/` — herramientas: `gif-generator/` y `audio-trimmer/`.
- `app/grafiti/img2tempdecal-main/` — proyecto de terceros importado (Svelte/Rust/WASM). **No modificar** salvo petición expresa.
- `server.js` — servidor propio con `http` nativo en el puerto **3333**.
  - Incluye `POST /api/save-networks`, que reescribe `app/cscfgbuilder/index.html`.

## Cómo levantarlo

- Doble clic en `start_server.bat`, o en terminal: `node server.js`
- URL local: <http://localhost:3333>
- No hay build: es HTML/CSS/JS estático servido por Node. No existen scripts `dev`/`build`.
- Nota: `express` aparece en `package.json` pero `server.js` no lo usa (usa `http` nativo).

## Convenciones

- Mantener el estilo visual (tema neón) y el idioma español existentes.
- No editar `node_modules/` ni el código de terceros en `app/grafiti/`.
- La sección dinámica de redes/publicidad la genera `admin.html`; editarla a mano se sobrescribe.
- Cambios pequeños, claros y verificables; explicar qué se tocó.
- Antes de terminar una tarea, actualizar `NOTAS.md` (qué se hizo, decisiones y pendientes).

## Verificación

- Levantar el servidor y abrir <http://localhost:3333>.
- Revisar la consola del navegador (errores JS) y probar la página tocada:
  portada, `admin.html`, `app/cscfgbuilder/`, chat global y herramientas.
