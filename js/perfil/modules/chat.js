/* =========================================================
   CHAT — conecta el widget global (chat/widget.js) con el perfil
   ========================================================= */

const MAX_WAIT = 12000;

export function initChat(button, actions, notify) {
  let bar = null;
  let state = "loading"; // loading | ready | failed
  let observer = null;

  // Refleja en el botón si la ventana del chat está abierta
  const syncButton = () => {
    const win = document.getElementById("lc-window");
    if (!win) return;
    const open = !win.classList.contains("lc-hidden");
    button.classList.toggle("is-active", open);
    button.setAttribute("aria-expanded", open ? "true" : "false");
  };

  const watchWindow = () => {
    const win = document.getElementById("lc-window");
    if (!win) return;
    syncButton();
    if ("MutationObserver" in window) {
      new MutationObserver(syncButton).observe(win, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }
  };

  const uploadBtn = document.getElementById("upload-github-btn");

  // Botón de subir a GitHub: solo visible para la admin general (Luvia)
  const syncAdminUpload = (detail) => {
    if (!uploadBtn) return;
    const isAdmin = !!(detail && detail.isAdmin);
    uploadBtn.hidden = !isAdmin;
  };

  if (window.__luviaAuth) syncAdminUpload(window.__luviaAuth);
  window.addEventListener("luvia:auth", (e) => syncAdminUpload(e.detail));

  if (uploadBtn) {
    let uploading = false;
    uploadBtn.addEventListener("click", async () => {
      if (uploading) return;
      const now = new Date();
      const stamp = `${now.toLocaleDateString("es-AR")} ${now.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
      const commitMsg = `update: publicar cambios del sitio (${stamp})`;

      uploading = true;
      uploadBtn.classList.add("is-uploading");
      uploadBtn.disabled = true;
      notify("Subiendo cambios a GitHub…");

      try {
        const res = await fetch("/api/publish-github", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: commitMsg, scope: "full" })
        });
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("Solo disponible desde el servidor local (localhost:3333).");
        }
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || data.error || "Error al publicar en GitHub.");
        }
        notify(data.message || "¡Cambios publicados en GitHub!");
      } catch (err) {
        notify(err.message || "No se pudo subir a GitHub.");
      } finally {
        uploading = false;
        uploadBtn.classList.remove("is-uploading");
        uploadBtn.disabled = false;
      }
    });
  }

  const integrate = () => {
    if (bar) return true;

    bar = document.getElementById("lc-bar");
    if (!bar) return false;

    document.documentElement.classList.add("has-chat");

    // El nombre del usuario y los botones pasan a nuestra barra, antes del ícono de upload/chat
    const userArea = document.getElementById("lc-user-area");
    const anchor = (uploadBtn && actions.contains(uploadBtn)) ? uploadBtn : button;
    if (userArea && !actions.contains(userArea)) {
      actions.insertBefore(userArea, anchor);
    }

    watchWindow();
    state = "ready";
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    return true;
  };

  if (!integrate()) {
    // El widget espera a Firebase antes de inyectar su HTML: lo vigilamos
    if ("MutationObserver" in window) {
      observer = new MutationObserver(() => integrate());
      observer.observe(document.body, { childList: true, subtree: true });
    }

    window.setTimeout(() => {
      if (!integrate()) {
        state = "failed";
        if (observer) {
          observer.disconnect();
          observer = null;
        }
      }
    }, MAX_WAIT);
  }

  button.addEventListener("click", () => {
    if (!integrate()) {
      notify(
        state === "failed"
          ? "El chat no está disponible ahora"
          : "El chat todavía está cargando…"
      );
      return;
    }
    // El widget abre/cierra la ventana al recibir un clic en su barra
    bar.click();
  });
}
