# Perfil LuvIA 2 — portada principal

Este es el perfil **mobile-first** de Luvia GG. Vive en la raíz del sitio y es
lo primero que ve quien entra a `https://luviagg.github.io/`.

La portada anterior quedó intacta en **`clasica.html`** (con el chat global).

## Estructura

```
/
├─ index.html            ← esta portada (esqueleto + puntos de montaje)
├─ clasica.html          ← portada anterior
├─ css/
│  ├─ tokens.css         ← variables: colores, acentos, radios, tiempos
│  ├─ base.css           ← reset, tipografía, accesibilidad
│  ├─ layout.css         ← barra, contenedor, secciones, rejillas
│  ├─ components.css     ← hero, tarjetas, botones, chips, toast
│  └─ chat.css           ← integración del chat global en la barra
└─ js/perfil/
   ├─ config.js          ← ⭐ todos los datos (perfil, redes, proyectos)
   ├─ main.js            ← punto de entrada: monta los módulos
   └─ modules/
      ├─ helpers.js      ← utilidades (escape de HTML)
      ├─ icons.js        ← iconos SVG inline (sin CDN)
      ├─ hero.js         ← identidad del perfil
      ├─ links.js        ← tarjetas de redes
      ├─ projects.js     ← tarjetas de apps
      ├─ about.js        ← texto y datos rápidos
      ├─ theme.js        ← cambio de acento + persistencia
      ├─ share.js        ← compartir / copiar enlace
      ├─ nav.js          ← chips con scroll-spy
      ├─ reveal.js       ← animación al hacer scroll
      ├─ chat.js         ← conecta el chat global con la barra
      └─ ui.js           ← avisos (toast)
```

## Cómo editar

Casi todo se cambia en **`js/perfil/config.js`**:

- `profile` → nombre, rol, bio, avatar, estado, botones, "sobre mí".
- `socials` → nombre, usuario, URL, color e icono de cada red.
- `projects` → nombre, descripción y enlace de cada app.
- `accents` → colores de acento disponibles.

Para agregar una red nueva, sumá un objeto a `socials` y asegurate de que
`icon` exista en `js/perfil/modules/icons.js` (o usá uno existente).

## Características

- **Mobile-first**: una columna, objetivos táctiles de 44 px, `safe-area` para notch.
- **Sin dependencias**: nada de jQuery ni FontAwesome; iconos SVG inline.
- **Temas**: botón de gota que rota entre rosa, cian y verde; se guarda en `localStorage`.
- **Compartir**: usa la hoja nativa del celular y cae a "copiar enlace".
- **Chat global**: el botón de burbuja abre el chat de `chat/widget.js`. Su barra
  propia se oculta y el nombre del usuario (con el engranaje de ajustes) pasa a la
  barra del perfil. Si Firebase no carga, el botón avisa que no está disponible.
  - La lógica está en `js/perfil/modules/chat.js` y `css/chat.css`.
  - El widget original **no se modifica**; también se usa en `clasica.html`.
- **Accesible**: `prefers-reduced-motion`, foco visible, navegación por teclado y `skip-link`.
- **Rápida**: una sola fuente web, CSS dividido por responsabilidad y JS en módulos ES.
- **A prueba de fallos**: si el JS no carga, el contenido se ve igual (la animación
  de aparición solo se activa con la clase `.js`).

## Ver en local

```powershell
node server.js
```

- Perfil nuevo: <http://localhost:3333/>
- Versión clásica: <http://localhost:3333/clasica.html>
