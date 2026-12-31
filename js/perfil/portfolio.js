/* =========================================================
   PORTFOLIO — metadatos extendidos para vista profesional.
   Complementa config.js sin interferir con el guardado de admin.html.
   ========================================================= */

export const heroStats = [
  { value: "4+", label: "Apps web activas" },
  { value: "100%", label: "Procesamiento local" },
  { value: "0 MB", label: "Sin descargas" },
  { value: "AR", label: "UTC-3 · Remoto" }
];

export const projectMeta = {
  "app/cscfgbuilder/": {
    category: "Gaming",
    badge: "APP PRINCIPAL",
    featured: true,
    stack: ["JavaScript", "CFG Engine", "UI Modular"],
    cta: "Abrir generador"
  },
  "app/cscfgbuilder/?tool=graffiti": {
    category: "Gaming",
    badge: "HD · WAD3",
    featured: false,
    stack: ["JavaScript", "Lanczos3", "WAD3"],
    cta: "Crear spray"
  },
  "tools/audio-trimmer/": {
    category: "Multimedia",
    badge: "HERRAMIENTA",
    featured: false,
    stack: ["Web Audio API", "Canvas", "Local"],
    cta: "Recortar audio"
  },
  "tools/gif-generator/": {
    category: "Multimedia",
    badge: "HERRAMIENTA",
    featured: false,
    stack: ["Canvas 2D", "GIF Encoder", "Local"],
    cta: "Generar GIF"
  },
  "app/cuantofalta/": {
    category: "Utilidades",
    badge: "CALENDARIO AR",
    featured: false,
    stack: ["Calendario AR", "LocalStorage", "JSON"],
    cta: "Abrir contador"
  },
  "app/miniapps/": {
    category: "Utilidades",
    badge: "7 EN 1",
    featured: false,
    stack: ["Ruleta", "Reflejos CS", "Web Audio"],
    cta: "Abrir Mini Apps"
  },
  "app/pixel/": {
    category: "Comunidad",
    badge: "1 PX / MIN",
    featured: false,
    stack: ["Canvas 2D", "Firebase", "500×500"],
    cta: "Pintar en PIXEL"
  },
  "http://127.0.0.1:8000": {
    category: "IA & Local",
    badge: "LOCAL",
    featured: false,
    localOnly: true,
    stack: ["Python", "IA Generativa", "PDF A4"],
    cta: "Abrir local"
  }
};

export const capabilities = [
  {
    index: "01",
    title: "Herramientas Web Interactivas",
    desc: "Desarrollo de utilidades que funcionan 100% en el navegador (audio, imagen, configuradores y conversores) sin registro ni descargas.",
    tags: ["JavaScript", "Web Audio", "Canvas", "WASM"]
  },
  {
    index: "02",
    title: "Interfaces & Identidad Visual",
    desc: "Diseño web responsive con estética dark/neón de alto contraste, micro-interacciones cuidadas, rendimiento alto y accesibilidad real.",
    tags: ["Mobile-First", "CSS Moderno", "Accesibilidad", "SEO"]
  },
  {
    index: "03",
    title: "Producción Digital & Comunidad",
    desc: "Creación de contenido, gestión de comunidad gaming y proyectos colaborativos con marcas, creadores y servidores.",
    tags: ["Contenido", "Discord", "Branding", "CS 1.6"]
  }
];

export const contactInfo = {
  eyebrow: "Contacto directo",
  title: "¿Tenés una idea, proyecto o colaboración?",
  desc: "Respondemos propuestas de colaboración, desarrollo de herramientas web a medida y proyectos para comunidades.",
  discordUrl: "https://discord.gg/Luviagg",
  instagramUrl: "https://www.instagram.com/luvia.gg",
  availability: "Respuesta habitual en 24–48 hs · Argentina (UTC-3)"
};
