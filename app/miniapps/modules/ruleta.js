/* =========================================================
   1) RULETA DE DECISIONES (Canvas 2D + sonido Web Audio)
   ========================================================= */

const PRESETS = {
  comidas: ["Milanesa c/ puré", "Empanadas", "Pizza", "Hamburguesa", "Asado / Choripán", "Fideos c/ tuco", "Lomito", "Sushi"],
  cs: ["de_dust2", "de_inferno", "de_nuke", "de_train", "de_mirage", "cs_italy", "fy_pool_day", "aim_map"],
  sino: ["¡Sí, de una!", "No ni loco", "Mandale sin miedo", "Mejor dejalo", "Sí, pero mañana", "Ni lo pienses"],
  pelis: ["Acción", "Terror", "Comedia", "Ciencia Ficción", "Anime", "Documental", "Serie corta"]
};

const COLORS = ["#e11d74", "#0284c7", "#16a34a", "#d97706", "#7c3aed", "#0891b2", "#dc2626", "#4f46e5", "#059669", "#ea580c"];

export function initRuleta({ getState, saveState, escapeHtml, showToast }) {
  const canvas = document.getElementById("ruleta-canvas");
  const ctx = canvas.getContext("2d");
  const resultEl = document.getElementById("ruleta-result");
  const listEl = document.getElementById("ruleta-list");
  const addForm = document.getElementById("ruleta-add-form");
  const newItemInput = document.getElementById("ruleta-new-item");
  const spinBtn = document.getElementById("btn-spin");
  const soundBtn = document.getElementById("btn-ruleta-sound");

  let angle = 0;
  let spinning = false;
  let soundOn = true;
  let audioCtx = null;

  function playTick(freq = 560) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.045);
    } catch {}
  }

  function getOptions() {
    const opts = getState().ruletaOptions;
    return Array.isArray(opts) && opts.length ? opts : PRESETS.comidas.slice();
  }

  function drawWheel() {
    const opts = getOptions();
    const n = opts.length;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = cx - 8;
    const arc = (Math.PI * 2) / n;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < n; i++) {
      const start = angle + i * arc;
      const end = start + arc;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + arc / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = n > 10 ? "700 12px Outfit, sans-serif" : "700 14px Outfit, sans-serif";
      const label = opts[i].length > 18 ? opts[i].slice(0, 17) + "…" : opts[i];
      ctx.fillText(label, r - 14, 5);
      ctx.restore();
    }

    // Centro
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "rgba(15,23,42,0.2)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function renderList() {
    const opts = getOptions();
    listEl.innerHTML = opts
      .map(
        (opt, idx) => `
      <li class="option-item">
        <span class="option-item__left">
          <span class="option-item__dot" style="background:${COLORS[idx % COLORS.length]}"></span>
          <span>${escapeHtml(opt)}</span>
        </span>
        <button type="button" class="del-x" data-rm-opt="${idx}" aria-label="Quitar ${escapeHtml(opt)}">×</button>
      </li>`
      )
      .join("");
    drawWheel();
  }

  function spin() {
    const opts = getOptions();
    if (spinning || opts.length < 2) {
      if (opts.length < 2) showToast("Agregá al menos 2 opciones para girar.");
      return;
    }
    spinning = true;
    spinBtn.disabled = true;
    resultEl.textContent = "Girando...";

    const startAngle = angle;
    const extraTurns = (5 + Math.random() * 4) * Math.PI * 2;
    const duration = 3800;
    const startTime = performance.now();
    const arc = (Math.PI * 2) / opts.length;
    let lastSlice = -1;

    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const easeOut = 1 - Math.pow(1 - t, 3.6);
      angle = startAngle + extraTurns * easeOut;
      drawWheel();

      const pointerAngle = ((Math.PI * 1.5 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const slice = Math.floor(pointerAngle / arc) % opts.length;
      if (slice !== lastSlice) {
        lastSlice = slice;
        playTick(500 + (1 - t) * 260);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        spinning = false;
        spinBtn.disabled = false;
        playTick(880);
        resultEl.textContent = `🎉 Ganó: ${opts[slice]}`;
      }
    }
    requestAnimationFrame(frame);
  }

  spinBtn.addEventListener("click", spin);
  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? "🔊 Sonido" : "🔇 Silencio";
  });

  document.getElementById("ruleta-presets").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-preset]");
    if (!btn) return;
    const preset = PRESETS[btn.dataset.preset];
    if (!preset) return;
    getState().ruletaOptions = preset.slice();
    saveState();
    resultEl.textContent = "Preset cargado — ¡Tocá Girar!";
    renderList();
  });

  addForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = newItemInput.value.trim();
    if (!val) return;
    getState().ruletaOptions.push(val.slice(0, 40));
    saveState();
    newItemInput.value = "";
    renderList();
  });

  listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rm-opt]");
    if (!btn) return;
    const idx = Number(btn.dataset.rmOpt);
    const opts = getState().ruletaOptions;
    if (opts.length <= 2) {
      showToast("Dejá al menos 2 opciones en la ruleta.");
      return;
    }
    opts.splice(idx, 1);
    saveState();
    renderList();
  });

  return { render: renderList };
}
