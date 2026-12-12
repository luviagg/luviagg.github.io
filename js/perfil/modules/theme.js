/* =========================================================
   THEME — cambia el acento y lo recuerda
   ========================================================= */

import { accents } from "../config.js";

const STORAGE_KEY = "luvia2:accent";

export function initTheme(button, notify) {
  const meta = document.querySelector('meta[name="theme-color"]');
  let index = Math.max(
    0,
    accents.findIndex((accent) => accent.id === document.documentElement.dataset.accent)
  );

  const apply = (next) => {
    index = next;
    const accent = accents[index];
    document.documentElement.dataset.accent = accent.id;
    if (meta) meta.setAttribute("content", accent.bg);
    try {
      localStorage.setItem(STORAGE_KEY, accent.id);
    } catch (error) {
      /* modo privado: se ignora */
    }
  };

  button.addEventListener("click", () => {
    const next = (index + 1) % accents.length;
    apply(next);
    notify(`Acento: ${accents[next].label}`);
  });
}
