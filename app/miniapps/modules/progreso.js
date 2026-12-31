/* =========================================================
   6) PROGRESO DEL TIEMPO EN VIVO (6 decimales)
   ========================================================= */

export function initProgreso() {
  const grid = document.getElementById("progress-grid");

  const items = [
    { id: "year", title: "Año actual" },
    { id: "month", title: "Mes actual" },
    { id: "week", title: "Semana actual (Lun → Dom)" },
    { id: "day", title: "Día de hoy" },
    { id: "weekend", title: "Camino al fin de semana" }
  ];

  function render() {
    grid.innerHTML = items
      .map(
        (it) => `
      <article class="card prog-card">
        <div class="prog-card__head">
          <span class="prog-card__title" id="prog-title-${it.id}">${it.title}</span>
          <span class="prog-card__pct" id="prog-pct-${it.id}">0.000000%</span>
        </div>
        <div class="prog-bar"><div class="prog-bar__fill" id="prog-fill-${it.id}" style="width:0%"></div></div>
        <div class="prog-card__meta" id="prog-meta-${it.id}">--</div>
      </article>`
      )
      .join("");
    tick();
  }

  function setCard(id, title, pct, meta) {
    const clamped = Math.max(0, Math.min(100, pct));
    const tEl = document.getElementById(`prog-title-${id}`);
    const pEl = document.getElementById(`prog-pct-${id}`);
    const fEl = document.getElementById(`prog-fill-${id}`);
    const mEl = document.getElementById(`prog-meta-${id}`);
    if (tEl && title) tEl.textContent = title;
    if (pEl) pEl.textContent = `${clamped.toFixed(6)}%`;
    if (fEl) fEl.style.width = `${clamped.toFixed(4)}%`;
    if (mEl) mEl.textContent = meta;
  }

  function tick() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();

    // Año
    const startYear = new Date(y, 0, 1).getTime();
    const endYear = new Date(y + 1, 0, 1).getTime();
    const yearPct = ((now.getTime() - startYear) / (endYear - startYear)) * 100;
    const daysLeftYear = Math.ceil((endYear - now.getTime()) / 86400000);
    setCard("year", `Año ${y}`, yearPct, `Quedan ${daysLeftYear} día(s) para el ${y + 1}`);

    // Mes
    const startMonth = new Date(y, m, 1).getTime();
    const endMonth = new Date(y, m + 1, 1).getTime();
    const monthPct = ((now.getTime() - startMonth) / (endMonth - startMonth)) * 100;
    const monthName = new Intl.DateTimeFormat("es-AR", { month: "long" }).format(now);
    const capMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
    setCard("month", `Mes de ${capMonth}`, monthPct, `Día ${d} de ${new Date(y, m + 1, 0).getDate()}`);

    // Semana (Lun 00:00 -> Lun siguiente 00:00)
    const dayOfWeekMon = (now.getDay() + 6) % 7;
    const startWeek = new Date(y, m, d - dayOfWeekMon, 0, 0, 0, 0).getTime();
    const endWeek = startWeek + 7 * 86400000;
    const weekPct = ((now.getTime() - startWeek) / (endWeek - startWeek)) * 100;
    setCard("week", "Semana actual", weekPct, `Día ${dayOfWeekMon + 1} de 7`);

    // Día
    const startDay = new Date(y, m, d, 0, 0, 0, 0).getTime();
    const endDay = startDay + 86400000;
    const dayPct = ((now.getTime() - startDay) / (endDay - startDay)) * 100;
    const hrsLeft = ((endDay - now.getTime()) / 3600000).toFixed(1);
    setCard("day", "Día de hoy", dayPct, `Quedan ${hrsLeft} horas de hoy`);

    // Fin de semana (Lun 00:00 -> Vie 18:00)
    const friEvening = startWeek + 4 * 86400000 + 18 * 3600000;
    if (now.getTime() >= friEvening) {
      setCard("weekend", "¡Ya es fin de semana!", 100, "🎉 Disfrutalo que pasa volando");
    } else {
      const wkndPct = ((now.getTime() - startWeek) / (friEvening - startWeek)) * 100;
      const hrsToWknd = ((friEvening - now.getTime()) / 3600000).toFixed(1);
      setCard("weekend", "Camino al finde (Vie 18hs)", wkndPct, `Faltan ${hrsToWknd} horas para desconectar`);
    }
  }

  return { render, tick };
}
