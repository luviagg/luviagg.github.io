/* =========================================================
   CONFIG — única fuente de verdad de los datos del perfil.
   Editá este archivo para cambiar textos, redes o proyectos.
   ========================================================= */

export const profile = {
  first: "LUVIA",
  last: "GG",
  role: "Content Creator & Digital Producer",
  bio: "Bienvenid@ a mi espacio oficial. Conectate conmigo en mis redes o descubrí mis herramientas y aplicaciones interactivas.",
  avatar: "img/1.webp",
  status: "Disponible para colaborar",
  badges: ["Content Creator", "Digital Producer", "CS 1.6", "Cyber-Premium"],
  ctas: [
    { label: "Unite al Discord", href: "https://discord.gg/Luviagg", variant: "primary" },
    { label: "Ver proyectos", href: "#proyectos", variant: "ghost" }
  ],
  about:
    "Creo contenido y herramientas para la comunidad gamer, con foco en Counter-Strike 1.6. " +
    "Este perfil reúne todas mis redes y proyectos en un solo lugar, pensado primero para el celular.",
  facts: [
    { label: "Base", value: "Argentina" },
    { label: "Enfoque", value: "Contenido & apps" },
    { label: "Comunidad", value: "Discord" },
    { label: "Versión", value: "LuvIA 2 · 2026" }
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
    name: "Facebook",
    handle: "LuviaFace",
    url: "https://www.facebook.com/LuviaFace/",
    icon: "facebook",
    color: "#4a90ff",
    rgb: "74 144 255"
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
    name: "OnlyFans",
    handle: "@luviagg (VIP)",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    icon: "onlyfans",
    color: "#00aff0",
    rgb: "0 175 240"
  }
];

export const projects = [
  {
    name: "CS 1.6 CFG Builder",
    desc: "Constructor modular de CFG con binds, cvars y optimización de FPS.",
    href: "app/cscfgbuilder/",
    icon: "crosshair"
  },
  {
    name: "Grafiti Maker",
    desc: "Convertí cualquier imagen en un spray para CS 1.6. Genera tu tempdecal.wad.",
    href: "app/grafiti/img2tempdecal-main/web/",
    icon: "spray"
  },
  {
    name: "Audio Trimmer",
    desc: "Recortá y ajustá clips de audio directamente en el navegador.",
    href: "tools/audio-trimmer/",
    icon: "scissors"
  },
  {
    name: "GIF Maker",
    desc: "Generá GIFs animados desde imágenes o videos, sin instalar nada.",
    href: "tools/gif-generator/",
    icon: "film"
  },
  {
    name: "Fábrica de Imprimibles",
    desc: "Generá libros para colorear y láminas A4 con IA en lote, PDF y portada.",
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
