/* =========================================================
   CAPABILITIES & CONTACT — especialidades y contacto directo
   ========================================================= */

import { capabilities, contactInfo } from "../portfolio.js";
import { esc } from "./helpers.js";

export function renderCapabilities(root) {
  if (!root) return;
  root.innerHTML = capabilities
    .map(
      (item) => `
      <article class="cap-card card">
        <span class="cap-card__index" aria-hidden="true">${esc(item.index)}</span>
        <h3 class="cap-card__title">${esc(item.title)}</h3>
        <p class="cap-card__desc">${esc(item.desc)}</p>
        <ul class="cap-card__tags">${item.tags
          .map((tag) => `<li>${esc(tag)}</li>`)
          .join("")}</ul>
      </article>`
    )
    .join("");
}

export function renderContact(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="contact-card card">
      <div>
        <span class="contact-card__eyebrow">${esc(contactInfo.eyebrow)}</span>
        <h2 class="contact-card__title" id="contacto-title">${esc(contactInfo.title)}</h2>
        <p class="contact-card__desc">${esc(contactInfo.desc)}</p>
        <div class="contact-card__actions">
          <a class="btn btn--primary" href="${esc(contactInfo.discordUrl)}" target="_blank" rel="noopener noreferrer">Escribir por Discord</a>
          <button type="button" class="btn btn--ghost" id="open-live-chat-btn">Chat en vivo</button>
          <a class="btn btn--ghost" href="${esc(contactInfo.instagramUrl)}" target="_blank" rel="noopener noreferrer">Instagram</a>
        </div>
      </div>
      <p class="contact-card__meta">
        <span>Canales oficiales</span>
        <span aria-hidden="true">·</span>
        <span>${esc(contactInfo.availability)}</span>
      </p>
    </div>`;

  const chatTrigger = root.querySelector("#open-live-chat-btn");
  if (chatTrigger) {
    chatTrigger.addEventListener("click", () => {
      const chatBtn = document.getElementById("chat-btn");
      if (chatBtn) chatBtn.click();
    });
  }
}
