/* =========================================================
   NAV — chips móviles + navegación escritorio con scroll-spy
   ========================================================= */

const SECTIONS = [
  { href: "#proyectos", label: "Proyectos" },
  { href: "#servicios", label: "Especialidades" },
  { href: "#redes", label: "Redes" },
  { href: "#sobre", label: "Sobre mí" },
  { href: "#contacto", label: "Contacto" }
];

export function initNav() {
  const chipNav = document.getElementById("chipnav");
  const desktopNav = document.getElementById("desktop-nav");

  if (chipNav) {
    chipNav.innerHTML = SECTIONS.map(
      (section) => `<a class="chipnav__chip" href="${section.href}">${section.label}</a>`
    ).join("");
  }

  if (desktopNav) {
    desktopNav.innerHTML = SECTIONS.map(
      (section) => `<a class="topbar-nav__link" href="${section.href}">${section.label}</a>`
    ).join("");
  }

  const allLinks = Array.from(
    document.querySelectorAll(".chipnav__chip, .topbar-nav__link")
  );
  const targets = SECTIONS.map((section) => document.querySelector(section.href)).filter(Boolean);

  const setActiveHref = (href) => {
    allLinks.forEach((item) => {
      const active = item.getAttribute("href") === href;
      item.classList.toggle("is-active", active);
      if (active) {
        item.setAttribute("aria-current", "true");
      } else {
        item.removeAttribute("aria-current");
      }
    });

    if (chipNav && chipNav.scrollWidth > chipNav.clientWidth) {
      const activeChip = chipNav.querySelector(`.chipnav__chip[href="${href}"]`);
      if (activeChip) {
        activeChip.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      }
    }
  };

  if (!targets.length) return;
  if (!("IntersectionObserver" in window)) {
    setActiveHref(`#${targets[0].id}`);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        setActiveHref(`#${entry.target.id}`);
      });
    },
    { rootMargin: "-38% 0px -54% 0px", threshold: 0 }
  );

  targets.forEach((target) => observer.observe(target));
}
