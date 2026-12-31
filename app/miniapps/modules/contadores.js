/* =========================================================
   7) CONTADORES DE PAVADAS (+1 / -1 / Reset)
   ========================================================= */

export function initContadores({ getState, saveState, escapeHtml, showToast }) {
  const grid = document.getElementById("counters-grid");
  const form = document.getElementById("counter-add-form");
  const emojiIn = document.getElementById("counter-new-emoji");
  const nameIn = document.getElementById("counter-new-name");

  function render() {
    const list = getState().counters || [];
    if (!list.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--muted);">No tenés contadores todavía. Agregá uno arriba.</div>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (c) => `
      <article class="card counter-card" data-cid="${escapeHtml(c.id)}">
        <div class="counter-card__head">
          <span>${escapeHtml(c.emoji || "🔢")} ${escapeHtml(c.name)}</span>
          <button type="button" class="del-x" data-del-counter="${escapeHtml(c.id)}" aria-label="Borrar">×</button>
        </div>
        <div class="counter-card__val">${Number(c.value) || 0}</div>
        <div class="counter-card__btns">
          <button type="button" class="btn btn--ghost" data-step="-1" data-target="${escapeHtml(c.id)}" aria-label="Restar 1">−1</button>
          <button type="button" class="btn btn--primary" data-step="1" data-target="${escapeHtml(c.id)}" aria-label="Sumar 1">+1</button>
        </div>
        <button type="button" class="chip-btn" data-reset-counter="${escapeHtml(c.id)}">Poner en 0</button>
      </article>`
      )
      .join("");
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameIn.value.trim();
    if (!name) return;
    getState().counters.push({
      id: `cnt-${Date.now()}`,
      emoji: (emojiIn.value.trim() || "🔢").slice(0, 4),
      name: name.slice(0, 40),
      value: 0
    });
    saveState();
    nameIn.value = "";
    render();
    showToast("Contador creado.");
  });

  grid.addEventListener("click", (e) => {
    const stepBtn = e.target.closest("[data-step]");
    if (stepBtn) {
      const item = getState().counters.find((x) => x.id === stepBtn.dataset.target);
      if (item) {
        item.value = Math.max(0, (Number(item.value) || 0) + Number(stepBtn.dataset.step));
        saveState();
        render();
      }
      return;
    }
    const rstBtn = e.target.closest("[data-reset-counter]");
    if (rstBtn) {
      const item = getState().counters.find((x) => x.id === rstBtn.dataset.resetCounter);
      if (item) {
        item.value = 0;
        saveState();
        render();
      }
      return;
    }
    const delBtn = e.target.closest("[data-del-counter]");
    if (delBtn) {
      getState().counters = getState().counters.filter((x) => x.id !== delBtn.dataset.delCounter);
      saveState();
      render();
    }
  });

  return { render };
}
