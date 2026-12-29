/* =========================================================
   PROJECTS — catálogo filtrable de apps y herramientas
   ========================================================= */

import { projects } from "../config.js";
import { projectMeta } from "../portfolio.js";
import { icons } from "./icons.js";
import { esc } from "./helpers.js";

function isLocalHost() {
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "";
}

function isLocalHref(href) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(href || ""));
}

export function getVisibleProjects() {
  const local = isLocalHost();
  return projects
    .map((project) => {
      const meta = projectMeta[project.href] || {};
      const localOnly = Boolean(meta.localOnly || project.chip === "LOCAL" || isLocalHref(project.href));
      return {
        ...project,
        category: meta.category || "Web",
        badge: project.chip || meta.badge || "ONLINE",
        featured: Boolean(meta.featured),
        stack: Array.isArray(meta.stack) ? meta.stack : [],
        cta: meta.cta || "Abrir app",
        localOnly
      };
    })
    .filter((project) => local || !project.localOnly);
}

function renderCard(project) {
  const external = Boolean(project.external || /^https?:\/\//i.test(project.href));
  const targetAttr = external ? ' target="_blank" rel="noopener noreferrer"' : "";
  const featuredClass = project.featured ? " app-card--featured" : "";
  const stackHtml = project.stack.length
    ? `<ul class="app-card__stack" aria-label="Tecnologías">${project.stack
        .map((item) => `<li>${esc(item)}</li>`)
        .join("")}</ul>`
    : "";

  return `
    <a class="app-card${featuredClass}" href="${esc(project.href)}"${targetAttr} data-category="${esc(project.category)}">
      <div class="app-card__header">
        <span class="app-card__icon" aria-hidden="true">${icons[project.icon] || ""}</span>
        <span class="app-card__badges">
          <span class="app-card__cat">${esc(project.category)}</span>
          <span class="app-card__chip">${esc(project.badge)}</span>
        </span>
      </div>
      <div class="app-card__body">
        <h3 class="app-card__name">${esc(project.name)}</h3>
        <p class="app-card__desc">${esc(project.desc)}</p>
        ${stackHtml}
      </div>
      <div class="app-card__foot">
        <span class="app-card__cta">${esc(project.cta)}</span>
        <span class="app-card__arrow" aria-hidden="true">${icons.arrow}</span>
      </div>
    </a>`;
}

export function renderProjects(root, filtersRoot) {
  const items = getVisibleProjects();
  const categories = ["Todos", ...new Set(items.map((item) => item.category))];
  let activeCategory = "Todos";

  const draw = () => {
    const filtered =
      activeCategory === "Todos"
        ? items
        : items.filter((item) => item.category === activeCategory);
    root.innerHTML = filtered.map(renderCard).join("");
  };

  if (filtersRoot && categories.length > 2) {
    filtersRoot.innerHTML = categories
      .map(
        (cat) =>
          `<button type="button" class="filter-pill${cat === activeCategory ? " is-active" : ""}" data-filter="${esc(cat)}" aria-pressed="${cat === activeCategory}">${esc(cat)}</button>`
      )
      .join("");

    filtersRoot.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-filter]");
      if (!btn) return;
      const next = btn.dataset.filter;
      if (!next || next === activeCategory) return;
      activeCategory = next;

      filtersRoot.querySelectorAll("[data-filter]").forEach((el) => {
        const isCurrent = el.dataset.filter === activeCategory;
        el.classList.toggle("is-active", isCurrent);
        el.setAttribute("aria-pressed", String(isCurrent));
      });

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduceMotion && typeof document.startViewTransition === "function") {
        document.startViewTransition(draw);
      } else {
        draw();
      }
    });
  } else if (filtersRoot) {
    filtersRoot.hidden = true;
  }

  draw();
  return items.length;
}
