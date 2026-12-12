/* =========================================================
   NAV — chips de sección con scroll-spy
   ========================================================= */

const SECTIONS = [
  { href: "#redes", label: "Redes" },
  { href: "#proyectos", label: "Proyectos" },
  { href: "#sobre", label: "Sobre mí" }
];

export function initNav() {
  const nav = document.getElementById("chipnav");
  if (!nav) return;

  nav.innerHTML = SECTIONS.map(
    (section) => `<a class="chipnav__chip" href="${section.href}">${section.label}</a>`
  ).join("");

  const chips = Array.from(nav.querySelectorAll(".chipnav__chip"));
  const targets = chips
    .map((chip) => document.querySelector(chip.getAttribute("href")))
    .filter(Boolean);

  const setActive = (chip) => {
    chips.forEach((item) => item.classList.toggle("is-active", item === chip));
    if (chip && nav.scrollWidth > nav.clientWidth) {
      chip.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }
  };

  if (!("IntersectionObserver" in window)) {
    setActive(chips[0]);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const chip = chips.find((item) => item.getAttribute("href") === `#${entry.target.id}`);
        if (chip) setActive(chip);
      });
    },
    { rootMargin: "-42% 0px -52% 0px", threshold: 0 }
  );

  targets.forEach((target) => observer.observe(target));
}
