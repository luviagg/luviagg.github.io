/* =========================================================
   LINKS — tarjetas de redes sociales
   ========================================================= */

import { socials } from "../config.js";
import { icons } from "./icons.js";
import { esc } from "./helpers.js";

export function renderLinks(root) {
  root.innerHTML = socials
    .map(
      (social) => `
      <a class="link-card" href="${esc(social.url)}" target="_blank" rel="noopener noreferrer"
         style="--brand:${esc(social.color)};--brand-rgb:${esc(social.rgb)}">
        <span class="link-card__icon" aria-hidden="true">${icons[social.icon] || ""}</span>
        <span class="link-card__text">
          <span class="link-card__title">${esc(social.name)}</span>
          <span class="link-card__handle">${esc(social.handle)}</span>
        </span>
        <span class="link-card__arrow" aria-hidden="true">${icons.arrow}</span>
      </a>`
    )
    .join("");
}
