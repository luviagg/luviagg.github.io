/* =========================================================
   4) RUIDO AMBIENTE (100% Web Audio API, sin archivos MP3)
   ========================================================= */

const CHANNELS = [
  { id: "lluvia", name: "Lluvia", icon: "🌧️", filterType: "bandpass", freq: 1100, q: 0.7, noise: "pink" },
  { id: "viento", name: "Viento", icon: "🌬️", filterType: "bandpass", freq: 420, q: 2.2, noise: "brown" },
  { id: "fuego", name: "Fogata", icon: "🔥", filterType: "lowpass", freq: 340, q: 1.0, noise: "brown" },
  { id: "mar", name: "Olas del mar", icon: "🌊", filterType: "lowpass", freq: 520, q: 0.9, noise: "pink" },
  { id: "marron", name: "Ruido marrón", icon: "🟫", filterType: "lowpass", freq: 240, q: 0.5, noise: "brown" },
  { id: "blanco", name: "Ruido blanco", icon: "⬜", filterType: "highpass", freq: 300, q: 0.5, noise: "white" }
];

const AMB_PRESETS = {
  tormenta: { lluvia: 70, viento: 45, mar: 20, fuego: 0, marron: 15, blanco: 0 },
  fogata: { fuego: 75, viento: 20, lluvia: 15, mar: 0, marron: 10, blanco: 0 },
  focus: { marron: 55, lluvia: 30, viento: 0, fuego: 0, mar: 0, blanco: 10 },
  reset: { lluvia: 0, viento: 0, fuego: 0, mar: 0, marron: 0, blanco: 0 }
};

function createNoiseBuffer(ctx, type) {
  const size = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buf.getChannelData(0);
  if (type === "white") {
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
  } else if (type === "pink") {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < size; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.09;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0;
    for (let i = 0; i < size; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      data[i] = last * 3.2;
    }
  }
  return buf;
}

export function initAmbiente({ showToast }) {
  const grid = document.getElementById("amb-grid");
  const toggleBtn = document.getElementById("amb-toggle");
  const timerStatus = document.getElementById("amb-timer-status");

  let audioCtx = null;
  let playing = false;
  let nodes = {};
  let volumes = { lluvia: 50, viento: 0, fuego: 0, mar: 0, marron: 25, blanco: 0 };
  let stopTimeout = null;
  let timerEndMs = 0;
  let timerInt = null;

  function render() {
    grid.innerHTML = CHANNELS.map(
      (ch) => `
      <div class="amb-channel">
        <div class="amb-channel__head">
          <span>${ch.icon} ${ch.name}</span>
          <span data-amb-val="${ch.id}">${volumes[ch.id] || 0}%</span>
        </div>
        <input type="range" min="0" max="100" value="${volumes[ch.id] || 0}" data-amb-slider="${ch.id}" aria-label="Volumen de ${ch.name}">
      </div>`
    ).join("");
  }

  function ensureAudio() {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const buffers = {
      white: createNoiseBuffer(audioCtx, "white"),
      pink: createNoiseBuffer(audioCtx, "pink"),
      brown: createNoiseBuffer(audioCtx, "brown")
    };
    for (const ch of CHANNELS) {
      const src = audioCtx.createBufferSource();
      src.buffer = buffers[ch.noise];
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = ch.filterType;
      filter.frequency.value = ch.freq;
      filter.Q.value = ch.q;

      const gain = audioCtx.createGain();
      gain.gain.value = (volumes[ch.id] || 0) / 350;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
      nodes[ch.id] = { src, gain };
    }
  }

  function setPlaying(next) {
    playing = next;
    if (playing) {
      ensureAudio();
      if (audioCtx.state === "suspended") audioCtx.resume();
      toggleBtn.textContent = "⏸ Pausar";
    } else {
      if (audioCtx && audioCtx.state === "running") audioCtx.suspend();
      toggleBtn.textContent = "▶ Reproducir";
    }
  }

  function applyVolumes() {
    for (const ch of CHANNELS) {
      const v = volumes[ch.id] || 0;
      const lbl = grid.querySelector(`[data-amb-val="${ch.id}"]`);
      const sld = grid.querySelector(`[data-amb-slider="${ch.id}"]`);
      if (lbl) lbl.textContent = `${v}%`;
      if (sld) sld.value = String(v);
      if (nodes[ch.id] && audioCtx) {
        nodes[ch.id].gain.gain.setTargetAtTime(v / 350, audioCtx.currentTime, 0.06);
      }
    }
  }

  toggleBtn.addEventListener("click", () => setPlaying(!playing));

  grid.addEventListener("input", (e) => {
    const slider = e.target.closest("[data-amb-slider]");
    if (!slider) return;
    const id = slider.dataset.ambSlider;
    volumes[id] = Number(slider.value);
    applyVolumes();
    if (!playing && volumes[id] > 0) setPlaying(true);
  });

  document.querySelectorAll("[data-amb-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = AMB_PRESETS[btn.dataset.ambPreset];
      if (!p) return;
      volumes = { ...p };
      applyVolumes();
      if (btn.dataset.ambPreset === "reset") setPlaying(false);
      else if (!playing) setPlaying(true);
    });
  });

  document.querySelectorAll("[data-amb-timer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearTimeout(stopTimeout);
      clearInterval(timerInt);
      const mins = Number(btn.dataset.ambTimer);
      if (!mins) {
        timerStatus.textContent = "Desactivado";
        return;
      }
      if (!playing) setPlaying(true);
      timerEndMs = Date.now() + mins * 60000;
      const updateStatus = () => {
        const leftSec = Math.max(0, Math.ceil((timerEndMs - Date.now()) / 1000));
        const m = Math.floor(leftSec / 60);
        const s = leftSec % 60;
        timerStatus.textContent = `Se apaga en ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      };
      updateStatus();
      timerInt = setInterval(updateStatus, 1000);
      stopTimeout = setTimeout(() => {
        clearInterval(timerInt);
        setPlaying(false);
        timerStatus.textContent = "Finalizado";
        showToast("Ruido ambiente apagado por el temporizador.");
      }, mins * 60000);
    });
  });

  return { render };
}
