/* =========================================================
   UI — avisos breves (toast)
   ========================================================= */

let hideTimer = null;

export function notify(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("is-visible");

  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
}
