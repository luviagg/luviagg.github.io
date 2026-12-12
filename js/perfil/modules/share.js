/* =========================================================
   SHARE — comparte el perfil (o copia el enlace)
   ========================================================= */

export function initShare(button, notify) {
  button.addEventListener("click", async () => {
    const data = {
      title: document.title,
      text: "Mirá el perfil de Luvia GG",
      url: window.location.href
    };

    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }

      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(window.location.href);
        notify("Enlace copiado ✓");
        return;
      }

      notify(window.location.href);
    } catch (error) {
      if (error && error.name === "AbortError") return; // el usuario canceló
      notify("No se pudo compartir");
    }
  });
}
