# Notas del proyecto — CS 1.6 CFG Builder

> Cuaderno de bitácora. Se actualiza al terminar cada tarea, para que cualquier
> sesión futura retome el trabajo sin perder contexto.

## Qué es este proyecto

Web para la comunidad de Counter-Strike 1.6 con:
- Portada (`index.html`) y panel de administración (`admin.html`).
- Generador de CFG (`app/cscfgbuilder/`), que el admin actualiza desde su panel.
- Chat global (Firebase/Firestore) en `chat/`.
- Herramientas: generador de GIFs y recortador de audio.

## Cómo levantarlo

- Desarrollo: `start_server.bat` o `node server.js`
- URL local: http://localhost:3333
- Build: no hay (sitio estático servido por Node).

## Estado actual

- Repositorio git con historial. Últimos commits: mejoras del hero
  (botón "EN LÍNEA" animado, usuarios en línea) y del chat global (botón en la
  barra lateral, selector de emojis estilo WhatsApp).
- **Portada principal**: perfil LuvIA 2 (mobile-first) en `index.html`.
  - CSS en `css/`, lógica en `js/perfil/`, datos en `js/perfil/config.js`.
  - Documentación en `PERFIL.md`.
- **Portada anterior**: `clasica.html` (con chat global y acceso al perfil nuevo).
- **Cambios sin confirmar (working tree)** al iniciar esta sesión:
  - `index.html` (ahora `clasica.html`), `style.css`, `chat/widget.css`, `chat/widget.js`
  → Posible trabajo en curso hecho en Antigravity. Revisar antes de commitear.

## Decisiones tomadas

- (6 dic 2026) Se añaden `AGENTS.md` y `NOTAS.md` para conservar contexto entre sesiones.
- (6 dic 2026) La sesión de trabajo se fija en `E:\Web\WEB MINI\CS`.
- (6 dic 2026) Panel admin: la fuente de verdad es el propio
  `app/cscfgbuilder/index.html`; se lee al abrir y solo se reescriben el bloque
  dinámico del sidebar, el client de AdSense y el modal anti-adblock.

## Pendientes

- [ ] Revisar/diferenciar los cambios sin confirmar y decidir si se commitean.
- [ ] Detallar los ajustes pendientes de la web (los que no se podían editar en Antigravity).
- [ ] Revisar el diseño de `luvia2` en un celular real y definir si reemplaza o convive con la portada.

## Historial de cambios

- (6 dic 2026) — Creación de `AGENTS.md` y `NOTAS.md`; exploración inicial del proyecto.
- (6 dic 2026) — Creación de `luvia2/`: variante modular y mobile-first del perfil.
  CSS dividido en 4 archivos, JS en módulos ES, datos en `js/config.js`, iconos SVG
  inline (sin FontAwesome). Probada en local con viewport de 390×780: 6 redes,
  4 proyectos, sin errores de consola y sin desbordamiento horizontal.
  Lighthouse: accesibilidad, buenas prácticas y SEO en 100. Se blindó la animación
  de aparición (clase `.js` + rootMargin) para que el contenido nunca quede oculto.
- (6 dic 2026) — El perfil nuevo pasa a ser la **portada principal** (`index.html`).
  La portada anterior se conserva como `clasica.html` (con chat y botón "Perfil nuevo").
  `luvia2/` se disolvió: CSS en `css/` y lógica en `js/perfil/`; rutas de imagen,
  apps y herramientas ajustadas a la raíz. Verificado en local sin errores.
- (6 dic 2026) — **Chat global integrado** en la portada: botón de burbuja en la
  barra que abre la ventana del chat. Se oculta la barra propia del widget y su
  área de usuario se reubica en la barra del perfil (`css/chat.css` +
  `js/perfil/modules/chat.js`). El widget de `chat/` no se modificó y sigue
  funcionando igual en `clasica.html`. Verificado: abre/cierra, el botón queda
  marcado mientras el chat está abierto (`.is-active` + `aria-expanded`), sin
  errores de consola, sin desbordes y Lighthouse 100 en accesibilidad, buenas
  prácticas y SEO. Pendiente: probar el estado logueado con Google en un celular real.
- (6 dic 2026) — **Panel admin mejorado** (`admin.html` + `server.js`):
  - `GET /api/get-config`: lee el estado real (secciones, AdSense, anti-adblock)
    desde `app/cscfgbuilder/index.html`; el panel ya no parte de valores por defecto.
  - Validación y escape de títulos, iconos, etiquetas y URLs (solo `http(s)://` o `#`).
  - Reordenar secciones y enlaces (↑↓), vista previa del sidebar, aviso de
    "cambios sin guardar" y confirmación antes de salir de la página.
  - Al guardar se crea `index.html.bak` antes de reescribir.
  - Publicación a GitHub con commit **selectivo** (solo `app/cscfgbuilder/index.html`),
    mensaje de commit editable, sin `git add .` y aviso si no hay cambios.
  - Servidor endurecido: contención de rutas (anti path traversal 403), límite de
    body 1 MB, respuestas `no-store`/`nosniff`, bloqueo de `server.js`, `.git`,
    `node_modules` y `.bak`.
  - `style.css`: agregados `.neon-green-text` y `.neon-yellow-text` (el select ya
    los ofrecía pero no existían).
  - Verificado en instancia temporal (puerto 3987): get-config 2 secciones (5+1
    enlaces), guardado roundtrip OK y restaurado, traversal 403, `server.js` 404,
    guardado inválido 400, JS del panel sin errores de sintaxis.
  - Para evitar dudas por caché: el HTML se sirve con `Cache-Control: no-store`
    y el panel muestra una marca visible `v2 · 06/12`.
- (7 dic 2026) — **Panel admin en acordeones** (`v3 · 07/12`): cada bloque del panel
  (secciones, AdSense, anti-adblock, vista previa) ahora es un `<details>` plegable;
  el estado abierto/cerrado se recuerda en `localStorage`. Cada sección del sidebar
  también se pliega y muestra su título y cantidad de enlaces en la cabecera; al
  crear una sección nueva se abre y enfoca el campo de título. El título de la
  cabecera se actualiza mientras se escribe, sin re-renderizar (no se pierde el foco).
- (7 dic 2026) - **El admin pasa a editar todo el sitio** (`v4 · 07/12`). Etapa 1:
  - Nuevo panel **Portada (perfil LuvIA 2)**: nombre, marca, rol, estado, avatar,
    bio, "sobre mí", insignias, datos rápidos, botones CTA y listas de redes y
    proyectos (alta, baja, orden, ícono y color).
  - Nuevo panel **SEO de la portada**: título, descripción, canónica e imagen social.
  - Nuevo panel **Textos del CFG Builder**: título, descripción y subtítulo del logo.
  - `GET /api/get-site`: lee `js/perfil/config.js` en un sandbox `vm` sin acceso a
    Node (1000 ms de timeout) y extrae el SEO de `index.html` y los textos del builder.
  - `POST /api/save-all`: valida todo, reescribe `js/perfil/config.js` desde plantilla,
    aplica el SEO en `index.html` y los textos en `app/cscfgbuilder/index.html`;
    deja `.bak` de los tres archivos antes de escribir.
  - Validaciones: nombre obligatorio, máximo de 6 CTA / 10 datos / 12 redes / 20
    proyectos, íconos de una lista cerrada, color hex y `rgb` derivado, URLs solo
    `http(s)://`, `#ancla` o rutas relativas.
  - Publicación a GitHub ahora con allowlist de tres archivos (`index.html`,
    `js/perfil/config.js`, `app/cscfgbuilder/index.html`), nunca `git add .`.
  - La marca de la portada (`js/perfil/main.js`) se arma desde `profile.first` y
    `profile.last`, así el cambio de nombre se ve también en la cabecera.
  - Verificado en instancia temporal (3988): get-site OK, guardado roundtrip sin
    pérdida (perfil, redes, proyectos y acentos idénticos), rechazo 400 con
    `javascript:` y canónica `ftp://` sin tocar el disco, backups creados, portada
    renderizada con el rol editado y builder con textos aplicados. Datos de prueba
    restaurados después.
  - Ojo al publicar: `index.html`, `css/` y `js/perfil/` todavía no están
    trackeados en git; el primer commit selectivo los va a agregar.
- (7 dic 2026) - **Etapa 2 del editor: portada clásica y herramientas** (`v5 · 07/12`):
  - `clasica.html` dejó de tener contenido duplicado: ahora el nombre, rol, bio,
    insignias, redes y proyectos se generan desde los mismos datos de la sección
    **Portada**. Se marcaron las zonas con comentarios `CLASICA_SOCIALS_*` y
    `CLASICA_APPS_*`; el servidor las regenera con los íconos de FontAwesome.
  - Nuevo panel **Portada clásica**: etiqueta superior y SEO propio (`<title>`,
    descripción, canónica, Open Graph y Twitter Card), para no competir con el
    SEO de `index.html`.
  - Nuevo panel **Herramientas**: título de pestaña, descripción SEO (se inserta
    el `<meta name="description">` si falta) y encabezado/subtítulo visibles de
    Audio Trimmer y GIF Maker.
  - `PUBLISH_PATHS` pasó a seis archivos: `index.html`, `clasica.html`,
    `js/perfil/config.js`, `app/cscfgbuilder/index.html` y las dos herramientas.
  - Verificado en instancia temporal (3988): get-site con clásica y herramientas,
    guardado roundtrip, **idempotencia** en los seis archivos (segundo guardado
    idéntico byte a byte), 6 tarjetas de redes + 4 apps generadas en `clasica.html`,
    panel con 9 secciones y sin errores de consola. Datos de prueba restaurados.
  - Pendiente: el sub-app de Grafiti (build SvelteKit) no se edita desde el panel.
- (7 dic 2026) - **Nuevo `NOTA-ANTIGRAVITY.md`**: plan maestro completo para el
  siguiente agente. Incluye reglas de trabajo, mapa de archivos, contrato de las
  APIs, deuda técnica priorizada y 9 fases (seguridad, fuente única de datos, SEO,
  rendimiento, accesibilidad, calidad, PWA, despliegue) con criterios de
  aceptación, protocolo de verificación y Definition of Done. También se agregó
  el puntero en `AGENTS.md`.
- (9 dic 2026) - **Luvia Chat v5: registro obligatorio + mensajes privados (DMs)**:
  - `chat/widget.js`: pantalla obligatoria de acceso (`#lc-auth-gate`) solo con
    **Iniciar sesión con Google** (a pedido del dueño). Sin sesión activa no se
    inician suscripciones a Firestore.
  - Navegación por pestañas dentro del chat: **Global**, **Privados** (bandeja de
    hilos 1 a 1 con contador de no leídos) y **Usuarios** (directorio con buscador
    para iniciar privados incluso con usuarios offline). Clic en cualquier usuario
    (en conectados, directorio o chat global) abre el chat privado.
  - Botón de **Cerrar sesión** en la barra y en el modal de perfil, bloqueo/desbloqueo
    de usuarios (`users/{uid}.blockedUids`), cooldown anti-spam (1.2s) y corrección
    del comando `/clear` para cumplir las reglas de Firestore.
  - `chat/firestore.rules`: lectura y escritura restringidas a usuarios autenticados
    (`isSignedIn()`), colección `users/{uid}` y colección `dm-threads/{threadId}`
    aislada estrictamente a sus dos participantes.
  - `chat/widget.css` y `css/chat.css`: estilos neón para el auth gate, pestañas,
    bandeja de privados, directorio, bloqueo, logout y badge de no leídos en `#chat-btn`.
  - Verificado en servidor temporal (`PORT=3988`) con `node --check` y navegador
    (portada nueva desktop + móvil 390px y `clasica.html`): 0 errores de consola,
    auth gate bloqueando mensajes, validación en español y sidebar integrado.
  - **Acción manual requerida en Firebase Console:**
    - Copiar y publicar las nuevas reglas de `chat/firestore.rules` en *Firestore Database → Reglas*.
- (9 dic 2026) - **Botón Upload a GitHub solo para admin (Luvia)**:
  - `index.html`: agregado `#upload-github-btn` (oculto por defecto con `hidden`)
    justo a la izquierda de `#chat-btn`.
  - `chat/widget.js`: emite el evento `luvia:auth` y `window.__luviaAuth` indicando
    si el usuario autenticado es admin (`myluvia.gg@gmail.com`).
  - `js/perfil/modules/chat.js` + `css/chat.css`: muestra `#upload-github-btn` solo
    cuando Luvia está logueada; al hacer clic pide mensaje de commit y llama a
    `POST /api/publish-github` con `scope: "full"`.
  - `server.js`: soporte para `scope: "full"` con allowlist explícita del sitio
    (`FULL_PUBLISH_PATHS`), excluyendo `.bak`, `node_modules/` y `app/grafiti/`.
  - Nota: reiniciar el servidor local (`node server.js` en 3333) para tomar el
    cambio de `server.js`.
- (9 dic 2026) - **Notificación e indicador "escribiendo..." en tiempo real**:
  - `chat/widget.js`: escribe `typingIn`/`typingAt` en `online-users/{uid}`
    (throttled cada 2.5 s, auto-limpieza a los 3.5 s, al enviar o al salir) sin
    requerir nuevas colecciones ni cambios en `firestore.rules`.
  - Muestra indicador animado dentro del chat (`#lc-typing-bar`, Global y DMs) y
    una pill flotante neón (`#lc-typing-pill`) + pulso en `#chat-btn` cuando
    alguien escribe mientras el chat está cerrado; al tocarla abre esa conversación.
- (9 dic 2026) - **Acceso directo a Fábrica de Imprimibles (LuvIA)** en portada:
  - `js/perfil/config.js`, `js/perfil/modules/icons.js`, `js/perfil/modules/projects.js`:
    agregada la tarjeta **Fábrica de Imprimibles** (icono `printer`, chip `LOCAL`,
    abre en nueva pestaña `http://127.0.0.1:8000`). El proyecto hermano se renombró
    a `e:\Web\WEB MINI\luvia-imprimibles` con branding **LUVIA GG · Imprimibles**.
- (12 dic 2026) - **Reparación de GitHub Pages + botón de publicación automático**:
  - Causa de la caída en `luviagg.github.io`: el commit `6a0a911` subió `index.html`
    nuevo sin trackear `css/` ni `js/perfil/main.js` / `js/perfil/modules/`.
  - `js/perfil/modules/chat.js` y `admin.html`: se quitó el `prompt()` al publicar
    para que el botón suba automáticamente en 1 clic con mensaje con fecha/hora y
    `scope: "full"`.
  - `server.js`: `publishToGitHub` ahora usa `FULL_PUBLISH_PATHS` por defecto
    (solo restringe a `PUBLISH_PATHS` si se pasa explícitamente `scope: "minimal"`),
    evitando futuras publicaciones incompletas.
  - Publicados a `origin/main` todos los archivos faltantes (`css/`, `js/perfil/`,
    `chat/`, `style.css`, `admin.html`, `server.js` y documentación).
- (19 dic 2026) - **Portfolio profesional LuvIA GG (`index.html`, `css/`, `js/perfil/`, SEO y OG)**:
  - **Rediseño Bento/Editorial responsive** (`css/layout.css`, `css/components.css`, `index.html`):
    - Ancho de escritorio ampliado a `1040px` con navegación fija en la barra superior (`#desktop-nav`, ocultando `#chipnav` en escritorio), barra de progreso de lectura en CSS puro (`animation-timeline: scroll()`) y grilla sutil sobre la aurora neón.
    - **Hero asimétrico** (`js/perfil/modules/hero.js`): copy profesional a la izquierda + avatar con anillo neón y métricas reales verificables (2×2) a la derecha.
    - **Catálogo de proyectos filtrable** (`js/perfil/modules/projects.js`, `js/perfil/portfolio.js`): filtros por categoría con View Transitions nativas, badges de stack técnico y ocultamiento automático de apps `LOCAL` (`127.0.0.1`) cuando el sitio corre fuera de `localhost`.
    - **Nuevas secciones** (`js/perfil/modules/portfolioSections.js`): **Especialidades** (3 tarjetas) y **Contacto directo** (Discord, botón directo al chat en vivo e Instagram, sin exponer correo personal) en 2 columnas junto a *Sobre mí*.
    - Limpieza de contenido en `js/perfil/config.js` (se quitó el Rickroll de OnlyFans y se profesionalizó el copy manteniendo compatibilidad total con `admin.html` y `server.js`).
  - **SEO, OG y 404 profesional**:
    - Corregidos `canonical` y `og:url` a `https://luviagg.github.io/`, agregado JSON-LD (`Person` + `WebSite`), `robots.txt` (bloqueando `/admin.html`), `sitemap.xml` y `404.html` real con estética neón (sin redirect JS).
    - Creado `scripts/generate-og.mjs` y generada la placa social real `img/og-1200x630.png` (`1200×630`).
    - Sumados `robots.txt` y `sitemap.xml` a `FULL_PUBLISH_PATHS` en `server.js`.
  - **Verificación:** backup en `%TEMP%\luvia-pro-backup-20261219-022811`, `node --check server.js` OK, `admin.html` scripts OK, endpoints `GET /api/get-site`, `/robots.txt`, `/sitemap.xml`, `/img/og-1200x630.png` y `/404.html` en HTTP 200 sobre servidor temporal (`PORT=3988`), y verificación visual en navegador (1280×800 y 390×844 sin desborde horizontal ni errores de consola, filtros y cambio de acento probados). Pendiente: publicar cambios cuando el dueño lo indique.
- (29 dic 2026) - **Generador de Grafitis CS 1.6 mejorado (calidad HD + 14,336 px)** (`js/app.js`, `app/cscfgbuilder/index.html`):
  - Límite subido de `12,288 px` al máximo real de GoldSrc (**`14,336 px`**, ej. `112×128`, `112×112`, `224×64`), con selector para alternar al modo clásico (`12,288 px`).
  - Nuevo buscador de dimensiones óptimas (`computeOptimalSpraySize`) sobre toda la grilla de múltiplos de 16 (`16..256`), evitando deformar imágenes cuadradas o panorámicas.
  - Redimensionado con filtro **Lanczos3** en RGBA premultiplicado (evita halos oscuros en bordes transparentes) + opción de realce de nitidez (*Unsharp Mask*).
  - Cuantización perceptual de **255 colores** + índice 255 transparente (`0,0,255`) con Median Cut ponderado + refinamiento K-means + **dithering Floyd-Steinberg serpentino** (con toggles de Dithering, Nitidez HD y Pixel Art).
  - Vista previa real en `#spray-canvas` mostrando el resultado indexado exacto (paleta final + dithering + transparencia) y nombre de lump WAD3 corregido a `"{LOGO"`.
  - **Verificación:** `node --check js/app.js` OK, tests unitarios de dimensiones/paleta/dithering OK, y prueba completa en navegador en `http://localhost:3333/app/cscfgbuilder/` subiendo PNG 256×256 con transparencia (`112×112 px`, `12,544 px`, `17.1 KB`, sin errores de consola).
- (29 dic 2026) - **Enlace directo de "Grafiti Maker" al generador propio** (`js/perfil/config.js`, `js/perfil/portfolio.js`, `clasica.html`, `admin.html`, `js/app.js`):
  - La tarjeta **Grafiti Maker** ahora apunta a `app/cscfgbuilder/?tool=graffiti` (en lugar del proyecto de terceros `app/grafiti/img2tempdecal-main/web/`), con badge `HD · WAD3` y stack `JavaScript · Lanczos3 · WAD3`.
  - `js/app.js` lee `?tool=...` (o `#hash`) al arrancar para abrir directamente la pestaña **Generador de Grafiti**.
  - Restaurado el enlace troll **OnlyFans (`@luviagg (VIP)`)** con Rickroll en `js/perfil/config.js` a pedido del dueño.
- (29 dic 2026) - **Portada simplificada sin presentaciones** (`index.html`, `css/components.css`, `js/perfil/config.js`, `js/perfil/main.js`, `js/perfil/modules/hero.js`, `js/perfil/modules/nav.js`):
  - Eliminadas las secciones de relleno estilo portfolio dev (*Especialidades*, *Sobre mí*, *Contacto profesional*, métricas de hero y copy de "Productora Digital / Desarrolladora").
  - Cabecera reducida a un hero compacto (avatar neón + `LUVIA GG` + subtítulo corto + botones `Herramientas` y `Redes`), seguido directo por **Herramientas** y **Redes** (incluyendo OnlyFans).
  - SEO, OG y footer actualizados a `Luvia GG · Herramientas CS 1.6 & Redes`.
- (29 dic 2026) - **Nueva pestaña y página dedicada "Sobre mí"** (`sobre-mi.html`, `js/perfil/modules/nav.js`, `index.html`, `server.js`):
  - Agregada la pestaña **Sobre mí** en la barra de navegación (escritorio, chips móviles y footer) que abre `sobre-mi.html`.
  - `sobre-mi.html` usa 100% las mismas clases CSS que la portada (`hero--compact`, `about`, `facts`, `caps-grid`, `cap-card`), incluye la sección **Quién soy** (editable vía `profile.about` en `admin.html`) y 6 tarjetas de **Gustos & Hobbies** (Tiendas Online, Gaming & CS 1.6, Apps por distracción, Mis gustos, Comunidad & Redes, Ideas y proyectos).
  - Sumada `sobre-mi.html` a `FULL_PUBLISH_PATHS` en `server.js`.
- (29 dic 2026) - **Corrección de pantallazos blancos y saltos bruscos de CSS entre pestañas** (`css/base.css`, `css/components.css`, `index.html`, `sobre-mi.html`, `clasica.html`, `app/cscfgbuilder/index.html`):
  - Agregado `<style>html,body{background:...}</style>` inline al inicio del `<head>` en las 4 páginas + `@view-transition { navigation: auto; }` en `css/base.css` para transiciones suaves sin pantallazo blanco al cambiar de página.
  - Agregado `scrollbar-gutter: stable;` en `html` para eliminar el salto horizontal de 10 px entre páginas con y sin scrollbar.
  - Pre-renderizados los links de navegación (`Herramientas`, `Redes`, `Sobre mí`) directo en el HTML de `index.html`, reservada altura en `#hero-mount` (`min-height: 140px`) y quitado `.reveal` de las primeras secciones visibles para eliminar saltos verticales al cargar.
  - Corregido `.fact` (`display: flex; flex-direction: column;`) en `css/components.css` y `.fact__val` → `.fact__value` en `sobre-mi.html`.
  - Agregada fila horizontal de iconos de redes sociales (`.social-strip` / `.social-pill`) justo debajo de la tarjeta cabecera en `sobre-mi.html`, alimentada dinámicamente desde `socials` en `js/perfil/config.js`.
  - **Optimización anti-pantallazos (segunda pasada):** `::view-transition { background: #07090f; }` y `view-transition-name: appbar` fija sin animación; eliminado `background-attachment: fixed` en `css/base.css` y `filter: blur(95px)` en `.aurora span` (reemplazado por `radial-gradient` puro acelerado por GPU); `class="has-chat"` directo en `<html>` para evitar flash de `#lc-bar`; Google Fonts no bloqueante después de los CSS locales; `<link rel="modulepreload">` para módulos críticos y `min-height: 44px` en `.social-strip`.
- (30 dic 2026) - **Nueva app "¿Cuánto Falta?" (`app/cuantofalta/`)**:
  - Creados `app/cuantofalta/index.html`, `style.css`, `data.js` y `app.js` con estética LuvIA GG (dark neón, acentos rosa/cian/verde sincronizados con `localStorage`).
  - Cuenta regresiva en vivo con fila superior **DÍAS / MESES / AÑOS** (diferencia exacta de calendario) y fila inferior **HORAS : MINUTOS : SEGUNDOS**, más título, país/categoría y fecha exacta abajo.
  - Calendario completo de **Argentina** por defecto (30 fechas: feriados inamovibles, trasladables, no laborables y fechas especiales; cálculo dinámico de Pascua/Carnaval y n-ésimos domingos para cualquier año).
  - Gestión de **otros países** (Uruguay, Chile, México, Colombia, Perú, España, Brasil, Paraguay, Estados Unidos), **fechas propias** (con hora, repetición anual, emoji, color y nota), opción **Desde cero** (limpia todo para empezar en blanco) y vista **Calendario mensual** interactiva.
  - Persistencia en `localStorage` (`luvia_cuantofalta_v1`) con **aviso visible de guardado local** y botones de **Exportar / Importar JSON** para copias de seguridad.
  - Integrada en portada (`js/perfil/config.js`, `js/perfil/portfolio.js`, `js/perfil/modules/icons.js`), `admin.html` (`calendar`), `server.js` (`PROJECT_ICONS`, `FA_PROJECT_ICONS`, `FULL_PUBLISH_PATHS`) y `sitemap.xml`.
  - **Verificación:** `node --check` en `server.js`, `data.js`, `app.js` y script de `admin.html` OK; `GET /api/get-site` OK; probado en servidor temporal (`PORT=3988`) y navegador (escritorio 1280×800 y móvil 390×844): 0 errores de consola, 0 desborde horizontal, carga inicial en "Año Nuevo", toggle de países, creación de fecha propia, calendario mensual y tarjeta en portada verificados. Pendiente: publicar cuando el dueño lo indique.
  - **Calendario uniforme estilo sistema (ajuste visual):** grilla estricta `repeat(7, minmax(0, 1fr))` con 42 casilleros de alto fijo (`54px` escritorio / `46px` móvil) sin textos largos dentro de las celdas; inicio de semana y encabezados según el idioma/sistema del usuario (`Intl.Locale` / `Intl.DateTimeFormat`); casilleros resaltados por tipo (`Hoy`, `Feriado / Fecha patria`, `Fecha propia`, `Ambas`) con leyenda inferior y detalle al hacer clic.
  - **Tema blanco predeterminado + botón "Crear calendario":** se agregó tema claro (`data-theme="light"` por defecto, persistido en `luvia_cuantofalta_theme`) con selector Claro/Oscuro en la barra superior, y se renombró "Desde cero" a **Crear calendario** para crear un calendario totalmente limpio.
  - **Navegación superior + pantalla principal gigante + vista Reloj:** la portada de la app ahora muestra solo la barra superior (`Cuenta regresiva | Próximas fechas | Calendario | Reloj`) y el conteo en tamaño grande centrado a pantalla completa; la gestión de fechas/países aparece solo en `Próximas fechas` y `Calendario`, y se sumó la vista **Reloj** gigante con selector **Digital** (24 hs / 12 hs) y **Analógico** (SVG de 60 marcas y agujas en vivo) más botón de pantalla completa. Verificado en escritorio y móvil (390 px) con 0 errores de consola.
- (30 dic 2026) - **Nueva suite "Mini Apps (7 en 1)" (`app/miniapps/`)**:
  - Creados `app/miniapps/index.html`, `style.css`, `app.js` y 7 módulos ES en `app/miniapps/modules/`:
    1. `ruleta.js` — Ruleta de decisiones en Canvas 2D con presets (*Comidas AR*, *Mapas CS 1.6*, *Sí/No*, *Qué ver*), sonido Web Audio mutable y editor de opciones.
    2. `ahorro.js` — Contadores de ahorro/gasto acumulado en vivo segundo a segundo.
    3. `reflejos.js` — Test de reflejos en ms, test CPS de 5 segundos y Mini Aim de 15 objetivos con récords locales.
    4. `ambiente.js` — Mezclador de ruido ambiente 100% Web Audio API (Lluvia, Viento, Fogata, Olas, Ruido marrón, Ruido blanco) + presets + temporizador de apagado.
    5. `oraculo.js` — Bola 8 Mágica Argentina con animación e historial de consultas.
    6. `progreso.js` — Barras de progreso en vivo con 6 decimales (Año, Mes, Semana, Día, Camino al finde).
    7. `contadores.js` — Contadores rápidos (`+1` / `-1` / reset) para mates, agua, headshots, etc.
  - Tema blanco predeterminado + selector Claro/Oscuro, guardado 100% local (`luvia_miniapps_v1`) con Exportar/Importar JSON y soporte de rutas con `#hash`.
  - Integrada en portada (`js/perfil/config.js`, `js/perfil/portfolio.js`, ícono `sparkles` en `icons.js`), `admin.html`, `server.js` y `sitemap.xml`.
  - **Verificación:** `node --check` en `server.js` y los 8 módulos JS OK; probado en navegador (`http://localhost:3333/app/miniapps/` y portada): las 7 pestañas, cambio de tema y tarjeta en portada verificados con 0 errores de consola.
- (30 dic 2026) - **Nueva app "PIXEL" (`app/pixel/`) — Lienzo colaborativo 100×100 (1 píxel / min)**:
  - Creados `app/pixel/index.html`, `style.css` y `app.js`: lienzo interactivo de `100×100` píxeles con zoom suave (rueda, botones y pinch táctil), paneo con arrastre, grilla opcional, paleta de 24 colores, retícula de selección con coordenadas y autor, descarga en PNG (`1000×1000`), tema Claro/Oscuro y temporizador estricto de **1 píxel por usuario cada 1 minuto**.
  - Conectado a Firebase (`chat-30dcb`) usando 16 chunks `25×25` (`pixel-chunks/c_0_0..c_3_3`) y `pixel-cooldowns/{uid}` en tiempo real con inicio de sesión con Google, más **fallback automático a Modo Local** (`localStorage`) si aún no se publicaron las reglas en Firebase Console.
  - Reglas de seguridad agregadas a `chat/firestore.rules` (lectura pública del lienzo, escritura autenticada con validación de cooldown de 60 segundos en servidor).
  - Integrada en portada (`js/perfil/config.js`, `js/perfil/portfolio.js`, ícono `grid` en `icons.js`), `clasica.html`, `admin.html`, `server.js` y `sitemap.xml`.
  - **Ampliación a `500×500` (250.000 píxeles):** subido de `100×100` a `500×500` en 100 chunks `50×50` (`c_0_0..c_9_9`), con culling por viewport en Canvas para mantener 60 FPS, zoom `0.8×–32×` y descarga PNG `2000×2000`. Reglas actualizadas en `chat/firestore.rules`.
  - **Modo Admin sin cooldown + mensajes de 26 caracteres + tapar píxeles:** `myluvia.gg@gmail.com` pinta sin espera de 1 minuto (UI + Firestore rules); cada píxel acepta un mensaje opcional de hasta 26 caracteres visible en el HUD al pasar el cursor o seleccionar; cualquier usuario puede sobrescribir/tapar píxeles ajenos ("Tapar píxel" + toast).
  - **Lienzo panorámico `800×450` + globitos flotantes + doble clic:** ampliado a formato widescreen `16:9` (`800×450` = 360.000 píxeles en 144 chunks `50×50`); al hacer clic en un píxel aparecen 3 globitos flotantes (**💬 Texto**, **🎨 Color**, **✓ Pintar**); doble clic pinta directo con el color guardado en `localStorage`; el mensaje se resetea automáticamente en cada pintada. Reglas actualizadas en `chat/firestore.rules`.




