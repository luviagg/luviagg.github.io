/* =========================================================
   ABOUT — texto y datos rápidos
   ========================================================= */

import { profile } from "../config.js";
import { esc } from "./helpers.js";

export function renderAbout(textRoot, factsRoot) {
  textRoot.textContent = profile.about;

  factsRoot.innerHTML = profile.facts
    .map(
      (fact) => `
      <li class="fact">
        <span class="fact__label">${esc(fact.label)}</span>
        <span class="fact__value">${esc(fact.value)}</span>
      </li>`
    )
    .join("");
}
