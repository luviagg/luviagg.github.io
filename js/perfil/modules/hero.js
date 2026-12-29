/* =========================================================
   HERO — identidad del perfil (editorial bento en escritorio)
   ========================================================= */

import { profile } from "../config.js";
import { heroStats } from "../portfolio.js";
import { esc } from "./helpers.js";

export function renderHero(root) {
  const tags = profile.badges
    .map((badge) => `<li class="tag">${esc(badge)}</li>`)
    .join("");

  const ctas = profile.ctas
    .map((cta) => {
      const external = !cta.href.startsWith("#");
      const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `<a class="btn btn--${esc(cta.variant)}" href="${esc(cta.href)}"${attrs}>${esc(cta.label)}</a>`;
    })
    .join("");

  const stats = heroStats
    .map(
      (stat) => `
      <div class="hero-stat">
        <span class="hero-stat__value">${esc(stat.value)}</span>
        <span class="hero-stat__label">${esc(stat.label)}</span>
      </div>`
    )
    .join("");

  const fullName = `${profile.first} ${profile.last}`;

  root.innerHTML = `
    <section class="hero card" aria-label="Perfil de ${esc(fullName)}">
      <div class="hero__grid">
        <div class="hero__copy">
          <span class="status">
            <span class="status__dot" aria-hidden="true"></span>${esc(profile.status)}
          </span>
          <h1 class="hero__name">${esc(profile.first)} <span class="grad">${esc(profile.last)}</span></h1>
          <p class="hero__role">${esc(profile.role)}</p>
          <p class="hero__bio">${esc(profile.bio)}</p>
          <ul class="tags" aria-label="Especialidades">${tags}</ul>
          <div class="hero__cta">${ctas}</div>
        </div>

        <aside class="hero__aside" aria-label="Resumen rápido">
          <div class="hero__avatar-wrap">
            <span class="hero__ring">
              <img class="hero__avatar" src="${esc(profile.avatar)}" alt="${esc(fullName)}"
                   width="136" height="136" fetchpriority="high" decoding="async">
            </span>
          </div>
          <div class="hero-stats">${stats}</div>
        </aside>
      </div>
    </section>`;
}
