/* =========================================================
   MAIN — punto de entrada: monta los módulos del perfil
   ========================================================= */

import { profile, socials, projects } from "./config.js";
import { esc } from "./modules/helpers.js";
import { renderHero } from "./modules/hero.js";
import { renderLinks } from "./modules/links.js";
import { renderProjects } from "./modules/projects.js";
import { renderAbout } from "./modules/about.js";
import { initTheme } from "./modules/theme.js";
import { initShare } from "./modules/share.js";
import { initNav } from "./modules/nav.js";
import { initReveal } from "./modules/reveal.js";
import { initChat } from "./modules/chat.js";
import { notify } from "./modules/ui.js";

const $ = (selector) => document.querySelector(selector);

function boot() {
  const brand = $(".brand");
  if (brand) {
    brand.innerHTML =
      '<span class="brand__dot" aria-hidden="true"></span>' +
      `<span>${esc(profile.first)}<span class="brand__accent">${esc(profile.last)}</span></span>`;
  }

  renderHero($("#hero-mount"));
  renderLinks($("#links-mount"));
  renderProjects($("#apps-mount"));
  renderAbout($("#about-text"), $("#facts-mount"));

  $("#links-count").textContent = String(socials.length).padStart(2, "0");
  $("#apps-count").textContent = String(projects.length).padStart(2, "0");
  $("#foot-line").textContent =
    `LuvIA 2 · © ${new Date().getFullYear()} ${profile.first} ${profile.last}`;

  initTheme($("#accent-btn"), notify);
  initShare($("#share-btn"), notify);
  initChat($("#chat-btn"), $(".appbar__actions"), notify);
  initNav();
  initReveal();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
