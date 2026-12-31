/* =========================================================
   PIXEL — Lienzo Panorámico 800×450 (1 píxel / minuto)
   Globitos flotantes (Texto | Color | OK) + Doble clic
   ========================================================= */

const FIREBASE_VERSION = "10.7.1";
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAGgHHnbWP-bUE8hy318FXfrtEyT2310ZM",
  authDomain: "chat-30dcb.firebaseapp.com",
  projectId: "chat-30dcb",
  storageBucket: "chat-30dcb.firebasestorage.app",
  messagingSenderId: "103850900362",
  appId: "1:103850900362:web:54c2a80e8ad99893b6e673"
};

const GRID_W = 800; // Panorámico 16:9 (360.000 píxeles)
const GRID_H = 450;
const CHUNK_SIZE = 50; // 16×9 = 144 chunks máx (c_0_0 .. c_15_8)
const COOLDOWN_MS = 60 * 1000;
const MAX_MSG_LEN = 26;
const ADMIN_EMAILS = ["myluvia.gg@gmail.com"];

const LOCAL_BOARD_KEY = "luvia_pixel_board_v1";
const LOCAL_COOLDOWN_KEY = "luvia_pixel_cooldown_v1";
const LOCAL_COLOR_KEY = "luvia_pixel_color_v1";
const THEME_KEY = "luvia_pixel_theme";

const PALETTE = [
  { hex: "#ffffff", name: "Blanco" },
  { hex: "#d4d7d9", name: "Gris claro" },
  { hex: "#898d90", name: "Gris" },
  { hex: "#1e293b", name: "Carbón" },
  { hex: "#000000", name: "Negro" },
  { hex: "#be0039", name: "Rojo oscuro" },
  { hex: "#ff4500", name: "Rojo naranja" },
  { hex: "#ffa800", name: "Naranja" },
  { hex: "#ffd635", name: "Amarillo" },
  { hex: "#fff8b8", name: "Crema" },
  { hex: "#00a368", name: "Verde oscuro" },
  { hex: "#00cc78", name: "Verde" },
  { hex: "#7eed56", name: "Lima" },
  { hex: "#00756f", name: "Petróleo" },
  { hex: "#00ccc0", name: "Turquesa" },
  { hex: "#2450a4", name: "Azul oscuro" },
  { hex: "#3690ea", name: "Azul" },
  { hex: "#51e9f4", name: "Celeste" },
  { hex: "#493ac1", name: "Índigo" },
  { hex: "#811e9f", name: "Violeta" },
  { hex: "#b44ac0", name: "Púrpura" },
  { hex: "#ff3881", name: "Rosa neón" },
  { hex: "#ff99aa", name: "Rosa pastel" },
  { hex: "#9c6926", name: "Marrón" }
];

/* =========================================================
   ESTADO
   ========================================================= */

const board = new Map(); // "x_y" -> { c, u, m? }

let selectedColor = PALETTE.some((p) => p.hex === localStorage.getItem(LOCAL_COLOR_KEY))
  ? localStorage.getItem(LOCAL_COLOR_KEY)
  : "#ff3881";

let selectedCell = null; // { x, y } o null (sin globitos abiertos)
let hoverCell = null;
let showGrid = true;
let openPopover = null; // null | "msg" | "colors"

// Cámara
let zoom = 1.6;
let offsetX = 0;
let offsetY = 0;

// Punteros / arrastre / doble clic
let isPointerDown = false;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let camStartX = 0;
let camStartY = 0;
const activePointers = new Map();
let pinchStartDist = 0;
let pinchStartZoom = 2;
let lastTapTime = 0;
let lastTapCellKey = "";

// Cooldown y Firebase
let lastPlacedAt = Number(localStorage.getItem(LOCAL_COOLDOWN_KEY) || 0);
let syncMode = "connecting";
let currentUser = null;
let db = null;
let auth = null;
let isPainting = false;

/* =========================================================
   DOM
   ========================================================= */

const viewport = document.getElementById("viewport");
const canvas = document.getElementById("pixel-canvas");
const ctx = canvas.getContext("2d");

const els = {
  syncStatus: document.getElementById("sync-status"),
  coordXY: document.getElementById("coord-xy"),
  coordAuthor: document.getElementById("coord-author"),
  coordMsg: document.getElementById("coord-msg"),
  zoomLevel: document.getElementById("zoom-level"),
  btnGrid: document.getElementById("btn-grid"),
  btnDownload: document.getElementById("btn-download"),
  btnTheme: document.getElementById("btn-theme"),
  themeIcon: document.getElementById("theme-icon"),
  btnAuth: document.getElementById("btn-auth"),
  authLabel: document.getElementById("auth-label"),
  modeNotice: document.getElementById("mode-notice"),
  btnCloseNotice: document.getElementById("btn-close-notice"),

  bubbles: document.getElementById("pixel-bubbles"),
  bubbleMsgBtn: document.getElementById("bubble-msg-btn"),
  bubbleMsgDot: document.getElementById("bubble-msg-dot"),
  bubbleColorBtn: document.getElementById("bubble-color-btn"),
  selectedSwatch: document.getElementById("selected-swatch"),
  btnPaint: document.getElementById("btn-paint"),
  popoverMsg: document.getElementById("popover-msg"),
  popoverColors: document.getElementById("popover-colors"),
  msgInput: document.getElementById("pixel-msg-input"),
  msgCount: document.getElementById("pixel-msg-count"),
  palette: document.getElementById("palette"),

  cooldownDot: document.getElementById("cooldown-dot"),
  cooldownText: document.getElementById("cooldown-text"),
  cooldownFill: document.getElementById("cooldown-fill"),
  footerSwatch: document.getElementById("footer-swatch"),
  footerColorName: document.getElementById("footer-color-name"),
  pixelCount: document.getElementById("pixel-count"),
  toastRegion: document.getElementById("toast-region")
};

function isAdminUser() {
  return ADMIN_EMAILS.includes((currentUser?.email || "").toLowerCase());
}

function showToast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  els.toastRegion.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

/* =========================================================
   GLOBITOS FLOTANTES (POSICIÓN Y POPOVERS)
   ========================================================= */

function setPopover(which) {
  openPopover = openPopover === which ? null : which;
  els.popoverMsg.hidden = openPopover !== "msg";
  els.popoverColors.hidden = openPopover !== "colors";
  els.bubbleMsgBtn.classList.toggle("is-open", openPopover === "msg");
  els.bubbleColorBtn.classList.toggle("is-open", openPopover === "colors");
  if (openPopover === "msg") {
    els.msgInput.focus();
  }
  positionBubbles();
}

function closeBubbles() {
  selectedCell = null;
  openPopover = null;
  els.bubbles.hidden = true;
  els.popoverMsg.hidden = true;
  els.popoverColors.hidden = true;
  els.bubbleMsgBtn.classList.remove("is-open");
  els.bubbleColorBtn.classList.remove("is-open");
  draw();
}

function positionBubbles() {
  if (!selectedCell) {
    els.bubbles.hidden = true;
    return;
  }
  els.bubbles.hidden = false;
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const rawX = offsetX + (selectedCell.x + 0.5) * zoom;
  const rawY = offsetY + selectedCell.y * zoom;

  // Mantener los globitos siempre dentro del viewport visible
  const minX = 140;
  const maxX = Math.max(minX, w - 140);
  const clampedX = Math.max(minX, Math.min(maxX, rawX));
  const minY = openPopover === "colors" ? 245 : openPopover === "msg" ? 130 : 72;
  const clampedY = Math.max(minY, Math.min(h - 10, rawY));

  els.bubbles.style.left = `${clampedX}px`;
  els.bubbles.style.top = `${clampedY}px`;
}

/* =========================================================
   RENDER CANVAS PANORÁMICO 800×450
   ========================================================= */

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function centerBoard() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const fitX = (w - 36) / GRID_W;
  const fitY = (h - 36) / GRID_H;
  zoom = Math.max(0.6, Math.min(6, Math.min(fitX, fitY)));
  offsetX = Math.round((w - GRID_W * zoom) / 2);
  offsetY = Math.round((h - GRID_H * zoom) / 2);
  els.zoomLevel.textContent = `${zoom < 2 ? zoom.toFixed(1) : Math.round(zoom)}×`;
  draw();
}

function screenToCell(clientX, clientY) {
  const rect = viewport.getBoundingClientRect();
  const x = Math.floor((clientX - rect.left - offsetX) / zoom);
  const y = Math.floor((clientY - rect.top - offsetY) / zoom);
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
  return { x, y };
}

function draw() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  ctx.clearRect(0, 0, w, h);

  const boardW = GRID_W * zoom;
  const boardH = GRID_H * zoom;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(offsetX, offsetY, boardW, boardH);
  ctx.restore();

  const minX = Math.max(0, Math.floor(-offsetX / zoom) - 1);
  const maxX = Math.min(GRID_W - 1, Math.ceil((w - offsetX) / zoom) + 1);
  const minY = Math.max(0, Math.floor(-offsetY / zoom) - 1);
  const maxY = Math.min(GRID_H - 1, Math.ceil((h - offsetY) / zoom) + 1);

  for (const [key, val] of board.entries()) {
    const sep = key.indexOf("_");
    const x = Number(key.slice(0, sep));
    const y = Number(key.slice(sep + 1));
    if (x < minX || x > maxX || y < minY || y > maxY) continue;
    ctx.fillStyle = val.c;
    ctx.fillRect(offsetX + x * zoom, offsetY + y * zoom, zoom + 0.35, zoom + 0.35);
  }

  if (showGrid && zoom >= 6) {
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const gx0 = offsetX + minX * zoom;
    const gx1 = offsetX + (maxX + 1) * zoom;
    const gy0 = offsetY + minY * zoom;
    const gy1 = offsetY + (maxY + 1) * zoom;
    for (let x = minX; x <= maxX + 1; x++) {
      const px = Math.round(offsetX + x * zoom) + 0.5;
      ctx.moveTo(px, gy0);
      ctx.lineTo(px, gy1);
    }
    for (let y = minY; y <= maxY + 1; y++) {
      const py = Math.round(offsetY + y * zoom) + 0.5;
      ctx.moveTo(gx0, py);
      ctx.lineTo(gx1, py);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(offsetX, offsetY, boardW, boardH);

  if (hoverCell) {
    const hx = offsetX + hoverCell.x * zoom;
    const hy = offsetY + hoverCell.y * zoom;
    ctx.fillStyle = selectedColor;
    ctx.globalAlpha = 0.38;
    ctx.fillRect(hx, hy, zoom, zoom);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(hx + 0.5, hy + 0.5, zoom - 1, zoom - 1);
  }

  if (selectedCell) {
    const sx = offsetX + selectedCell.x * zoom;
    const sy = offsetY + selectedCell.y * zoom;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.strokeRect(sx - 1, sy - 1, zoom + 2, zoom + 2);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - 1, sy - 1, zoom + 2, zoom + 2);
    positionBubbles();
  }
}

function updateCoordHud(cell = selectedCell || { x: 400, y: 225 }) {
  els.coordXY.textContent = `(${cell.x}, ${cell.y})`;
  const info = board.get(`${cell.x}_${cell.y}`);
  els.coordAuthor.textContent = info?.u ? `Pintado por ${info.u}` : "Sin pintar";
  if (info?.m) {
    els.coordMsg.textContent = `“${info.m}”`;
    els.coordMsg.hidden = false;
  } else {
    els.coordMsg.hidden = true;
  }
  els.pixelCount.textContent = `${board.size} px`;
}

/* =========================================================
   COOLDOWN 1 MINUTO (ADMIN SIN LÍMITE)
   ========================================================= */

function getRemainingMs() {
  if (isAdminUser()) return 0;
  return Math.max(0, lastPlacedAt + COOLDOWN_MS - Date.now());
}

function tickCooldown() {
  if (isAdminUser()) {
    els.cooldownDot.classList.remove("is-wait");
    els.cooldownDot.classList.add("is-admin");
    els.cooldownFill.classList.remove("is-wait");
    els.cooldownFill.classList.add("is-admin");
    els.cooldownFill.style.width = "100%";
    els.cooldownText.textContent = "👑 Admin · Sin límite de tiempo";
    els.btnPaint.disabled = isPainting;
    return;
  }

  els.cooldownDot.classList.remove("is-admin");
  els.cooldownFill.classList.remove("is-admin");

  const rem = getRemainingMs();
  const ready = rem <= 0;

  if (ready) {
    els.cooldownDot.classList.remove("is-wait");
    els.cooldownFill.classList.remove("is-wait");
    els.cooldownFill.style.width = "100%";
    els.cooldownText.textContent = "Listo · 1 píxel por minuto";
    els.btnPaint.disabled = isPainting;
  } else {
    const sec = Math.ceil(rem / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    const pct = ((COOLDOWN_MS - rem) / COOLDOWN_MS) * 100;
    els.cooldownDot.classList.add("is-wait");
    els.cooldownFill.classList.add("is-wait");
    els.cooldownFill.style.width = `${pct.toFixed(1)}%`;
    els.cooldownText.textContent = `Esperá ${mm}:${ss} para tu próximo píxel`;
    els.btnPaint.disabled = true;
  }
}

/* =========================================================
   FIREBASE + FALLBACK LOCAL
   ========================================================= */

function loadLocalBoard() {
  try {
    const raw = localStorage.getItem(LOCAL_BOARD_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === "object") {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v.c === "string") board.set(k, v);
      }
    }
  } catch {}
}

function saveLocalBoard() {
  try {
    localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(Object.fromEntries(board.entries())));
  } catch {}
}

function setSyncMode(mode, label) {
  syncMode = mode;
  els.syncStatus.textContent = label;
  els.syncStatus.classList.toggle("is-online", mode === "online");
  els.syncStatus.classList.toggle("is-local", mode === "local");
}

function activateLocalFallback() {
  if (syncMode === "local") return;
  loadLocalBoard();
  setSyncMode("local", "🟡 Modo Local");
  els.modeNotice.hidden = false;
  updateCoordHud();
  draw();
}

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
}

async function initFirebase() {
  try {
    if (!window.firebase) {
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore-compat.js`);
    }
    const app = window.firebase.apps.length ? window.firebase.app() : window.firebase.initializeApp(FIREBASE_CONFIG);
    auth = app.auth();
    db = app.firestore();

    auth.onAuthStateChanged(async (user) => {
      currentUser = user;
      if (user) {
        const shortName = (user.displayName || user.email || "Usuario").split(" ")[0];
        els.authLabel.textContent = isAdminUser() ? `👑 ${shortName} (Salir)` : `👤 ${shortName} (Salir)`;
        els.btnAuth.classList.add("is-signed");
        tickCooldown();
        if (!isAdminUser()) {
          try {
            const doc = await db.collection("pixel-cooldowns").doc(user.uid).get();
            const ts = doc.data()?.lastPlacedAt?.toMillis?.();
            if (ts && ts > lastPlacedAt) {
              lastPlacedAt = ts;
              localStorage.setItem(LOCAL_COOLDOWN_KEY, String(lastPlacedAt));
              tickCooldown();
            }
          } catch {}
        }
      } else {
        els.authLabel.textContent = "Entrar con Google";
        els.btnAuth.classList.remove("is-signed");
        tickCooldown();
      }
    });

    db.collection("pixel-chunks").onSnapshot(
      (snap) => {
        setSyncMode("online", "🟢 En vivo");
        els.modeNotice.hidden = true;
        snap.docChanges().forEach((change) => {
          const pixels = change.doc.data()?.pixels || {};
          for (const [k, v] of Object.entries(pixels)) {
            if (v && typeof v.c === "string") board.set(k, v);
          }
        });
        updateCoordHud();
        draw();
      },
      () => activateLocalFallback()
    );
  } catch {
    activateLocalFallback();
  }
}

function resetMessageInput() {
  els.msgInput.value = "";
  els.msgCount.textContent = `0/${MAX_MSG_LEN}`;
  els.bubbleMsgDot.hidden = true;
}

async function paintCell(cell = selectedCell) {
  if (!cell || isPainting) return;
  if (getRemainingMs() > 0) {
    showToast("Todavía falta para tu próximo píxel (1 por minuto).");
    return;
  }

  if (syncMode === "online" && !currentUser) {
    showToast("Iniciá sesión con Google arriba a la derecha para pintar online.");
    els.btnAuth.focus();
    return;
  }

  const { x, y } = cell;
  const key = `${x}_${y}`;
  const prevPixel = board.get(key);
  const authorName = currentUser ? (currentUser.displayName || "Usuario").slice(0, 24) : "Vos (local)";
  const msg = (els.msgInput.value || "").trim().slice(0, MAX_MSG_LEN);
  const entry = msg ? { c: selectedColor, u: authorName, m: msg } : { c: selectedColor, u: authorName };
  const admin = isAdminUser();

  isPainting = true;
  tickCooldown();

  const feedbackMsg = prevPixel?.u
    ? `💥 Tapaste el píxel de ${prevPixel.u} en (${x}, ${y})`
    : `Píxel pintado en (${x}, ${y}) 🎨`;

  const finishSuccess = () => {
    board.set(key, entry);
    if (!admin) {
      lastPlacedAt = Date.now();
      localStorage.setItem(LOCAL_COOLDOWN_KEY, String(lastPlacedAt));
    }
    // El mensaje es único por pintada: se resetea siempre; solo el color se guarda
    resetMessageInput();
    closeBubbles();
    updateCoordHud(cell);
    showToast(feedbackMsg);
  };

  if (syncMode === "online" && db && currentUser) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cy = Math.floor(y / CHUNK_SIZE);
    const chunkId = `c_${cx}_${cy}`;
    try {
      const batch = db.batch();
      batch.set(db.collection("pixel-chunks").doc(chunkId), { pixels: { [key]: entry } }, { merge: true });
      batch.set(
        db.collection("pixel-cooldowns").doc(currentUser.uid),
        { uid: currentUser.uid, name: authorName, lastPlacedAt: window.firebase.firestore.FieldValue.serverTimestamp() },
        { merge: true }
      );
      await batch.commit();
      finishSuccess();
    } catch (err) {
      if (err?.code === "permission-denied") {
        activateLocalFallback();
        finishSuccess();
        saveLocalBoard();
      } else {
        showToast("No se pudo guardar el píxel. Reintentá en unos segundos.");
      }
    } finally {
      isPainting = false;
      draw();
      tickCooldown();
    }
    return;
  }

  // Modo local
  finishSuccess();
  saveLocalBoard();
  isPainting = false;
  draw();
  tickCooldown();
}

/* =========================================================
   PALETA, ZOOM, PNG Y TEMA
   ========================================================= */

function renderPalette() {
  els.palette.innerHTML = PALETTE.map(
    (p) => `
    <button type="button" class="swatch${p.hex === selectedColor ? " is-selected" : ""}"
      data-color="${p.hex}" style="background:${p.hex}" title="${p.name}" aria-label="${p.name}"
      role="radio" aria-checked="${p.hex === selectedColor ? "true" : "false"}"></button>`
  ).join("");

  const cur = PALETTE.find((p) => p.hex === selectedColor) || PALETTE[0];
  els.selectedSwatch.style.background = selectedColor;
  els.footerSwatch.style.background = selectedColor;
  els.footerColorName.textContent = cur.name;
}

function zoomAt(factor, clientX, clientY) {
  const rect = viewport.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  const nextZoom = Math.max(0.6, Math.min(32, zoom * factor));
  const ratio = nextZoom / zoom;
  offsetX = mx - (mx - offsetX) * ratio;
  offsetY = my - (my - offsetY) * ratio;
  zoom = nextZoom;
  els.zoomLevel.textContent = `${zoom < 2 ? zoom.toFixed(1) : Math.round(zoom)}×`;
  draw();
}

function downloadPng() {
  const scale = 2; // 1600×900 HD panorámico
  const out = document.createElement("canvas");
  out.width = GRID_W * scale;
  out.height = GRID_H * scale;
  const octx = out.getContext("2d");
  octx.fillStyle = "#ffffff";
  octx.fillRect(0, 0, out.width, out.height);
  for (const [key, val] of board.entries()) {
    const sep = key.indexOf("_");
    const x = Number(key.slice(0, sep));
    const y = Number(key.slice(sep + 1));
    octx.fillStyle = val.c;
    octx.fillRect(x * scale, y * scale, scale, scale);
  }
  const a = document.createElement("a");
  a.href = out.toDataURL("image/png");
  a.download = `pixel-800x450-${new Date().toISOString().slice(0, 10)}.png`;
  a.click();
  showToast("Lienzo descargado como PNG (1600×900).");
}

function applyTheme(theme) {
  const valid = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = valid;
  els.themeIcon.textContent = valid === "dark" ? "☀️" : "🌙";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", valid === "dark" ? "#090c14" : "#eef2f6");
  try {
    localStorage.setItem(THEME_KEY, valid);
  } catch {}
}

/* =========================================================
   EVENTOS
   ========================================================= */

function bindEvents() {
  window.addEventListener("resize", resizeCanvas);

  // Globitos flotantes
  els.bubbleMsgBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setPopover("msg");
  });
  els.bubbleColorBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setPopover("colors");
  });
  els.btnPaint.addEventListener("click", (e) => {
    e.stopPropagation();
    paintCell(selectedCell);
  });

  els.msgInput.addEventListener("input", () => {
    const len = els.msgInput.value.length;
    els.msgCount.textContent = `${len}/${MAX_MSG_LEN}`;
    els.bubbleMsgDot.hidden = len === 0;
  });
  els.msgInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      paintCell(selectedCell);
    }
  });

  els.palette.addEventListener("click", (e) => {
    const sw = e.target.closest("[data-color]");
    if (!sw) return;
    selectedColor = sw.dataset.color;
    try {
      localStorage.setItem(LOCAL_COLOR_KEY, selectedColor);
    } catch {}
    renderPalette();
    setPopover(null);
    draw();
  });

  // Topbar y zoom
  els.btnGrid.classList.toggle("is-active", showGrid);
  els.btnGrid.addEventListener("click", () => {
    showGrid = !showGrid;
    els.btnGrid.classList.toggle("is-active", showGrid);
    draw();
  });
  els.btnDownload.addEventListener("click", downloadPng);
  els.btnTheme.addEventListener("click", () => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });
  els.btnCloseNotice.addEventListener("click", () => {
    els.modeNotice.hidden = true;
  });

  els.btnAuth.addEventListener("click", async () => {
    if (!auth) {
      showToast("Firebase aún no está disponible.");
      return;
    }
    try {
      if (currentUser) {
        await auth.signOut();
        showToast("Sesión cerrada.");
      } else {
        await auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider());
        showToast("¡Sesión iniciada con Google!");
      }
    } catch {
      showToast("No se pudo iniciar sesión con Google.");
    }
  });

  document.getElementById("btn-zoom-in").addEventListener("click", () => {
    const rect = viewport.getBoundingClientRect();
    zoomAt(1.35, rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
  document.getElementById("btn-zoom-out").addEventListener("click", () => {
    const rect = viewport.getBoundingClientRect();
    zoomAt(1 / 1.35, rect.left + rect.width / 2, rect.top + rect.height / 2);
  });
  document.getElementById("btn-center").addEventListener("click", centerBoard);

  viewport.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
    },
    { passive: false }
  );

  // Pan, clic simple (abre globitos) y doble clic (pinta directo)
  viewport.addEventListener("pointerdown", (e) => {
    if (e.target !== canvas) return;
    viewport.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoom = zoom;
      isDragging = true;
      return;
    }

    isPointerDown = true;
    isDragging = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    camStartX = offsetX;
    camStartY = offsetY;
  });

  viewport.addEventListener("pointermove", (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchStartDist > 0) {
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const targetZoom = Math.max(0.6, Math.min(32, pinchStartZoom * (dist / pinchStartDist)));
        zoomAt(targetZoom / zoom, midX, midY);
      }
      return;
    }

    if (isPointerDown) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (!isDragging && Math.hypot(dx, dy) > 5) {
        isDragging = true;
        viewport.classList.add("is-dragging");
      }
      if (isDragging) {
        offsetX = camStartX + dx;
        offsetY = camStartY + dy;
        draw();
        return;
      }
    }

    const cell = screenToCell(e.clientX, e.clientY);
    if (cell?.x !== hoverCell?.x || cell?.y !== hoverCell?.y) {
      hoverCell = cell;
      if (cell) updateCoordHud(cell);
      else if (selectedCell) updateCoordHud(selectedCell);
      draw();
    }
  });

  const endPointer = (e) => {
    activePointers.delete(e.pointerId);
    if (isPointerDown && !isDragging && e.target === canvas) {
      const cell = screenToCell(e.clientX, e.clientY);
      if (cell) {
        const now = Date.now();
        const cellKey = `${cell.x}_${cell.y}`;
        const isDoubleTap = cellKey === lastTapCellKey && now - lastTapTime < 340;
        lastTapTime = now;
        lastTapCellKey = cellKey;

        selectedCell = cell;
        updateCoordHud(cell);

        if (isDoubleTap) {
          // Doble clic / doble toque: pinta directo con el color guardado
          paintCell(cell);
        } else {
          // Clic simple: abre los 3 globitos flotantes sobre el píxel
          openPopover = null;
          els.popoverMsg.hidden = true;
          els.popoverColors.hidden = true;
          els.bubbleMsgBtn.classList.remove("is-open");
          els.bubbleColorBtn.classList.remove("is-open");
          draw();
        }
      } else {
        closeBubbles();
      }
    }
    if (activePointers.size === 0) {
      isPointerDown = false;
      isDragging = false;
      viewport.classList.remove("is-dragging");
    }
  };

  viewport.addEventListener("pointerup", endPointer);
  viewport.addEventListener("pointercancel", endPointer);
  viewport.addEventListener("pointerleave", () => {
    hoverCell = null;
    if (selectedCell) updateCoordHud(selectedCell);
    draw();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeBubbles();
      return;
    }
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (!selectedCell) return;
    if (e.key === "ArrowUp") { selectedCell.y = Math.max(0, selectedCell.y - 1); updateCoordHud(); draw(); }
    else if (e.key === "ArrowDown") { selectedCell.y = Math.min(GRID_H - 1, selectedCell.y + 1); updateCoordHud(); draw(); }
    else if (e.key === "ArrowLeft") { selectedCell.x = Math.max(0, selectedCell.x - 1); updateCoordHud(); draw(); }
    else if (e.key === "ArrowRight") { selectedCell.x = Math.min(GRID_W - 1, selectedCell.x + 1); updateCoordHud(); draw(); }
    else if (e.key === "Enter") { paintCell(selectedCell); }
  });
}

/* =========================================================
   ARRANQUE
   ========================================================= */

applyTheme(localStorage.getItem(THEME_KEY) || "light");
renderPalette();
bindEvents();
resizeCanvas();
centerBoard();
updateCoordHud();
tickCooldown();
setInterval(tickCooldown, 250);
initFirebase();
