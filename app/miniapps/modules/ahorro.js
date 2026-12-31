/* =========================================================
   2) CONTADOR DE AHORRO / GASTO EN VIVO
   ========================================================= */

const PERIOD_SECONDS = {
  day: 86400,
  week: 86400 * 7,
  month: 86400 * 30.4375
};

const PERIOD_LABEL = {
  day: "por día",
  week: "por semana",
  month: "por mes"
};

const fmtMoney = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function formatElapsed(sec) {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(ss).padStart(2, "0")}s`;
}

function toDatetimeLocal(date) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

export function initAhorro({ getState, saveState, escapeHtml, showToast }) {
  const grid = document.getElementById("trackers-grid");
  const formCard = document.getElementById("tracker-form-card");
  const form = document.getElementById("tracker-form");
  const btnNew = document.getElementById("btn-new-tracker");
  const btnCancel = document.getElementById("btn-cancel-tracker");
  const startIn = document.getElementById("tr-start");

  function render() {
    const list = getState().trackers || [];
    if (!list.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--muted);">No tenés contadores todavía. Tocá <strong>+ Nuevo contador</strong> para empezar.</div>`;
      return;
    }

    grid.innerHTML = list
      .map((t) => {
        const isSave = t.type !== "spend";
        return `
        <article class="card tracker-card" data-tracker-id="${escapeHtml(t.id)}">
          <div class="tracker-card__top">
            <span class="tracker-badge ${isSave ? "tracker-badge--save" : "tracker-badge--spend"}">
              ${isSave ? "💚 Ahorro" : "❤️ Gasto"}
            </span>
            <button type="button" class="del-x" data-del-tracker="${escapeHtml(t.id)}" title="Eliminar" aria-label="Eliminar">×</button>
          </div>
          <strong style="font-size:1.05rem;">${escapeHtml(t.name)}</strong>
          <div class="tracker-money ${isSave ? "tracker-money--save" : "tracker-money--spend"}" data-money-id="${escapeHtml(t.id)}">$0,00</div>
          <div class="tracker-elapsed" data-elapsed-id="${escapeHtml(t.id)}">0d 00h 00m 00s</div>
          <div class="tracker-foot">
            <span>$${Number(t.amount).toLocaleString("es-AR")} ${PERIOD_LABEL[t.period] || "por día"}</span>
            <button type="button" class="chip-btn" data-reset-tracker="${escapeHtml(t.id)}">Reiniciar ahora</button>
          </div>
        </article>`;
      })
      .join("");
    tick();
  }

  function tick() {
    const now = Date.now();
    const list = getState().trackers || [];
    for (const t of list) {
      const startMs = new Date(t.startIso).getTime();
      const elapsedSec = Math.max(0, (now - startMs) / 1000);
      const ratePerSec = Number(t.amount) / (PERIOD_SECONDS[t.period] || 86400);
      const total = elapsedSec * ratePerSec;

      const mEl = grid.querySelector(`[data-money-id="${CSS.escape(t.id)}"]`);
      const eEl = grid.querySelector(`[data-elapsed-id="${CSS.escape(t.id)}"]`);
      if (mEl) mEl.textContent = fmtMoney.format(total);
      if (eEl) eEl.textContent = `Tiempo: ${formatElapsed(elapsedSec)}`;
    }
  }

  btnNew.addEventListener("click", () => {
    form.reset();
    startIn.value = toDatetimeLocal(new Date());
    formCard.hidden = false;
    document.getElementById("tr-name").focus();
  });

  btnCancel.addEventListener("click", () => {
    formCard.hidden = true;
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("tr-name").value.trim();
    const type = document.getElementById("tr-type").value;
    const amount = Number(document.getElementById("tr-amount").value);
    const period = document.getElementById("tr-period").value;
    const startVal = startIn.value;
    if (!name || !Number.isFinite(amount) || amount <= 0 || !startVal) return;

    getState().trackers.unshift({
      id: `tr-${Date.now()}`,
      name: name.slice(0, 60),
      type: type === "spend" ? "spend" : "save",
      amount,
      period,
      startIso: new Date(startVal).toISOString()
    });
    saveState();
    formCard.hidden = true;
    render();
    showToast("Contador agregado.");
  });

  grid.addEventListener("click", (e) => {
    const del = e.target.closest("[data-del-tracker]");
    if (del) {
      getState().trackers = getState().trackers.filter((x) => x.id !== del.dataset.delTracker);
      saveState();
      render();
      return;
    }
    const rst = e.target.closest("[data-reset-tracker]");
    if (rst) {
      const item = getState().trackers.find((x) => x.id === rst.dataset.resetTracker);
      if (item) {
        item.startIso = new Date().toISOString();
        saveState();
        tick();
        showToast("Contador reiniciado desde ahora.");
      }
    }
  });

  return { render, tick };
}
