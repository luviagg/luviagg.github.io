import { initRuleta } from "./modules/ruleta.js";
import { initAhorro } from "./modules/ahorro.js";
import { initReflejos } from "./modules/reflejos.js";
import { initAmbiente } from "./modules/ambiente.js";
import { initOraculo } from "./modules/oraculo.js";
import { initProgreso } from "./modules/progreso.js";
import { initContadores } from "./modules/contadores.js";

const STORAGE_KEY = "luvia_miniapps_v1";
const THEME_KEY = "luvia_miniapps_theme";
const VALID_TABS = ["ruleta", "ahorro", "reflejos", "ambiente", "oraculo", "progreso", "contadores"];

function createDefaultState() {
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString();
  return {
    version: 1,
    ruletaOptions: ["Milanesa c/ puré", "Empanadas", "Pizza", "Hamburguesa", "Asado / Choripán", "Fideos c/ tuco"],
    trackers: [
      { id: "tr-demo-1", name: "Sin pedir delivery", type: "save", amount: 9500, period: "day", startIso: twoDaysAgo },
      { id: "tr-demo-2", name: "Gasto en café / mate", type: "spend", amount: 3000, period: "day", startIso: twoDaysAgo }
    ],
    records: { reactionMs: null, cps: null, aimSec: null },
    counters: [
      { id: "cnt-1", emoji: "🧉", name: "Mates tomados", value: 0 },
      { id: "cnt-2", emoji: "💧", name: "Vasos de agua", value: 0 },
      { id: "cnt-3", emoji: "🎯", name: "Headshots hoy", value: 0 },
      { id: "cnt-4", emoji: "💀", name: "Me mataron con AWP", value: 0 }
    ]
  };
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      version: 1,
      ruletaOptions: Array.isArray(parsed.ruletaOptions) && parsed.ruletaOptions.length >= 2 ? parsed.ruletaOptions : def.ruletaOptions,
      trackers: Array.isArray(parsed.trackers) ? parsed.trackers : def.trackers,
      records: parsed.records && typeof parsed.records === "object" ? { ...def.records, ...parsed.records } : def.records,
      counters: Array.isArray(parsed.counters) ? parsed.counters : def.counters
    };
  } catch {
    return createDefaultState();
  }
}

let state = loadState();
let currentTab = "ruleta";

function getState() {
  return state;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function showToast(msg) {
  const region = document.getElementById("toast-region");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  region.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* --- Tema Claro (default) / Oscuro --- */
const themeIcon = document.getElementById("theme-icon");
const themeLabel = document.getElementById("theme-label");

function applyTheme(theme) {
  const valid = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = valid;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", valid === "dark" ? "#07090f" : "#f6f8fb");
  themeIcon.textContent = valid === "dark" ? "☀️" : "🌙";
  themeLabel.textContent = valid === "dark" ? "Claro" : "Oscuro";
  try {
    localStorage.setItem(THEME_KEY, valid);
  } catch {}
}

document.getElementById("btn-theme-toggle").addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

/* --- Exportar / Importar respaldo JSON --- */
document.getElementById("btn-export").addEventListener("click", () => {
  const payload = { app: "LuvIA GG - Mini Apps", exportedAt: new Date().toISOString(), data: state };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `miniapps-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Respaldo de Mini Apps exportado.");
});

const importIn = document.getElementById("import-input");
document.getElementById("btn-import").addEventListener("click", () => {
  importIn.value = "";
  importIn.click();
});
importIn.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ""));
      const data = parsed?.data || parsed;
      if (!data || typeof data !== "object") throw new Error("inválido");
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      state = loadState();
      renderAll();
      showToast("Respaldo importado correctamente.");
    } catch {
      showToast("Archivo JSON no válido.");
    }
  };
  reader.readAsText(file, "utf-8");
});

/* --- Inicialización de los 7 módulos --- */
const shared = { getState, saveState, escapeHtml, showToast };
const modRuleta = initRuleta(shared);
const modAhorro = initAhorro(shared);
const modReflejos = initReflejos(shared);
const modAmbiente = initAmbiente(shared);
const modOraculo = initOraculo(shared);
const modProgreso = initProgreso();
const modContadores = initContadores(shared);

function renderAll() {
  modRuleta.render();
  modAhorro.render();
  modReflejos.render();
  modAmbiente.render();
  modOraculo.render();
  modProgreso.render();
  modContadores.render();
}

function switchTab(tab, updateHash = true) {
  const valid = VALID_TABS.includes(tab) ? tab : "ruleta";
  currentTab = valid;
  for (const t of VALID_TABS) {
    const sec = document.getElementById(`tab-${t}`);
    if (sec) sec.hidden = t !== valid;
  }
  document.querySelectorAll(".main-nav__btn[data-tab]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.tab === valid);
  });
  if (updateHash) {
    try {
      history.replaceState(null, "", `#${valid}`);
    } catch {}
  }
  if (valid === "ahorro") modAhorro.tick();
  if (valid === "progreso") modProgreso.tick();
}

document.querySelectorAll(".main-nav__btn[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

window.addEventListener("hashchange", () => {
  const h = location.hash.replace(/^#/, "");
  if (VALID_TABS.includes(h)) switchTab(h, false);
});

/* --- Arranque --- */
applyTheme(localStorage.getItem(THEME_KEY) || "light");
renderAll();
const initialHash = location.hash.replace(/^#/, "");
switchTab(VALID_TABS.includes(initialHash) ? initialHash : "ruleta", false);

// Tick en vivo para Ahorro y Progreso del Tiempo
setInterval(() => {
  if (currentTab === "ahorro") modAhorro.tick();
  if (currentTab === "progreso") modProgreso.tick();
}, 150);
