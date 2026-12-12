/* =========================================================
   PROJECTS — tarjetas de apps y herramientas
   ========================================================= */

import { projects } from "../config.js";
import { icons } from "./icons.js";
import { esc } from "./helpers.js";

export function renderProjects(root) {
  root.innerHTML = projects
    .map((project) => {
      const targetAttr = project.external ? ` target="_blank" rel="noopener noreferrer"` : "";
      const chip = project.chip || "ONLINE";
      return `
      <a class="app-card" href="${esc(project.href)}"${targetAttr}>
        <span class="app-card__icon" aria-hidden="true">${icons[project.icon] || ""}</span>
        <span class="app-card__body">
          <span class="app-card__top">
            <span class="app-card__name">${esc(project.name)}</span>
            <span class="app-card__chip">${esc(chip)}</span>
          </span>
          <span class="app-card__desc">${esc(project.desc)}</span>
        </span>
        <span class="app-card__arrow" aria-hidden="true">${icons.arrow}</span>
      </a>`;
    })
    .join("");
}
