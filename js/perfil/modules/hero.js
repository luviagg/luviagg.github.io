/* =========================================================
   HERO — identidad del perfil
   ========================================================= */

import { profile } from "../config.js";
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

  const fullName = `${profile.first} ${profile.last}`;

  root.innerHTML = `
    <section class="hero card" aria-label="Perfil de ${esc(fullName)}">
      <div class="hero__avatar-wrap">
        <span class="hero__ring">
          <img class="hero__avatar" src="${esc(profile.avatar)}" alt="${esc(fullName)}"
               width="118" height="118" fetchpriority="high" decoding="async">
        </span>
        <span class="status">
          <span class="status__dot" aria-hidden="true"></span>${esc(profile.status)}
        </span>
      </div>

      <h1 class="hero__name">${esc(profile.first)} <span class="grad">${esc(profile.last)}</span></h1>
      <p class="hero__role">${esc(profile.role)}</p>
      <p class="hero__bio">${esc(profile.bio)}</p>

      <ul class="tags">${tags}</ul>
      <div class="hero__cta">${ctas}</div>
    </section>`;
}
