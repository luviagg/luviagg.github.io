# Nota para Antigravity — Plan maestro para profesionalizar la web

> **Fecha:** 7 de diciembre de 2026
> **Autor:** sesión de trabajo anterior (OpenCode)
> **Destinatario:** Antigravity (agente de IA que continúa el proyecto)
> **Estado del repo:** cambios locales sin commitear. No publicar sin permiso del dueño.
> **Bitácora oficial:** `NOTAS.md` (leerla antes y actualizarla al terminar).

---

## 0. Cómo usar esta nota

Esta nota es la hoja de ruta completa. Está pensada para que la sigas **en orden**, sin saltarte las fases de seguridad. Cada fase tiene tareas concretas y criterios de aceptación verificables. Si algo no se puede hacer, no lo inventes: anotalo como bloqueante en `NOTAS.md`.

**Objetivo final:** que el sitio deje de ser un conjunto de páginas que funcionan y pase a ser una **web profesional**: una sola fuente de datos, SEO correcto, rendimiento alto, accesible, segura, testeada, desplegable con rollback y un panel de administración que no requiera tocar código.

Mantené siempre:
- El **idioma español** (es-AR) y el tono actual.
- La **identidad visual neón/cyber** existente (rosa/cian/verde, glass, glow). No rediseñes a algo genérico.
- Los cambios **pequeños, explicables y verificables**.

---

## 1. Reglas de oro (no negociables)

1. **No commitear ni publicar sin pedido explícito del dueño.** Nada de `git push`, `firebase deploy` ni `npm publish` por iniciativa propia.
2. **No tocar** `node_modules/`, `app/grafiti/` (proyecto de terceros Svelte/Rust/WASM) ni `app/grafiti/img2tempdecal-main/`.
3. **Antes de escribir archivos del sitio**, generar backup (`.bak` o copia en temp) y poder restaurar byte a byte.
4. **UTF-8 sin BOM** en todo. PowerShell muestra mal los acentos y emojis: eso es artefacto de consola, **no** corrupción. Verificá con Node (`fs.readFileSync(..., 'utf8')`), no con `Get-Content` sin `-Encoding UTF8`.
5. **Validar en el servidor**, no solo en el navegador. Toda URL, color, ícono y texto debe pasar por allowlist/sanitización.
6. **No romper el contrato de las APIs** (ver §2.3). Si hay que cambiarlo, hacelo compatible o actualizá admin y server en el mismo cambio.
7. **No usar `git add .`**. La publicación usa allowlist explícita.
8. **Probar en una instancia temporal** (por ejemplo `PORT=3988`), nunca reiniciar ni pisar el servidor del dueño en `3333` sin avisar.
9. **Actualizar `NOTAS.md`** al terminar cada fase: qué se hizo, decisiones, pendientes y cómo se verificó.
10. **Cada cambio de UI debe ser visible y comprobable.** El dueño ya se quejó de "no ver mejoras": mostrá captura/estado, versión visible en el panel y resultado concreto.

---

## 2. Estado actual del proyecto

### 2.1 Qué es

Sitio personal de **Luvia GG** con dos portadas y varias apps:

- Portada nueva **LuvIA 2** (`index.html`), mobile-first, modular, datos en ESM.
- Portada **clásica** (`clasica.html`) con chat global.
- **CFG Builder** (`app/cscfgbuilder/index.html`), generador de configs de CS 1.6.
- Herramientas: **Audio Trimmer** y **GIF Maker**.
- Sub-app de terceros: **Grafiti Maker** (no editable desde el panel).
- Panel **admin** (`admin.html`) + servidor Node propio (`server.js`).

### 2.2 Mapa de archivos

| Ruta | Rol | Notas |
|---|---|---|
| `index.html` | Portada LuvIA 2 | SEO de portada; contenido lo renderiza `js/perfil/main.js` |
| `clasica.html` | Portada clásica | Tiene marcadores que el server regenera |
| `admin.html` | Panel de administración | v5 · 9 secciones plegables |
| `server.js` | Servidor HTTP nativo + APIs + publicación | ~42 KB, monolito |
| `js/perfil/config.js` | **Fuente única de datos** | `profile`, `socials`, `projects`, `accents` |
| `js/perfil/main.js` | Boot de la portada | Marca desde `profile.first/last` |
| `js/perfil/modules/*` | Módulos de UI | `hero`, `links`, `projects`, `about`, `nav`, `theme`, `share`, `reveal`, `chat`, `icons`, `helpers`, `ui` |
| `css/tokens.css` · `base.css` · `layout.css` · `components.css` · `chat.css` | Estilos de la portada nueva | ~20 KB en total |
| `style.css` | Estilos legacy (clásica + builder) | ~97 KB, deuda técnica |
| `app/cscfgbuilder/index.html` | Builder | El server reescribe sidebar, AdSense, anti-adblock y textos |
| `tools/audio-trimmer/index.html` | Herramienta | El server edita título/desc/encabezado |
| `tools/gif-generator/index.html` | Herramienta | Idem |
| `chat/widget.js` · `widget.css` · `firestore.rules` | Chat global (Firebase) | Cuidado con reglas y costos |
| `404.html` | Redirección JS | **Reemplazar por 404 real** |
| `ads.txt` | AdSense | `pub-3295246390356947` |
| `img/1.webp` | Único asset de imagen | 25 KB, se usa como avatar/favicon/OG |

### 2.3 Contrato de datos (no romper a ciegas)

`GET /api/get-site` devuelve:

```json
{
  "success": true,
  "site": {
    "profile": {
      "first": "LUVIA", "last": "GG",
      "role": "Content Creator & Digital Producer",
      "bio": "…", "avatar": "img/1.webp", "status": "…",
      "badges": ["…"],
      "ctas": [{ "label": "…", "href": "https://…", "variant": "primary|ghost" }],
      "about": "…",
      "facts": [{ "label": "…", "value": "…" }]
    },
    "socials": [{ "name": "…", "handle": "…", "url": "https://…", "icon": "tiktok", "color": "#25f4ee", "rgb": "37 244 238" }],
    "projects": [{ "name": "…", "desc": "…", "href": "app/…", "icon": "crosshair" }],
    "seo": { "title": "…", "description": "…", "canonical": "https://…", "ogImage": "https://…" },
    "clasica": {
      "badge": "OFFICIAL HUB // 2026",
      "seo": { "title": "…", "description": "…", "canonical": "https://…", "ogImage": "…" }
    },
    "builder": { "title": "…", "description": "…", "logoSub": "…" },
    "tools": {
      "audio": { "title": "…", "description": "…", "panelTitle": "…", "panelSubtitle": "…" },
      "gif":   { "title": "…", "description": "…", "panelTitle": "…", "panelSubtitle": "…" }
    }
  }
}
```

`POST /api/save-all` recibe `{ "networks": {…}, "site": {…} }` y devuelve `{ success, networks, site }`.
`POST /api/save-networks` recibe solo la config del sidebar.
`GET /api/get-config` devuelve `{ sections, adsenseClient, adblockTitle, adblockMsg }`.
`POST /api/publish-github` recibe `{ message }` y publica **solo** la allowlist.

**Allowlist de publicación (6 archivos):**
`index.html`, `clasica.html`, `js/perfil/config.js`, `app/cscfgbuilder/index.html`, `tools/audio-trimmer/index.html`, `tools/gif-generator/index.html`.

### 2.4 Qué ya está resuelto

- Admin v5 con 9 paneles: `home`, `sections`, `adsense`, `adblock`, `seo`, `clasica`, `builder`, `tools`, `preview`.
- Estado de paneles persistido en `localStorage` (`csAdminPanelsV2`).
- Alta/baja/reordenamiento de redes, proyectos, secciones y enlaces.
- Validación server-side: URLs `http(s)`, `#ancla` o rutas relativas; íconos de allowlist; color hex y `rgb` derivado; límites (6 CTA, 10 facts, 12 redes, 20 proyectos).
- `config.js` se regenera desde plantilla y se reparsea para verificar sintaxis.
- `clasica.html` ya no duplica datos: se regeneran héroe, redes y proyectos desde `config.js` con marcadores `CLASICA_SOCIALS_*` / `CLASICA_APPS_*`.
- Herramientas editables (título, descripción SEO, encabezado, subtítulo).
- Backups `.bak` de los 6 archivos antes de escribir.
- Idempotencia verificada: dos guardados seguidos dejan los 6 archivos idénticos byte a byte.
- Hardening básico del server: anti path traversal, límite de body 1 MB, `no-store` para HTML/JS, bloqueo de `server.js`, `.git`, `node_modules`, `.bak`.

---

## 3. Diagnóstico: deuda técnica y riesgos

| # | Problema | Impacto | Prioridad |
|---|---|---|---|
| 1 | `index.html` y `js/perfil/` **no están trackeados** en git; `index.html` aparece como rename a `clasica.html` | Se puede perder la portada nueva | **P0** |
| 2 | Admin sin autenticación y APIs que escriben archivos | Si se expone en red/internet, cualquiera edita el sitio | **P0** |
| 3 | `server.js` monolítico (~42 KB) | Difícil de mantener y testear | P1 |
| 4 | Sin tests automatizados ni CI | Regresiones silenciosas | P1 |
| 5 | `express` declarado en `package.json` pero no usado | Confusión y dependencia innecesaria | P2 |
| 6 | Canonical apunta a `luviagg.github.io/luvia2/` pero el hosting real no está documentado | SEO roto si el dominio no coincide | **P0** |
| 7 | Sin `robots.txt`, `sitemap.xml`, `manifest`, favicon real | SEO/PWA incompletos | P1 |
| 8 | `404.html` redirige con JS en vez de mostrar un 404 real | Mala experiencia y SEO | P1 |
| 9 | Sin datos estructurados JSON-LD | Menos rich results | P1 |
| 10 | Una sola imagen (`img/1.webp`) reutilizada para todo | OG image no es 1200×630; favicon pobre | P1 |
| 11 | `style.css` legacy de ~97 KB compartido por clásica y builder | Render blocking y mantenimiento | P2 |
| 12 | Anti-adblock bloquea contenido con modal | Riesgo de UX/accesibilidad y políticas AdSense | P1 |
| 13 | Chat Firebase sin límites visibles de costo/abuso | Factura y spam | P1 |
| 14 | Sin manejo de errores de red en el admin (mensajes genéricos) | Difícil diagnosticar | P2 |
| 15 | Sin historial/undo/auditoría de cambios | Un guardado malo requiere backup manual | P2 |
| 16 | Textos y metadatos mezclados entre HTML y JS | Más deuda si se agregan páginas | P1 |

---

## 4. Plan maestro por fases

> Ejecutá una fase por vez. Al final de cada una: probar, restaurar si algo falla y actualizar `NOTAS.md`.

### Fase 0 — Red de seguridad (P0, primero que nada)

**Objetivo:** poder romper cosas sin perder trabajo.

1. Verificar que git esté sano (`git status`, `git log --oneline -5`). **No** commitear sin permiso: si falta trackear `index.html`, `js/perfil/`, `css/`, proponer al dueño un commit base y esperar OK.
2. Documentar en `NOTAS.md` el estado exacto de archivos modificados y no trackeados.
3. Crear un script `scripts/snapshot.js` (o `.ps1`) que copie los 6 archivos editables + `admin.html` + `server.js` a una carpeta con timestamp y permita restaurar.
4. Definir el **dominio canónico real** con el dueño (GitHub Pages, Firebase Hosting u otro). Anotarlo. **No adivinar.**
5. Acordar puerto de pruebas (`3988`) y dejar de usar `3333` para pruebas.

**Aceptación:** existe backup restaurable y el dominio canónico está decidido por escrito.

---

### Fase 1 — Un solo modelo de contenido (P0/P1)

**Objetivo:** que `js/perfil/config.js` sea la única fuente de verdad y que ninguna página tenga datos duplicados.

1. Auditar qué textos siguen hardcodeados en `clasica.html`, `app/cscfgbuilder/index.html` y herramientas.
2. Mover a `config.js` (o a un `site.config.js` nuevo si preferís separar SEO) lo que sea contenido editable:
   - SEO de cada página.
   - Textos de encabezados/pies.
   - Badges/chips (“ONLINE”, “OFFICIAL HUB // 2026”).
3. Hacer que **Grafiti** también reciba su título/descripción desde el panel, si es viable sin tocar su build (por ejemplo, editando su `app.html` generado o un archivo de config que consuma).
4. Eliminar la duplicación restante: el sidebar del builder debería generarse de `socials`/`projects` o quedar explícitamente separado y documentado.
5. Agregar un test que compare que `config.js` exporta exactamente las claves esperadas.

**Aceptación:** editar una red/proyecto en el admin actualiza portada nueva, clásica y builder; no queda contenido duplicado sin dueño.

---

### Fase 2 — SEO profesional (P0/P1)

1. Corregir **canonical** en todas las páginas para que coincida con el dominio real. Una URL canónica por página, sin duplicados.
2. Crear `robots.txt` con `Sitemap:` y permitir `/` salvo `/admin.html` (mejor: bloquear admin y APIs).
3. Crear `sitemap.xml` con las URLs públicas reales (portada, clásica, builder, herramientas).
4. Agregar **JSON-LD**:
   - `Person` en la portada (nombre, url, sameAs con las redes).
   - `WebSite` + `SearchAction` si aplica.
   - `SoftwareApplication` en builder y herramientas.
5. Completar Open Graph/Twitter en todas las páginas (título, descripción, imagen 1200×630).
6. Generar una imagen OG real (`img/og-1200x630.webp`) y un favicon multi-size (`favicon.ico`, `apple-touch-icon.png`, `icon-192/512`).
7. Unificar el `<title>` con patrón: `Página · LuvIA` y descripciones de 120–155 caracteres.
8. Validar con Lighthouse SEO ≥ 95 y sin errores en Rich Results Test.

**Aceptación:** cada página tiene canonical correcto, OG completo, JSON-LD válido y aparece en `sitemap.xml`.

---

### Fase 3 — Rendimiento (P1)

**Metas:** Lighthouse Performance ≥ 90 en móvil; LCP < 2.5 s; CLS < 0.1.

1. Optimizar imágenes: AVIF/WebP, `srcset`, `width`/`height` explícitos, `loading="lazy"` salvo LCP.
2. Precargar la imagen LCP y la fuente crítica; `font-display: swap`.
3. Reducir CSS render-blocking: dividir `style.css` legacy o cargar por página; minificar en producción.
4. Diferir scripts no críticos (`defer`/`async`), cargar chat solo cuando se abre.
5. Cache headers para estáticos (`Cache-Control: public, max-age=31536000, immutable` con hash en nombre).
6. Medir con Lighthouse y anotar antes/después en `NOTAS.md`.
7. Evaluar quitar FontAwesome CDN en la clásica reemplazándolo por SVG inline (menos requests).

**Aceptación:** métricas medidas y documentadas; sin warnings de imágenes ni de fuentes.

---

### Fase 4 — Accesibilidad y UX (P1)

1. Navegación completa por teclado: foco visible, orden lógico, sin trampas.
2. `aria-*` correctos en acordeones del admin, modales, chat y menú.
3. Contraste AA en textos neon sobre fondos oscuros (medir, no estimar).
4. `prefers-reduced-motion`: desactivar animaciones/reveal/láser.
5. Skip link “Saltar al contenido”.
6. Formularios del admin: `label` asociado, mensajes de error junto al campo, `aria-live` para el estado.
7. Revisar el modal anti-adblock: debe poder cerrarse con teclado y no secuestrar el scroll.
8. Textos alternativos reales en imágenes.

**Aceptación:** Lighthouse Accessibility ≥ 95 y recorrido completo sin mouse.

---

### Fase 5 — Seguridad y privacidad (P0/P1)

1. **Proteger el admin**: como mínimo, si el server escucha fuera de `localhost`, exigir token/contraseña (env var) y CSRF en POST. Si no, bloquear acceso remoto y documentarlo.
2. Endurecer headers: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy` y una **CSP** compatible con AdSense/Firebase/CDNs.
3. Rate limit simple en APIs de escritura y en el chat.
4. Sanitizar **todas** las entradas, incluyendo textos que se insertan en HTML del builder/clásica.
5. Revisar `chat/firestore.rules`: límites de longitud, autenticación, moderación/borrado, sin lecturas abiertas innecesarias.
6. Agregar política de privacidad/cookies si se usa analítica o AdSense (requisito legal en varios países).
7. No exponer rutas internas ni mensajes de error con stack en producción.

**Aceptación:** checklist de headers y reglas revisadas; admin inaccesible sin credencial si se publica.

---

### Fase 6 — Calidad de ingeniería (P1)

1. Dividir `server.js` en módulos: `lib/http.js`, `lib/site.js`, `lib/networks.js`, `lib/publish.js`, `routes/*`.
2. Agregar tests con `node:test` (sin dependencias nuevas):
   - Parseo/validación de `config.js`.
   - Roundtrip save sin pérdida e idempotencia.
   - Rechazo de `javascript:`, `ftp://`, rutas con `..`.
   - Regeneración de `clasica.html` y herramientas.
3. Agregar un script `npm test` y un smoke test que levante el server en `3988` y consulte los endpoints.
4. ESLint + Prettier (config mínima, sin reformatear todo de golpe).
5. Manejo de errores consistente en el admin: mostrar causa, permitir reintentar, no perder el estado del formulario.
6. Logs del server con niveles y sin datos sensibles.

**Aceptación:** `npm test` verde y server dividido sin cambios de comportamiento.

---

### Fase 7 — PWA y producto (P2)

1. `manifest.webmanifest` con iconos, `theme_color`, `display: standalone`.
2. Service worker con precache del shell y estrategia `stale-while-revalidate` para estáticos; **nunca** cachear APIs de escritura.
3. Página `offline.html` amigable.
4. Compartir nativo ya existe: revisar fallback y métricas.
5. Analítica liviana y **sin cookies** (por ejemplo, conteo propio o Plausible/Umami) respetando privacidad.
6. Buscador/filtro de proyectos si la lista crece.

**Aceptación:** instalable, funciona offline el shell y no rompe el chat ni AdSense.

---

### Fase 8 — Despliegue profesional (P1)

1. Definir hosting definitivo y dominio (ver Fase 0).
2. Configurar headers/cache/redirects del hosting (`firebase.json` si es Firebase, `_headers`/`_redirects` si es Netlify/Cloudflare, etc.).
3. 404 real (no redirect JS), con enlaces a portada, clásica y builder.
4. CI/CD: build/validación + tests + deploy a preview; producción solo con aprobación.
5. Estrategia de rollback documentada (versión anterior del hosting o backup).
6. Checklist post-deploy: canónicas, sitemap, OG, AdSense, chat, admin bloqueado.

**Aceptación:** deploy reproducible, con preview y rollback probado.

---

## 5. Backlog priorizado (resumen accionable)

| Prioridad | Tarea | Fase | Esfuerzo | Aceptación |
|---|---|---|---|---|
| P0 | Trackear `index.html`, `js/perfil/`, `css/` (con permiso) | 0 | S | `git status` limpio de untracked críticos |
| P0 | Definir dominio canónico real | 0 | S | Documentado en `NOTAS.md` |
| P0 | Proteger admin/APIs si se expone | 5 | M | Sin auth no hay escritura remota |
| P0 | Corregir canonical en las 4 páginas | 2 | S | Coincide con dominio real |
| P1 | `robots.txt` + `sitemap.xml` + 404 real | 2/8 | S | URLs válidas y 404 con status 404 |
| P1 | JSON-LD Person/WebSite/SoftwareApplication | 2 | M | Rich Results sin errores |
| P1 | Imagen OG 1200×630 + favicons | 2 | S | OG válido y favicon nítido |
| P1 | Tests `node:test` + `npm test` | 6 | M | Verde y reproducible |
| P1 | Dividir `server.js` | 6 | L | Mismos endpoints, menos acoplamiento |
| P1 | CSP + headers + rate limit | 5 | M | Checklist de seguridad OK |
| P1 | Accesibilidad AA + teclado | 4 | M | Lighthouse A11y ≥ 95 |
| P1 | Rendimiento (imágenes, fuentes, CSS) | 3 | M | Perf ≥ 90 móvil |
| P2 | `manifest` + service worker | 7 | M | Instalable y offline shell |
| P2 | Historial/undo en admin | 7 | L | Revertir un guardado |
| P2 | Quitar `express` o usarlo de verdad | 6 | S | `package.json` coherente |
| P2 | Reducir/dividir `style.css` legacy | 3 | L | CSS por página |

---

## 6. Protocolo de verificación (usar siempre)

```powershell
# 1) Sintaxis
cd "E:\Web\WEB MINI\CS"
node --check server.js

# 2) JavaScript embebido del admin
node -e "const fs=require('fs');const h=fs.readFileSync('admin.html','utf8');[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m,i)=>{new Function(m[1]);console.log('script',i,'OK')})"

# 3) Backup antes de tocar datos reales
$bk = Join-Path $env:TEMP "backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
New-Item -ItemType Directory -Force -Path $bk | Out-Null
Copy-Item index.html,clasica.html,js\perfil\config.js,app\cscfgbuilder\index.html,tools\audio-trimmer\index.html,tools\gif-generator\index.html $bk

# 4) Instancia temporal
$env:PORT=3988; node server.js   # en background

# 5) Roundtrip e idempotencia
#    - GET /api/get-site
#    - POST /api/save-all con el mismo payload
#    - Comparar hashes SHA256 antes/después
#    - Repetir POST y exigir hashes idénticos
#    - Probar URL inválida y exigir HTTP 400 sin tocar disco

# 6) Restaurar SIEMPRE los archivos del backup al terminar las pruebas
```

Checklist de navegador (para cada fase):
- Consola sin errores propios (ignorar bloqueos de AdSense/red).
- Portada nueva, `clasica.html`, builder y herramientas cargan.
- Admin: 9 paneles, guardar, recargar y verificar persistencia.
- Mobile (ancho 390 px) sin desbordes.
- `prefers-reduced-motion` respetado.

---

## 7. Convenciones de código

- **Node/JS:** CommonJS en `server.js`; ESM solo en `js/perfil/`. No mezclar.
- **Nombres:** variables y funciones en inglés; textos de UI en español.
- **HTML:** indentación de 2 espacios, atributos con comillas dobles, UTF-8.
- **CSS:** tokens existentes (`--accent`, `--text-2`, `--border`, radios); evitar colores hardcodeados nuevos.
- **Admin:** cada campo nuevo debe entrar en `siteSnapshot()` (para dirty/guardado) y tener `id` + `data-site-field` si es un campo simple.
- **Server:** toda escritura pasa por `validate…()` y deja `.bak`. Toda lectura de `config.js` va por el sandbox `vm`.
- **Mensajes de error:** en español, claros, sin stack traces al cliente.
- **Sin dependencias nuevas** salvo justificación; el proyecto se sirve con Node nativo.

---

## 8. Definition of Done (por cada tarea)

- [ ] Cambio implementado y visible.
- [ ] `node --check` y scripts del admin sin errores.
- [ ] Probado en instancia temporal con datos reales.
- [ ] Roundtrip/idempotencia si toca persistencia.
- [ ] Backups creados y restaurados tras la prueba.
- [ ] Sin errores de consola propios.
- [ ] Mobile revisado.
- [ ] `NOTAS.md` actualizado con qué, cómo y pendientes.
- [ ] Sin commit/deploy salvo pedido explícito.
- [ ] Se le explicó al dueño **qué mejoró y cómo comprobarlo**.

---

## 9. Encargo directo para Antigravity

Tomá este proyecto y **llevalo a nivel profesional**, respetando la identidad neón y el español. Priorizá en este orden:

1. **Seguridad y verdad:** trackear lo que falta (con permiso), decidir el dominio canónico, proteger el admin y dejar backups automáticos.
2. **Una sola fuente de datos:** nada de contenido duplicado entre portadas, builder y herramientas.
3. **SEO y rendimiento medibles:** canonical correcto, sitemap, robots, JSON-LD, OG real, Lighthouse ≥ 90 en móvil.
4. **Accesibilidad real:** teclado, contraste, foco, movimiento reducido.
5. **Ingeniería sostenible:** server modular, tests, CI, errores claros, rollback.
6. **Producto:** PWA instalable, offline shell y despliegue con preview.

No avances a la fase siguiente sin cerrar la anterior con su checklist. Si encontrás una decisión que depende del dueño (dominio, hosting, publicación, credenciales), **preguntá y esperá**. Y cada vez que termines algo, contale en lenguaje simple qué cambió, cómo probarlo y qué falta — nada de “quedó mejor” sin evidencia.
