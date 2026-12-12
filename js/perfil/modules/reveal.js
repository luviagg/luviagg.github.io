/* =========================================================
   REVEAL — aparición suave de secciones al hacer scroll
   ========================================================= */

export function initReveal() {
  const elements = document.querySelectorAll(".reveal");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!("IntersectionObserver" in window) || reduced) {
    elements.forEach((element) => element.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "140px 0px 140px 0px", threshold: 0 }
  );

  elements.forEach((element) => observer.observe(element));
}
