import { COUNTRIES, COUNTRY_MAP, resolveRuleDate } from "./data.js";

const STORAGE_KEY = "luvia_cuantofalta_v1";
const ACCENT_KEY = "luvia-accent";
const THEME_KEY = "luvia_cuantofalta_theme";
const CLOCK_MODE_KEY = "luvia_cuantofalta_clock_mode";
const CLOCK_24H_KEY = "luvia_cuantofalta_clock_24h";

const DEFAULT_STATE = {
  version: 1,
  enabledCountries: ["AR"],
  customEvents: [],
  hiddenIds: [],
  bannerDismissed: false
};

const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

const USER_LOCALE = navigator.language || "es-AR";

const fmtFullDate = new Intl.DateTimeFormat(USER_LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
});

const fmtShortDate = new Intl.DateTimeFormat(USER_LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric"
});

const fmtMonthYear = new Intl.DateTimeFormat(USER_LOCALE, {
  month: "long",
  year: "numeric"
});

/**
 * Detecta el primer día de la semana según el sistema/idioma del usuario (0 = Dom, 1 = Lun, etc.).
 */
function getSystemFirstDayOfWeek() {
  try {
    if (typeof Intl !== "undefined" && typeof Intl.Locale === "function") {
      const loc = new Intl.Locale(USER_LOCALE);
      const info = typeof loc.getWeekInfo === "function" ? loc.getWeekInfo() : loc.weekInfo;
      if (info && typeof info.firstDay === "number") {
        return info.firstDay % 7; // Intl usa 7 = Domingo -> 0
      }
    }
  } catch {}
  return 0; // Domingo por defecto (calendario de Windows / es-AR)
}

const FIRST_WEEKDAY = getSystemFirstDayOfWeek();

function getSystemWeekdayLabels() {
  const fmt = new Intl.DateTimeFormat(USER_LOCALE, { weekday: "short" });
  // 2023-01-01 fue domingo (getDay() === 0)
  const labels = [];
  for (let i = 0; i < 7; i++) {
    const dayIndex = (FIRST_WEEKDAY + i) % 7;
    const raw = fmt.format(new Date(2023, 0, 1 + dayIndex)).replace(/\.$/, "");
    labels.push(raw);
  }
  return labels;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSameLocalDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function addMonthsSafe(date, months) {
  const targetMonth = date.getMonth() + months;
  const result = new Date(
    date.getFullYear(),
    targetMonth,
    1,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
  const lastDayOfTarget = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(date.getDate(), lastDayOfTarget));
  return result;
}

/**
 * Calcula diferencia exacta de calendario: años, meses, días, horas, minutos, segundos.
 */
function diffCalendar(now, target) {
  const totalMs = target.getTime() - now.getTime();
  if (totalMs <= 0) {
    return {
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalDays: 0,
      isPast: true
    };
  }

  let years = 0;
  let cursor = new Date(now.getTime());
  while (true) {
    const next = addMonthsSafe(cursor, 12);
    if (next.getTime() <= target.getTime()) {
      years++;
      cursor = next;
    } else {
      break;
    }
  }

  let months = 0;
  while (true) {
    const next = addMonthsSafe(cursor, 1);
    if (next.getTime() <= target.getTime()) {
      months++;
      cursor = next;
    } else {
      break;
    }
  }

  let rem = target.getTime() - cursor.getTime();
  const days = Math.floor(rem / 86400000);
  rem -= days * 86400000;
  const hours = Math.floor(rem / 3600000);
  rem -= hours * 3600000;
  const minutes = Math.floor(rem / 60000);
  rem -= minutes * 60000;
  const seconds = Math.floor(rem / 1000);

  return {
    years,
    months,
    days,
    hours,
    minutes,
    seconds,
    totalDays: Math.floor(totalMs / 86400000),
    isPast: false
  };
}

function toInputDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseCustomDate(dateStr, timeStr = "00:00") {
  const [y, m, d] = (dateStr || "").split("-").map(Number);
  const [hh, mm] = (timeStr || "00:00").split(":").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, Number.isFinite(hh) ? hh : 0, Number.isFinite(mm) ? mm : 0, 0, 0);
}

/* =========================================================
   ESTADO Y PERSISTENCIA LOCAL
   ========================================================= */

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return sanitizeState(parsed);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function sanitizeState(raw) {
  const enabledCountries = Array.isArray(raw?.enabledCountries)
    ? [...new Set(raw.enabledCountries.filter((c) => Boolean(COUNTRY_MAP[c])))]
    : ["AR"];

  const customEvents = Array.isArray(raw?.customEvents)
    ? raw.customEvents
        .filter((ev) => ev && typeof ev.title === "string" && typeof ev.date === "string")
        .map((ev) => ({
          id: typeof ev.id === "string" && ev.id ? ev.id : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: ev.title.trim().slice(0, 80),
          date: ev.date.slice(0, 10),
          time: /^\d{2}:\d{2}$/.test(ev.time || "") ? ev.time : "00:00",
          recurring: Boolean(ev.recurring),
          emoji: (typeof ev.emoji === "string" && ev.emoji.trim() ? ev.emoji.trim() : "🎉").slice(0, 4),
          color: /^#[0-9a-fA-F]{6}$/.test(ev.color || "") ? ev.color : "#ff007f",
          note: typeof ev.note === "string" ? ev.note.trim().slice(0, 120) : ""
        }))
        .filter((ev) => ev.title.length > 0 && parseCustomDate(ev.date, ev.time))
    : [];

  const hiddenIds = Array.isArray(raw?.hiddenIds)
    ? [...new Set(raw.hiddenIds.filter((id) => typeof id === "string"))]
    : [];

  return {
    version: 1,
    enabledCountries,
    customEvents,
    hiddenIds,
    bannerDismissed: Boolean(raw?.bannerDismissed)
  };
}

let state = loadState();
let pinnedEventId = null; // null = siempre el más próximo
let currentPage = "countdown"; // "countdown" | "upcoming" | "calendar" | "clock"
let clockMode = localStorage.getItem(CLOCK_MODE_KEY) === "analog" ? "analog" : "digital";
let clockUse24h = localStorage.getItem(CLOCK_24H_KEY) !== "false";
let calCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedCalDay = null; // "YYYY-MM-DD"
let cachedEvents = [];

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast("No se pudo guardar en localStorage (almacenamiento lleno o bloqueado).");
  }
}

/* =========================================================
   RESOLUCIÓN DE EVENTOS (PRÓXIMOS Y POR MES)
   ========================================================= */

function buildUpcomingEvents(now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const year = now.getFullYear();
  const hiddenSet = new Set(state.hiddenIds);
  const items = [];

  // 1) Países activos
  for (const code of state.enabledCountries) {
    const country = COUNTRY_MAP[code];
    if (!country) continue;
    for (const rule of country.events) {
      if (hiddenSet.has(rule.id)) continue;
      let target = resolveRuleDate(rule, year);
      if (target.getTime() < startOfToday.getTime()) {
        target = resolveRuleDate(rule, year + 1);
      }
      const isToday = isSameLocalDay(now, target);
      items.push({
        id: rule.id,
        title: rule.title,
        target,
        isToday,
        isPast: !isToday && target.getTime() < now.getTime(),
        source: "holiday",
        countryCode: country.code,
        countryName: country.name,
        flag: country.flag,
        color: country.color,
        kind: rule.kind,
        recurring: true,
        hasTime: false,
        note: ""
      });
    }
  }

  // 2) Fechas propias
  for (const ev of state.customEvents) {
    const base = parseCustomDate(ev.date, ev.time);
    if (!base) continue;
    let target = base;
    if (ev.recurring) {
      target = new Date(year, base.getMonth(), base.getDate(), base.getHours(), base.getMinutes(), 0, 0);
      if (target.getTime() < startOfToday.getTime()) {
        target = new Date(year + 1, base.getMonth(), base.getDate(), base.getHours(), base.getMinutes(), 0, 0);
      }
    }
    const isToday = isSameLocalDay(now, target);
    const isPast = !isToday && target.getTime() < now.getTime();
    items.push({
      id: ev.id,
      title: ev.title,
      target,
      isToday,
      isPast,
      source: "custom",
      countryCode: "CUSTOM",
      countryName: "Fecha propia",
      flag: ev.emoji || "🎉",
      color: ev.color || "#ff007f",
      kind: ev.recurring ? "Propia · Anual" : "Fecha propia",
      recurring: ev.recurring,
      hasTime: ev.time && ev.time !== "00:00",
      timeStr: ev.time || "00:00",
      note: ev.note || "",
      rawCustom: ev
    });
  }

  // Ordenar: futuros/hoy primero en orden cronológico, luego pasados recientes al final
  items.sort((a, b) => {
    if (a.isPast !== b.isPast) return a.isPast ? 1 : -1;
    if (a.isPast && b.isPast) return b.target.getTime() - a.target.getTime();
    return a.target.getTime() - b.target.getTime();
  });

  return items;
}

function getEventsForYearMonth(year, monthIndex) {
  const hiddenSet = new Set(state.hiddenIds);
  const byDay = new Map();
  const push = (day, ev) => {
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(ev);
  };

  for (const code of state.enabledCountries) {
    const country = COUNTRY_MAP[code];
    if (!country) continue;
    for (const rule of country.events) {
      if (hiddenSet.has(rule.id)) continue;
      const d = resolveRuleDate(rule, year);
      if (d.getFullYear() === year && d.getMonth() === monthIndex) {
        push(d.getDate(), {
          id: rule.id,
          title: rule.title,
          date: d,
          flag: country.flag,
          countryName: country.name,
          kind: rule.kind,
          color: country.color,
          source: "holiday"
        });
      }
    }
  }

  for (const ev of state.customEvents) {
    const base = parseCustomDate(ev.date, ev.time);
    if (!base) continue;
    if (ev.recurring) {
      if (base.getMonth() === monthIndex) {
        const d = new Date(year, monthIndex, base.getDate(), base.getHours(), base.getMinutes());
        push(d.getDate(), {
          id: ev.id,
          title: ev.title,
          date: d,
          flag: ev.emoji || "🎉",
          countryName: "Fecha propia",
          kind: "Propia · Anual",
          color: ev.color || "#ff007f",
          source: "custom"
        });
      }
    } else if (base.getFullYear() === year && base.getMonth() === monthIndex) {
      push(base.getDate(), {
        id: ev.id,
        title: ev.title,
        date: base,
        flag: ev.emoji || "🎉",
        countryName: "Fecha propia",
        kind: "Fecha propia",
        color: ev.color || "#ff007f",
        source: "custom"
      });
    }
  }

  return byDay;
}

/* =========================================================
   REFERENCIAS DOM
   ========================================================= */

const els = {
  banner: document.getElementById("storage-banner"),
  bannerClose: document.getElementById("banner-close-btn"),
  bannerExport: document.getElementById("banner-export-btn"),

  eyebrow: document.getElementById("stage-eyebrow"),
  btnPrev: document.getElementById("btn-prev-event"),
  btnNext: document.getElementById("btn-next-event"),
  btnJumpNearest: document.getElementById("btn-jump-nearest"),

  cdActive: document.getElementById("countdown-active"),
  cdEmpty: document.getElementById("countdown-empty"),

  cdDays: document.getElementById("cd-days"),
  cdMonths: document.getElementById("cd-months"),
  cdYears: document.getElementById("cd-years"),
  cdHours: document.getElementById("cd-hours"),
  cdMinutes: document.getElementById("cd-minutes"),
  cdSeconds: document.getElementById("cd-seconds"),

  cdDaysLabel: document.getElementById("cd-days-label"),
  cdMonthsLabel: document.getElementById("cd-months-label"),
  cdYearsLabel: document.getElementById("cd-years-label"),
  cdHoursLabel: document.getElementById("cd-hours-label"),
  cdMinutesLabel: document.getElementById("cd-minutes-label"),
  cdSecondsLabel: document.getElementById("cd-seconds-label"),

  stageFor: document.getElementById("stage-for-label"),
  stageTitle: document.getElementById("stage-title"),
  stageMeta: document.getElementById("stage-meta"),
  stageNote: document.getElementById("stage-note"),
  btnShare: document.getElementById("btn-share-current"),
  btnEditCurrent: document.getElementById("btn-edit-current"),

  countriesCount: document.getElementById("countries-count"),
  activeCountriesBar: document.getElementById("active-countries-bar"),
  footerCount: document.getElementById("footer-count"),

  searchInput: document.getElementById("search-input"),
  filterSource: document.getElementById("filter-source"),
  viewList: document.getElementById("view-list"),

  pageCountdown: document.getElementById("page-countdown"),
  pageUpcoming: document.getElementById("page-upcoming"),
  pageCalendar: document.getElementById("page-calendar"),
  pageClock: document.getElementById("page-clock"),
  manageToolbar: document.getElementById("manage-toolbar"),

  clockDigital: document.getElementById("clock-digital"),
  clockAnalog: document.getElementById("clock-analog"),
  clockFormatBtn: document.getElementById("clock-format-btn"),
  clockFullscreenBtn: document.getElementById("clock-fullscreen-btn"),
  clkHH: document.getElementById("clk-hh"),
  clkMM: document.getElementById("clk-mm"),
  clkSS: document.getElementById("clk-ss"),
  clkAmPm: document.getElementById("clk-ampm"),
  clockAnalogSub: document.getElementById("clock-analog-sub"),
  clockDate: document.getElementById("clock-date"),
  clockTz: document.getElementById("clock-tz"),
  analogTicks: document.getElementById("analog-ticks"),
  handHour: document.getElementById("hand-hour"),
  handMinute: document.getElementById("hand-minute"),
  handSecond: document.getElementById("hand-second"),

  calMonthTitle: document.getElementById("cal-month-title"),
  calWeekdays: document.getElementById("cal-weekdays"),
  calGrid: document.getElementById("cal-grid"),
  calDayDetail: document.getElementById("cal-day-detail"),
  calDayDetailTitle: document.getElementById("cal-day-detail-title"),
  calDayDetailList: document.getElementById("cal-day-detail-list"),
  calAddOnDay: document.getElementById("cal-add-on-day"),

  modalCustom: document.getElementById("modal-custom"),
  modalCustomTitle: document.getElementById("modal-custom-title"),
  customForm: document.getElementById("custom-event-form"),
  evId: document.getElementById("ev-id"),
  evTitle: document.getElementById("ev-title"),
  evDate: document.getElementById("ev-date"),
  evTime: document.getElementById("ev-time"),
  evEmoji: document.getElementById("ev-emoji"),
  evColor: document.getElementById("ev-color"),
  evNote: document.getElementById("ev-note"),
  evRecurring: document.getElementById("ev-recurring"),

  modalCountries: document.getElementById("modal-countries"),
  countriesGrid: document.getElementById("countries-grid"),
  btnRestoreHidden: document.getElementById("btn-restore-hidden"),

  importInput: document.getElementById("import-file-input"),
  toastRegion: document.getElementById("toast-region"),
  themeToggleBtn: document.getElementById("btn-theme-toggle"),
  themeToggleIcon: document.getElementById("theme-toggle-icon"),
  themeToggleLabel: document.getElementById("theme-toggle-label")
};

/* =========================================================
   RENDER PRINCIPAL Y TICK DE SEGUNDOS
   ========================================================= */

function getActiveEvent() {
  if (!cachedEvents.length) return null;
  if (pinnedEventId) {
    const found = cachedEvents.find((e) => e.id === pinnedEventId);
    if (found) return found;
    pinnedEventId = null;
  }
  return cachedEvents.find((e) => !e.isPast) || cachedEvents[0];
}

function renderHeroMeta(ev, diff) {
  els.stageTitle.textContent = ev.title;

  const dateText = fmtFullDate.format(ev.target);
  const capDate = dateText.charAt(0).toUpperCase() + dateText.slice(1);
  const timePart = ev.hasTime ? ` · ${ev.timeStr} hs` : "";

  const pills = [
    `<span class="meta-pill meta-pill--accent">${escapeHtml(ev.flag)} ${escapeHtml(ev.countryName)}</span>`,
    `<span class="meta-pill">📅 ${escapeHtml(capDate + timePart)}</span>`,
    `<span class="meta-pill">${escapeHtml(ev.kind)}</span>`
  ];

  if (!diff.isPast && (diff.months > 0 || diff.years > 0)) {
    pills.push(`<span class="meta-pill">Total: ${diff.totalDays} ${diff.totalDays === 1 ? "día" : "días"}</span>`);
  }

  els.stageMeta.innerHTML = pills.join("");

  if (ev.note) {
    els.stageNote.textContent = ev.note;
    els.stageNote.hidden = false;
  } else {
    els.stageNote.hidden = true;
  }

  els.btnEditCurrent.hidden = ev.source !== "custom";
  const nearest = cachedEvents.find((e) => !e.isPast) || cachedEvents[0];
  els.btnJumpNearest.hidden = !pinnedEventId || !nearest || nearest.id === ev.id;
}

function tickCountdown() {
  const now = new Date();
  const ev = getActiveEvent();

  if (!ev) {
    els.cdActive.hidden = true;
    els.cdEmpty.hidden = false;
    els.eyebrow.textContent = "SIN FECHAS";
    els.eyebrow.classList.remove("is-today");
    els.btnPrev.disabled = true;
    els.btnNext.disabled = true;
    els.btnJumpNearest.hidden = true;
    return;
  }

  els.cdActive.hidden = false;
  els.cdEmpty.hidden = true;
  els.btnPrev.disabled = cachedEvents.length <= 1;
  els.btnNext.disabled = cachedEvents.length <= 1;

  const diff = diffCalendar(now, ev.target);

  els.cdDays.textContent = pad2(diff.days);
  els.cdMonths.textContent = pad2(diff.months);
  els.cdYears.textContent = pad2(diff.years);
  els.cdHours.textContent = pad2(diff.hours);
  els.cdMinutes.textContent = pad2(diff.minutes);
  els.cdSeconds.textContent = pad2(diff.seconds);

  els.cdDaysLabel.textContent = diff.days === 1 ? "DÍA" : "DÍAS";
  els.cdMonthsLabel.textContent = diff.months === 1 ? "MES" : "MESES";
  els.cdYearsLabel.textContent = diff.years === 1 ? "AÑO" : "AÑOS";
  els.cdHoursLabel.textContent = diff.hours === 1 ? "HORA" : "HORAS";
  els.cdMinutesLabel.textContent = diff.minutes === 1 ? "MINUTO" : "MINUTOS";
  els.cdSecondsLabel.textContent = diff.seconds === 1 ? "SEGUNDO" : "SEGUNDOS";

  if (ev.isToday && diff.isPast) {
    els.eyebrow.textContent = "✨ ¡ES HOY! ✨";
    els.eyebrow.classList.add("is-today");
    els.stageFor.textContent = "HOY SE CELEBRA";
  } else if (ev.isPast) {
    els.eyebrow.textContent = "FECHA PASADA";
    els.eyebrow.classList.remove("is-today");
    els.stageFor.textContent = "YA PASÓ";
  } else {
    els.eyebrow.textContent = "FALTAN...";
    els.eyebrow.classList.remove("is-today");
    els.stageFor.textContent = "PARA";
  }

  renderHeroMeta(ev, diff);
}

function formatMiniCountdown(ev, now) {
  if (ev.isToday && ev.target.getTime() <= now.getTime()) return "¡Es hoy!";
  if (ev.isPast) return "Ya pasó";
  const d = diffCalendar(now, ev.target);
  if (d.years > 0) return `En ${d.years}a ${d.months}m ${d.days}d`;
  if (d.months > 0) return `En ${d.months}m ${d.days}d`;
  if (d.days > 0) return `En ${d.days}d ${d.hours}h`;
  if (d.hours > 0) return `En ${d.hours}h ${d.minutes}m`;
  return `En ${Math.max(1, d.minutes)} min`;
}

function renderActiveCountriesBar() {
  els.countriesCount.textContent = String(state.enabledCountries.length);
  if (!state.enabledCountries.length) {
    els.activeCountriesBar.innerHTML = `<span class="country-chip" style="opacity:.7">Sin países cargados (solo fechas propias)</span>`;
    return;
  }
  els.activeCountriesBar.innerHTML = state.enabledCountries
    .map((code) => {
      const c = COUNTRY_MAP[code];
      if (!c) return "";
      return `
        <span class="country-chip">
          <span class="country-chip__dot" style="background:${c.color}"></span>
          <span>${c.flag} ${escapeHtml(c.name)}</span>
          <button type="button" class="country-chip__rm" data-remove-country="${c.code}" aria-label="Quitar ${escapeHtml(c.name)}" title="Quitar ${escapeHtml(c.name)}">×</button>
        </span>
      `;
    })
    .join("");
}

function renderList() {
  const now = new Date();
  const q = els.searchInput.value.trim().toLowerCase();
  const filter = els.filterSource.value;
  const active = getActiveEvent();

  const filtered = cachedEvents.filter((ev) => {
    if (filter === "custom" && ev.source !== "custom") return false;
    if (filter === "holidays" && ev.source !== "holiday") return false;
    if (q) {
      const hay = `${ev.title} ${ev.countryName} ${ev.kind} ${ev.note}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    els.viewList.innerHTML = `
      <div class="list-empty">
        No hay fechas que coincidan con tu filtro. Probá agregar una fecha propia o activar un país.
      </div>
    `;
    return;
  }

  els.viewList.innerHTML = filtered
    .map((ev) => {
      const isSelected = active && active.id === ev.id;
      const mini = formatMiniCountdown(ev, now);
      const isTodayClass = ev.isToday ? " is-today" : "";
      const dateStr = fmtShortDate.format(ev.target) + (ev.hasTime ? ` · ${ev.timeStr} hs` : "");
      const actions =
        ev.source === "custom"
          ? `<button type="button" class="mini-btn" data-edit-id="${escapeHtml(ev.id)}">Editar</button>
             <button type="button" class="mini-btn mini-btn--del" data-del-id="${escapeHtml(ev.id)}">Borrar</button>`
          : `<button type="button" class="mini-btn mini-btn--del" data-hide-id="${escapeHtml(ev.id)}" title="Ocultar este feriado">Ocultar</button>`;

      return `
        <article class="event-card${isSelected ? " is-selected" : ""}" data-select-id="${escapeHtml(ev.id)}" tabindex="0" role="button" aria-pressed="${isSelected ? "true" : "false"}">
          <div class="event-card__top">
            <span class="event-card__tag" style="border-left: 3px solid ${escapeHtml(ev.color)}">${escapeHtml(ev.flag)} ${escapeHtml(ev.countryName)}</span>
            <span class="event-card__countdown${isTodayClass}">${escapeHtml(mini)}</span>
          </div>
          <h3 class="event-card__title">${escapeHtml(ev.title)}</h3>
          <div class="event-card__date">📅 ${escapeHtml(dateStr)}</div>
          <div class="event-card__foot">
            <span class="event-card__kind">${escapeHtml(ev.kind)}</span>
            <div class="event-card__btns">${actions}</div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderCalendar() {
  const year = calCursor.getFullYear();
  const month = calCursor.getMonth();
  const now = new Date();

  const rawTitle = fmtMonthYear.format(calCursor);
  els.calMonthTitle.textContent = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);

  if (els.calWeekdays && !els.calWeekdays.children.length) {
    els.calWeekdays.innerHTML = getSystemWeekdayLabels()
      .map((lbl) => `<span>${escapeHtml(lbl)}</span>`)
      .join("");
  }

  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() - FIRST_WEEKDAY + 7) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  // Siempre 6 filas (42 casilleros) para que el alto del calendario sea 100% uniforme mes a mes
  const totalCells = 42;

  const eventsByDay = getEventsForYearMonth(year, month);

  let html = "";
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    if (dayNum < 1) {
      html += `<div class="cal-cell is-outside" aria-hidden="true"><span class="cal-cell__num">${prevMonthDays + dayNum}</span></div>`;
      continue;
    }
    if (dayNum > daysInMonth) {
      html += `<div class="cal-cell is-outside" aria-hidden="true"><span class="cal-cell__num">${dayNum - daysInMonth}</span></div>`;
      continue;
    }

    const iso = `${year}-${pad2(month + 1)}-${pad2(dayNum)}`;
    const cellDate = new Date(year, month, dayNum);
    const isToday = isSameLocalDay(cellDate, now);
    const isSelected = selectedCalDay === iso;
    const dayEvents = eventsByDay.get(dayNum) || [];

    const hasHoliday = dayEvents.some((e) => e.source === "holiday");
    const hasCustom = dayEvents.some((e) => e.source === "custom");
    let highlightClass = "";
    if (hasHoliday && hasCustom) highlightClass = " has-both";
    else if (hasCustom) highlightClass = " has-custom";
    else if (hasHoliday) highlightClass = " has-holiday";

    const dots = dayEvents
      .slice(0, 3)
      .map((e) => `<span class="cal-dot" style="background:${escapeHtml(e.color)}"></span>`)
      .join("");

    const tooltip = dayEvents.length
      ? dayEvents.map((e) => `${e.flag} ${e.title}`).join(" · ")
      : `${dayNum} de ${rawTitle}`;

    html += `
      <button type="button" class="cal-cell${highlightClass}${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}" data-cal-day="${iso}" title="${escapeHtml(tooltip)}" aria-label="${escapeHtml(tooltip)}">
        <span class="cal-cell__num">${dayNum}</span>
        <span class="cal-cell__dots">${dots}</span>
      </button>
    `;
  }

  els.calGrid.innerHTML = html;
  renderCalendarDayDetail(eventsByDay);
}

function renderCalendarDayDetail(eventsByDay) {
  if (!selectedCalDay) {
    els.calDayDetail.hidden = true;
    return;
  }
  const [y, m, d] = selectedCalDay.split("-").map(Number);
  if (y !== calCursor.getFullYear() || m - 1 !== calCursor.getMonth()) {
    els.calDayDetail.hidden = true;
    return;
  }

  const dayDate = new Date(y, m - 1, d);
  els.calDayDetailTitle.textContent = fmtFullDate.format(dayDate);
  const dayEvents = eventsByDay.get(d) || [];

  if (!dayEvents.length) {
    els.calDayDetailList.innerHTML = `<p style="margin:0;color:var(--muted);font-size:.86rem;">No hay fechas cargadas para este día. Podés agregar una propia con el botón de arriba.</p>`;
  } else {
    els.calDayDetailList.innerHTML = dayEvents
      .map(
        (ev) => `
        <div class="cal-day-item">
          <div class="cal-day-item__info">
            <strong>${escapeHtml(ev.flag)} ${escapeHtml(ev.title)}</strong>
            <span>${escapeHtml(ev.countryName)} · ${escapeHtml(ev.kind)}</span>
          </div>
          <button type="button" class="chip-btn" data-focus-from-cal="${escapeHtml(ev.id)}">Ver contador</button>
        </div>
      `
      )
      .join("");
  }

  els.calDayDetail.hidden = false;
}

function renderCountriesModal() {
  els.countriesGrid.innerHTML = COUNTRIES.map((c) => {
    const active = state.enabledCountries.includes(c.code);
    return `
      <label class="country-option${active ? " is-active" : ""}" data-toggle-country="${c.code}">
        <div class="country-option__left">
          <span class="country-option__flag">${c.flag}</span>
          <div>
            <div class="country-option__name">${escapeHtml(c.name)}</div>
            <div class="country-option__count">${c.events.length} fechas</div>
          </div>
        </div>
        <input type="checkbox" ${active ? "checked" : ""} aria-label="Activar ${escapeHtml(c.name)}">
      </label>
    `;
  }).join("");

  els.btnRestoreHidden.hidden = state.hiddenIds.length === 0;
  if (state.hiddenIds.length > 0) {
    els.btnRestoreHidden.textContent = `Restaurar ${state.hiddenIds.length} feriado(s) oculto(s)`;
  }
}

function switchPage(page) {
  const valid = ["countdown", "upcoming", "calendar", "clock"].includes(page) ? page : "countdown";
  currentPage = valid;

  els.pageCountdown.hidden = valid !== "countdown";
  els.pageUpcoming.hidden = valid !== "upcoming";
  els.pageCalendar.hidden = valid !== "calendar";
  els.pageClock.hidden = valid !== "clock";
  els.manageToolbar.hidden = valid !== "upcoming" && valid !== "calendar";

  document.querySelectorAll(".main-nav__btn[data-page]").forEach((btn) => {
    const active = btn.dataset.page === valid;
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  if (valid === "calendar") renderCalendar();
  if (valid === "upcoming") renderList();
  if (valid === "clock") tickClock();
  window.scrollTo({ top: 0, behavior: "instant" });
}

/* =========================================================
   RELOJ GIGANTE (DIGITAL Y ANALÓGICO)
   ========================================================= */

function buildAnalogTicks() {
  if (!els.analogTicks || els.analogTicks.children.length) return;
  const ns = "http://www.w3.org/2000/svg";
  for (let i = 0; i < 60; i++) {
    const isHour = i % 5 === 0;
    const angle = (i * 6 * Math.PI) / 180;
    const rOuter = 104;
    const rInner = isHour ? 93 : 98;
    const line = document.createElementNS(ns, "line");
    line.setAttribute("x1", (120 + rInner * Math.sin(angle)).toFixed(2));
    line.setAttribute("y1", (120 - rInner * Math.cos(angle)).toFixed(2));
    line.setAttribute("x2", (120 + rOuter * Math.sin(angle)).toFixed(2));
    line.setAttribute("y2", (120 - rOuter * Math.cos(angle)).toFixed(2));
    line.setAttribute("class", isHour ? "analog-tick analog-tick--hour" : "analog-tick");
    els.analogTicks.appendChild(line);
  }
}

function applyClockMode(mode) {
  clockMode = mode === "analog" ? "analog" : "digital";
  try {
    localStorage.setItem(CLOCK_MODE_KEY, clockMode);
  } catch {}
  els.clockDigital.hidden = clockMode !== "digital";
  els.clockAnalog.hidden = clockMode !== "analog";
  els.clockFormatBtn.hidden = clockMode !== "digital";
  document.querySelectorAll("[data-clock-mode]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.clockMode === clockMode);
  });
  if (clockMode === "analog") buildAnalogTicks();
  tickClock();
}

function tickClock() {
  const now = new Date();
  const h24 = now.getHours();
  const m = now.getMinutes();
  const s = now.getSeconds();

  let displayH = h24;
  let ampm = "";
  if (!clockUse24h) {
    ampm = h24 >= 12 ? "PM" : "AM";
    displayH = h24 % 12 || 12;
  }

  els.clkHH.textContent = pad2(displayH);
  els.clkMM.textContent = pad2(m);
  els.clkSS.textContent = pad2(s);
  els.clkAmPm.textContent = ampm;
  els.clkAmPm.hidden = clockUse24h;
  els.clockAnalogSub.textContent = `${pad2(h24)}:${pad2(m)}:${pad2(s)}`;

  // Agujas analógicas
  const secDeg = s * 6;
  const minDeg = m * 6 + s * 0.1;
  const hourDeg = (h24 % 12) * 30 + m * 0.5;
  els.handSecond.style.transform = `rotate(${secDeg}deg)`;
  els.handMinute.style.transform = `rotate(${minDeg}deg)`;
  els.handHour.style.transform = `rotate(${hourDeg}deg)`;

  // Fecha y zona horaria
  const dateStr = fmtFullDate.format(now);
  els.clockDate.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const offsetMin = -now.getTimezoneOffset();
    const sign = offsetMin >= 0 ? "+" : "-";
    const absH = Math.floor(Math.abs(offsetMin) / 60);
    const absM = Math.abs(offsetMin) % 60;
    const utcStr = `UTC${sign}${absH}${absM ? ":" + pad2(absM) : ""}`;
    els.clockTz.textContent = tz ? `${tz.replace(/_/g, " ")} · ${utcStr}` : utcStr;
  } catch {
    els.clockTz.textContent = "";
  }
}

function refreshAll() {
  cachedEvents = buildUpcomingEvents(new Date());
  els.footerCount.textContent = String(cachedEvents.length);
  els.banner.hidden = state.bannerDismissed;
  renderActiveCountriesBar();
  tickCountdown();
  renderList();
  if (currentPage === "calendar") {
    renderCalendar();
  }
}

/* =========================================================
   MODALES, EXPORTAR / IMPORTAR Y ACCIONES
   ========================================================= */

function openModal(el) {
  el.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal(el) {
  el.hidden = true;
  document.body.style.overflow = "";
}

function openCustomModal(editId = null, prefillDate = null) {
  els.customForm.reset();
  if (editId) {
    const ev = state.customEvents.find((e) => e.id === editId);
    if (!ev) return;
    els.modalCustomTitle.textContent = "Editar fecha propia";
    els.evId.value = ev.id;
    els.evTitle.value = ev.title;
    els.evDate.value = ev.date;
    els.evTime.value = ev.time || "00:00";
    els.evEmoji.value = ev.emoji || "🎉";
    els.evColor.value = ev.color || "#ff007f";
    els.evNote.value = ev.note || "";
    els.evRecurring.checked = Boolean(ev.recurring);
  } else {
    els.modalCustomTitle.textContent = "Agregar fecha propia";
    els.evId.value = "";
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    els.evDate.value = prefillDate || toInputDate(tomorrow);
    els.evTime.value = "00:00";
    els.evEmoji.value = "🎉";
    els.evColor.value = "#ff007f";
    els.evRecurring.checked = false;
  }
  openModal(els.modalCustom);
  els.evTitle.focus();
}

function exportBackup() {
  const payload = {
    app: "LuvIA GG - ¿Cuánto Falta?",
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cuanto-falta-backup-${toInputDate(new Date())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Copia de seguridad exportada en JSON.");
}

function importBackupFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ""));
      const candidate = parsed?.data || parsed;
      if (!candidate || (!Array.isArray(candidate.enabledCountries) && !Array.isArray(candidate.customEvents))) {
        throw new Error("Formato inválido");
      }
      state = sanitizeState(candidate);
      pinnedEventId = null;
      saveState();
      refreshAll();
      showToast(`Respaldo importado: ${state.enabledCountries.length} país(es) y ${state.customEvents.length} fecha(s) propia(s).`);
    } catch {
      showToast("El archivo no es un respaldo válido de ¿Cuánto Falta?.");
    }
  };
  reader.readAsText(file, "utf-8");
}

function showToast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  els.toastRegion.appendChild(t);
  setTimeout(() => {
    t.remove();
  }, 3400);
}

/* =========================================================
   TEMA (CLARO POR DEFECTO / OSCURO) Y ACENTO
   ========================================================= */

function applyTheme(theme) {
  const valid = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = valid;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", valid === "dark" ? "#07090f" : "#f6f8fb");
  if (els.themeToggleIcon && els.themeToggleLabel) {
    els.themeToggleIcon.textContent = valid === "dark" ? "☀️" : "🌙";
    els.themeToggleLabel.textContent = valid === "dark" ? "Claro" : "Oscuro";
  }
  try {
    localStorage.setItem(THEME_KEY, valid);
  } catch {}
}

function applyAccent(accent) {
  const valid = ["pink", "cyan", "lime"].includes(accent) ? accent : "pink";
  document.documentElement.dataset.accent = valid;
  try {
    localStorage.setItem(ACCENT_KEY, valid);
  } catch {}
  document.querySelectorAll("[data-accent-pick]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.accentPick === valid);
  });
}

/* =========================================================
   EVENT LISTENERS
   ========================================================= */

function bindEvents() {
  // Tema claro / oscuro
  els.themeToggleBtn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  // Acento neón
  document.querySelectorAll("[data-accent-pick]").forEach((btn) => {
    btn.addEventListener("click", () => applyAccent(btn.dataset.accentPick));
  });

  // Banner local
  els.bannerClose.addEventListener("click", () => {
    state.bannerDismissed = true;
    saveState();
    els.banner.hidden = true;
  });
  els.bannerExport.addEventListener("click", exportBackup);
  document.getElementById("btn-export").addEventListener("click", exportBackup);

  // Importar
  document.getElementById("btn-import").addEventListener("click", () => {
    els.importInput.value = "";
    els.importInput.click();
  });
  els.importInput.addEventListener("change", (e) => {
    importBackupFile(e.target.files?.[0]);
  });

  // Navegación del hero (anterior / siguiente / volver al más próximo)
  els.btnPrev.addEventListener("click", () => {
    if (cachedEvents.length <= 1) return;
    const cur = getActiveEvent();
    const idx = cachedEvents.findIndex((e) => e.id === cur.id);
    const prevIdx = (idx - 1 + cachedEvents.length) % cachedEvents.length;
    pinnedEventId = cachedEvents[prevIdx].id;
    tickCountdown();
    renderList();
  });

  els.btnNext.addEventListener("click", () => {
    if (cachedEvents.length <= 1) return;
    const cur = getActiveEvent();
    const idx = cachedEvents.findIndex((e) => e.id === cur.id);
    const nextIdx = (idx + 1) % cachedEvents.length;
    pinnedEventId = cachedEvents[nextIdx].id;
    tickCountdown();
    renderList();
  });

  els.btnJumpNearest.addEventListener("click", () => {
    pinnedEventId = null;
    tickCountdown();
    renderList();
  });

  // Copiar cuenta actual
  els.btnShare.addEventListener("click", async () => {
    const ev = getActiveEvent();
    if (!ev) return;
    const d = diffCalendar(new Date(), ev.target);
    const text = d.isPast
      ? `✨ ¡Hoy es ${ev.title}! (${fmtShortDate.format(ev.target)})`
      : `⏳ Faltan ${d.days}d / ${d.months}m / ${d.years}a (${pad2(d.hours)}:${pad2(d.minutes)}:${pad2(d.seconds)}) para ${ev.title} (${fmtShortDate.format(ev.target)})`;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Cuenta regresiva copiada al portapapeles.");
    } catch {
      showToast(text);
    }
  });

  els.btnEditCurrent.addEventListener("click", () => {
    const ev = getActiveEvent();
    if (ev && ev.source === "custom") openCustomModal(ev.id);
  });

  // Navegación principal (barra superior)
  document.querySelectorAll("[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => switchPage(btn.dataset.page));
  });

  // Reloj: diseño Digital / Analógico, 24h/12h, Pantalla completa
  document.querySelectorAll("[data-clock-mode]").forEach((btn) => {
    btn.addEventListener("click", () => applyClockMode(btn.dataset.clockMode));
  });

  els.clockFormatBtn.addEventListener("click", () => {
    clockUse24h = !clockUse24h;
    els.clockFormatBtn.textContent = clockUse24h ? "24 hs" : "12 hs";
    try {
      localStorage.setItem(CLOCK_24H_KEY, String(clockUse24h));
    } catch {}
    tickClock();
  });

  els.clockFullscreenBtn.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast("Tu navegador no permitió activar pantalla completa.");
    }
  });

  // Botones principales + estado vacío
  document.getElementById("btn-add-custom").addEventListener("click", () => openCustomModal());
  document.getElementById("btn-hero-add").addEventListener("click", () => openCustomModal());
  document.getElementById("empty-add-custom").addEventListener("click", () => openCustomModal());

  document.getElementById("btn-manage-countries").addEventListener("click", () => {
    renderCountriesModal();
    openModal(els.modalCountries);
  });
  document.getElementById("empty-add-country").addEventListener("click", () => {
    renderCountriesModal();
    openModal(els.modalCountries);
  });
  document.getElementById("empty-load-ar").addEventListener("click", () => {
    if (!state.enabledCountries.includes("AR")) {
      state.enabledCountries.push("AR");
    }
    state.hiddenIds = [];
    pinnedEventId = null;
    saveState();
    refreshAll();
    showToast("🇦🇷 Calendario de Argentina cargado.");
  });

  // Crear calendario limpio
  document.getElementById("btn-start-scratch").addEventListener("click", () => {
    if (!cachedEvents.length && !state.enabledCountries.length) {
      showToast("Tu calendario ya está limpio.");
      return;
    }
    const ok = confirm(
      "¿Crear un calendario totalmente limpio?\n\nSe quitarán todos los países y fechas cargadas en este navegador para empezar desde cero. Si querés conservar tus fechas actuales, usá Exportar primero."
    );
    if (!ok) return;
    state.enabledCountries = [];
    state.customEvents = [];
    state.hiddenIds = [];
    pinnedEventId = null;
    saveState();
    refreshAll();
    showToast("Calendario limpio creado.");
  });

  // Quitar país desde chip
  els.activeCountriesBar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-country]");
    if (!btn) return;
    const code = btn.dataset.removeCountry;
    state.enabledCountries = state.enabledCountries.filter((c) => c !== code);
    pinnedEventId = null;
    saveState();
    refreshAll();
    showToast(`${COUNTRY_MAP[code]?.name || code} quitado.`);
  });

  // Modal países: toggle y restaurar ocultos
  els.countriesGrid.addEventListener("click", (e) => {
    const item = e.target.closest("[data-toggle-country]");
    if (!item) return;
    e.preventDefault();
    const code = item.dataset.toggleCountry;
    if (state.enabledCountries.includes(code)) {
      state.enabledCountries = state.enabledCountries.filter((c) => c !== code);
    } else {
      state.enabledCountries.push(code);
    }
    saveState();
    renderCountriesModal();
    refreshAll();
  });

  els.btnRestoreHidden.addEventListener("click", () => {
    state.hiddenIds = [];
    saveState();
    renderCountriesModal();
    refreshAll();
    showToast("Feriados ocultos restaurados.");
  });

  // Formulario fecha propia
  els.customForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = els.evTitle.value.trim();
    const date = els.evDate.value;
    const time = els.evTime.value || "00:00";
    if (!title || !parseCustomDate(date, time)) return;

    const existingId = els.evId.value;
    const record = {
      id: existingId || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 80),
      date,
      time,
      emoji: (els.evEmoji.value.trim() || "🎉").slice(0, 4),
      color: /^#[0-9a-fA-F]{6}$/.test(els.evColor.value) ? els.evColor.value : "#ff007f",
      note: els.evNote.value.trim().slice(0, 120),
      recurring: els.evRecurring.checked
    };

    if (existingId) {
      const idx = state.customEvents.findIndex((x) => x.id === existingId);
      if (idx >= 0) state.customEvents[idx] = record;
      showToast("Fecha actualizada.");
    } else {
      state.customEvents.push(record);
      pinnedEventId = record.id;
      showToast(`Fecha "${record.title}" agregada.`);
    }

    saveState();
    closeModal(els.modalCustom);
    refreshAll();
  });

  // Filtros de lista
  els.searchInput.addEventListener("input", renderList);
  els.filterSource.addEventListener("change", renderList);

  // Interacciones en lista de eventos
  els.viewList.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-id]");
    if (editBtn) {
      e.stopPropagation();
      openCustomModal(editBtn.dataset.editId);
      return;
    }
    const delBtn = e.target.closest("[data-del-id]");
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.dataset.delId;
      state.customEvents = state.customEvents.filter((x) => x.id !== id);
      if (pinnedEventId === id) pinnedEventId = null;
      saveState();
      refreshAll();
      showToast("Fecha eliminada.");
      return;
    }
    const hideBtn = e.target.closest("[data-hide-id]");
    if (hideBtn) {
      e.stopPropagation();
      const id = hideBtn.dataset.hideId;
      if (!state.hiddenIds.includes(id)) state.hiddenIds.push(id);
      if (pinnedEventId === id) pinnedEventId = null;
      saveState();
      refreshAll();
      showToast("Feriado ocultado. Podés restaurarlo desde 'Agregar país'.");
      return;
    }
    const card = e.target.closest("[data-select-id]");
    if (card) {
      pinnedEventId = card.dataset.selectId;
      tickCountdown();
      renderList();
      switchPage("countdown");
    }
  });

  els.viewList.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest("[data-select-id]");
    if (!card || e.target.closest("button")) return;
    e.preventDefault();
    pinnedEventId = card.dataset.selectId;
    tickCountdown();
    renderList();
    switchPage("countdown");
  });

  // Controles del calendario
  document.getElementById("cal-prev").addEventListener("click", () => {
    calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1);
    renderCalendar();
  });
  document.getElementById("cal-next").addEventListener("click", () => {
    calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1);
    renderCalendar();
  });
  document.getElementById("cal-today").addEventListener("click", () => {
    const now = new Date();
    calCursor = new Date(now.getFullYear(), now.getMonth(), 1);
    selectedCalDay = toInputDate(now);
    renderCalendar();
  });

  els.calGrid.addEventListener("click", (e) => {
    const cell = e.target.closest("[data-cal-day]");
    if (!cell) return;
    selectedCalDay = cell.dataset.calDay;
    renderCalendar();
  });

  els.calAddOnDay.addEventListener("click", () => {
    openCustomModal(null, selectedCalDay);
  });

  els.calDayDetailList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-focus-from-cal]");
    if (!btn) return;
    pinnedEventId = btn.dataset.focusFromCal;
    tickCountdown();
    switchPage("countdown");
  });

  // Cerrar modales
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = document.getElementById(btn.dataset.closeModal);
      if (m) closeModal(m);
    });
  });

  [els.modalCustom, els.modalCountries].forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal(backdrop);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.modalCustom.hidden) closeModal(els.modalCustom);
      if (!els.modalCountries.hidden) closeModal(els.modalCountries);
    }
  });
}

/* =========================================================
   ARRANQUE
   ========================================================= */

applyTheme(localStorage.getItem(THEME_KEY) || "light");
applyAccent(localStorage.getItem(ACCENT_KEY) || "pink");
els.clockFormatBtn.textContent = clockUse24h ? "24 hs" : "12 hs";
buildAnalogTicks();
applyClockMode(clockMode);
bindEvents();
switchPage("countdown");
refreshAll();
setInterval(() => {
  tickCountdown();
  if (currentPage === "clock") tickClock();
}, 1000);
