/* =========================================================
   3) REFLEJOS (ms), CPS (5s) Y MINI AIM (CS Trainer)
   ========================================================= */

export function initReflejos({ getState, saveState }) {
  // Subtabs
  document.querySelectorAll("[data-reflex-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.reflexMode;
      document.querySelectorAll("[data-reflex-mode]").forEach((b) => b.classList.toggle("is-active", b === btn));
      document.getElementById("reflex-reaction").hidden = mode !== "reaction";
      document.getElementById("reflex-cps").hidden = mode !== "cps";
      document.getElementById("reflex-aim").hidden = mode !== "aim";
    });
  });

  /* --- 3A: REACCIÓN (ms) --- */
  const pad = document.getElementById("reaction-pad");
  const rxTitle = document.getElementById("rx-title");
  const rxSub = document.getElementById("rx-sub");
  const rxLast = document.getElementById("rx-last");
  const rxAvg = document.getElementById("rx-avg");
  const rxBest = document.getElementById("rx-best");

  let rxState = "idle"; // idle | wait | go
  let rxTimer = null;
  let rxStart = 0;
  let rxHistory = [];

  function renderRecords() {
    const rec = getState().records || {};
    rxBest.textContent = rec.reactionMs ? `${rec.reactionMs} ms` : "--";
    document.getElementById("cps-best").textContent = rec.cps ? `${rec.cps.toFixed(1)} CPS` : "--";
    document.getElementById("aim-best").textContent = rec.aimSec ? `${rec.aimSec.toFixed(2)}s` : "--";
  }

  pad.addEventListener("pointerdown", () => {
    if (rxState === "idle") {
      rxState = "wait";
      pad.className = "reaction-pad is-wait";
      rxTitle.textContent = "Esperá el VERDE...";
      rxSub.textContent = "No te adelantes";
      const delay = 1400 + Math.random() * 2800;
      rxTimer = setTimeout(() => {
        rxState = "go";
        rxStart = performance.now();
        pad.className = "reaction-pad is-go";
        rxTitle.textContent = "¡AHORA!";
        rxSub.textContent = "¡Hacé clic ya!";
      }, delay);
    } else if (rxState === "wait") {
      clearTimeout(rxTimer);
      rxState = "idle";
      pad.className = "reaction-pad is-early";
      rxTitle.textContent = "¡Muy temprano!";
      rxSub.textContent = "Hacé clic para intentar de nuevo";
    } else if (rxState === "go") {
      const ms = Math.round(performance.now() - rxStart);
      rxState = "idle";
      pad.className = "reaction-pad is-idle";
      rxTitle.textContent = `${ms} ms`;
      rxSub.textContent = ms < 200 ? "🔥 Reflejos de Global Elite — Clic para repetir" : "Hacé clic para intentar de nuevo";
      rxLast.textContent = `${ms} ms`;
      rxHistory.push(ms);
      if (rxHistory.length > 5) rxHistory.shift();
      const avg = Math.round(rxHistory.reduce((a, b) => a + b, 0) / rxHistory.length);
      rxAvg.textContent = `${avg} ms`;

      const rec = getState().records;
      if (!rec.reactionMs || ms < rec.reactionMs) {
        rec.reactionMs = ms;
        saveState();
        renderRecords();
      }
    }
  });

  /* --- 3B: CPS (5 segundos) --- */
  const cpsPad = document.getElementById("cps-pad");
  const cpsTitle = document.getElementById("cps-title");
  const cpsSub = document.getElementById("cps-sub");
  const cpsTimeEl = document.getElementById("cps-time");
  const cpsClicksEl = document.getElementById("cps-clicks");
  const cpsRateEl = document.getElementById("cps-rate");
  const cpsResetBtn = document.getElementById("cps-reset");

  let cpsRunning = false;
  let cpsDone = false;
  let cpsClicks = 0;
  let cpsStart = 0;
  let cpsInt = null;

  function resetCps() {
    clearInterval(cpsInt);
    cpsRunning = false;
    cpsDone = false;
    cpsClicks = 0;
    cpsTimeEl.textContent = "5.0s";
    cpsClicksEl.textContent = "0";
    cpsRateEl.textContent = "0.0 CPS";
    cpsTitle.textContent = "¡Hacé clic acá a toda velocidad!";
    cpsSub.textContent = "El cronómetro de 5 segundos arranca con tu primer clic";
  }

  cpsPad.addEventListener("pointerdown", () => {
    if (cpsDone) return;
    if (!cpsRunning) {
      cpsRunning = true;
      cpsClicks = 0;
      cpsStart = performance.now();
      cpsTitle.textContent = "¡SEGUÍ!";
      cpsSub.textContent = "¡Más rápido!";
      cpsInt = setInterval(() => {
        const elapsed = (performance.now() - cpsStart) / 1000;
        const left = Math.max(0, 5 - elapsed);
        cpsTimeEl.textContent = `${left.toFixed(1)}s`;
        const rate = elapsed > 0 ? cpsClicks / elapsed : 0;
        cpsRateEl.textContent = `${rate.toFixed(1)} CPS`;
        if (left <= 0) {
          clearInterval(cpsInt);
          cpsRunning = false;
          cpsDone = true;
          const finalRate = cpsClicks / 5;
          cpsRateEl.textContent = `${finalRate.toFixed(1)} CPS`;
          cpsTitle.textContent = `${finalRate.toFixed(1)} CPS (${cpsClicks} clics)`;
          cpsSub.textContent = "Tocá Reiniciar test para volver a probar";
          const rec = getState().records;
          if (!rec.cps || finalRate > rec.cps) {
            rec.cps = finalRate;
            saveState();
            renderRecords();
          }
        }
      }, 60);
    }
    cpsClicks++;
    cpsClicksEl.textContent = String(cpsClicks);
  });

  cpsResetBtn.addEventListener("click", resetCps);

  /* --- 3C: MINI AIM (15 objetivos) --- */
  const arena = document.getElementById("aim-arena");
  const overlay = document.getElementById("aim-overlay");
  const aimMsg = document.getElementById("aim-msg");
  const aimStartBtn = document.getElementById("aim-start");
  const target = document.getElementById("aim-target");
  const aimLeftEl = document.getElementById("aim-left");
  const aimTimeEl = document.getElementById("aim-time");
  const aimAccEl = document.getElementById("aim-acc");

  let aimActive = false;
  let aimLeft = 15;
  let aimHits = 0;
  let aimShots = 0;
  let aimStartMs = 0;
  let aimInt = null;

  function placeTarget() {
    const padPx = 36;
    const x = padPx + Math.random() * Math.max(40, arena.clientWidth - padPx * 2);
    const y = padPx + Math.random() * Math.max(40, arena.clientHeight - padPx * 2);
    target.style.left = `${x}px`;
    target.style.top = `${y}px`;
  }

  aimStartBtn.addEventListener("click", () => {
    aimActive = true;
    aimLeft = 15;
    aimHits = 0;
    aimShots = 0;
    aimStartMs = performance.now();
    aimLeftEl.textContent = "15";
    aimAccEl.textContent = "100%";
    overlay.hidden = true;
    target.hidden = false;
    placeTarget();
    clearInterval(aimInt);
    aimInt = setInterval(() => {
      aimTimeEl.textContent = `${((performance.now() - aimStartMs) / 1000).toFixed(2)}s`;
    }, 50);
  });

  arena.addEventListener("pointerdown", (e) => {
    if (!aimActive) return;
    aimShots++;
    if (e.target === target) {
      aimHits++;
      aimLeft--;
      aimLeftEl.textContent = String(aimLeft);
      if (aimLeft <= 0) {
        aimActive = false;
        clearInterval(aimInt);
        const totalSec = (performance.now() - aimStartMs) / 1000;
        aimTimeEl.textContent = `${totalSec.toFixed(2)}s`;
        const acc = Math.round((aimHits / aimShots) * 100);
        aimAccEl.textContent = `${acc}%`;
        target.hidden = true;
        overlay.hidden = false;
        aimMsg.textContent = `🎯 Terminado en ${totalSec.toFixed(2)}s · Precisión ${acc}%`;
        const rec = getState().records;
        if (!rec.aimSec || totalSec < rec.aimSec) {
          rec.aimSec = totalSec;
          saveState();
          renderRecords();
        }
        return;
      }
      placeTarget();
    }
    aimAccEl.textContent = `${Math.round((aimHits / aimShots) * 100)}%`;
  });

  return { render: renderRecords };
}
