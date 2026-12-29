/* =========================================================
   CONFIG — única fuente de verdad de los datos del perfil.
   Editá este archivo (o desde admin.html) para cambiar textos, redes o proyectos.
   ========================================================= */

export const profile = {
  first: "LUVIA",
  last: "GG",
  role: "Productora Digital & Desarrolladora de Herramientas Web",
  bio: "Diseño y construyo aplicaciones web interactivas, utilidades multimedia y contenido para la comunidad gamer. Todo corre en el navegador, rápido y sin instalaciones.",
  avatar: "img/1.webp",
  status: "Disponible para proyectos y colaboraciones",
  badges: ["Herramientas Web", "Producción Digital", "UI / UX Neón", "Comunidad CS 1.6"],
  ctas: [
    { label: "Explorar proyectos", href: "#proyectos", variant: "primary" },
    { label: "Contacto directo", href: "#contacto", variant: "ghost" }
  ],
  about:
    "Soy Luvia, productora digital y creadora de herramientas web enfocadas en gaming, multimedia y optimización para Counter-Strike 1.6. " +
    "Trabajo con enfoque práctico: interfaces rápidas, accesibles y pensadas tanto para escritorio como para celular, resolviendo problemas reales sin software pesado.",
  facts: [
    { label: "Ubicación", value: "Argentina (UTC-3)" },
    { label: "Especialidad", value: "Apps web & contenido" },
    { label: "Stack", value: "HTML · CSS · JS · WASM" },
    { label: "Comunidad", value: "Discord · Luviagg" }
  ]
};

export const socials = [
  {
    name: "TikTok",
    handle: "@luvia.gg",
    url: "https://www.tiktok.com/@luvia.gg",
    icon: "tiktok",
    color: "#25f4ee",
    rgb: "37 244 238"
  },
  {
    name: "Instagram",
    handle: "@luvia.gg",
    url: "https://www.instagram.com/luvia.gg",
    icon: "instagram",
    color: "#e1306c",
    rgb: "225 48 108"
  },
  {
    name: "X (Twitter)",
    handle: "@luvia_gg",
    url: "https://x.com/luvia_gg",
    icon: "x",
    color: "#ffffff",
    rgb: "255 255 255"
  },
  {
    name: "Discord",
    handle: "Comunidad Luviagg",
    url: "https://discord.gg/Luviagg",
    icon: "discord",
    color: "#8b95ff",
    rgb: "88 101 242"
  },
  {
    name: "Facebook",
    handle: "LuviaFace",
    url: "https://www.facebook.com/LuviaFace/",
    icon: "facebook",
    color: "#4a90ff",
    rgb: "74 144 255"
  }
];

export const projects = [
  {
    name: "CS 1.6 CFG Builder",
    desc: "Generador modular de configuraciones competitivas con binds, cvars de red/video y optimización de FPS lista para copiar.",
    href: "app/cscfgbuilder/",
    icon: "crosshair"
  },
  {
    name: "Grafiti Maker",
    desc: "Conversor web de imágenes a sprays nativos tempdecal.wad para Counter-Strike 1.6 con procesamiento local en WASM.",
    href: "app/grafiti/img2tempdecal-main/web/",
    icon: "spray"
  },
  {
    name: "Audio Trimmer",
    desc: "Editor de recortes de audio directo en el navegador con vista de forma de onda y exportación instantánea sin subir archivos.",
    href: "tools/audio-trimmer/",
    icon: "scissors"
  },
  {
    name: "GIF Maker",
    desc: "Creador de GIFs animados desde secuencias de imágenes o clips de video con control de cuadros y compresión local.",
    href: "tools/gif-generator/",
    icon: "film"
  },
  {
    name: "Fábrica de Imprimibles",
    desc: "Generador local de libros para colorear y láminas A4 con IA en lote, maquetación PDF y portadas automáticas.",
    href: "http://127.0.0.1:8000",
    icon: "printer",
    chip: "LOCAL",
    external: true
  }
];

export const accents = [
  { id: "pink", label: "Rosa neón", bg: "#07090f" },
  { id: "cyan", label: "Cian", bg: "#040b12" },
  { id: "lime", label: "Verde", bg: "#06100b" }
];
