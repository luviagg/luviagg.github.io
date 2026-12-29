/* =========================================================
   HERO — cabecera compacta y directa (sin relleno)
   ========================================================= */

import { profile } from "../config.js";
import { esc } from "./helpers.js";

export function renderHero(root) {
  if (!root) return;

  const ctas = (profile.ctas || [])
    .map((cta) => {
      const external = !cta.href.startsWith("#");
      const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `<a class="btn btn--${esc(cta.variant)}" href="${esc(cta.href)}"${attrs}>${esc(cta.label)}</a>`;
    })
    .join("");

  const fullName = `${profile.first} ${profile.last}`;
  const roleHtml = profile.role ? `<p class="hero__role">${esc(profile.role)}</p>` : "";

  root.innerHTML = `
    <section class="hero hero--compact card" aria-label="Perfil de ${esc(fullName)}">
      <div class="hero__grid">
        <div class="hero__avatar-wrap">
          <span class="hero__ring">
            <img class="hero__avatar" src="${esc(profile.avatar)}" alt="${esc(fullName)}"
                 width="96" height="96" fetchpriority="high" decoding="async">
          </span>
        </div>

        <div class="hero__copy">
          <h1 class="hero__name">${esc(profile.first)} <span class="grad">${esc(profile.last)}</span></h1>
          ${roleHtml}
        </div>

        <div class="hero__cta">${ctas}</div>
      </div>
    </section>`;
}
