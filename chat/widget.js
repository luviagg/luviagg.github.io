(function () {
  'use strict';

  /* ============================================================
     LUVIA CHAT WIDGET v5 — Acceso obligatorio con Google + Chat Global + DMs
     Firebase Auth (Google) + Firestore
     ============================================================ */

  const FIREBASE_VERSION = '10.7.1';

  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyAGgHHnbWP-bUE8hy318FXfrtEyT2310ZM",
    authDomain: "chat-30dcb.firebaseapp.com",
    projectId: "chat-30dcb",
    storageBucket: "chat-30dcb.firebasestorage.app",
    messagingSenderId: "103850900362",
    appId: "1:103850900362:web:54c2a80e8ad99893b6e673"
  };

  const ADMIN_EMAILS = ['myluvia.gg@gmail.com'];
  const SEND_COOLDOWN_MS = 1200;

  // Base path del widget para cargar widget.css
  const WIDGET_BASE = (function () {
    const scripts = document.querySelectorAll('script[src]');
    for (const s of scripts) {
      if (s.src && s.src.includes('widget.js')) {
        return s.src.replace('widget.js', '');
      }
    }
    return './chat/';
  })();

  // ── Estado global ───────────────────────────────────────────
  let db, auth;
  let currentUser     = null;
  let myProfile       = null;
  let blockedUids     = new Set();

  let messagesUnsub   = null;
  let usersUnsub      = null;
  let directoryUnsub  = null;
  let dmThreadsUnsub  = null;
  let dmMsgsUnsub     = null;
  let myProfileUnsub  = null;
  let presenceTimer   = null;

  let windowOpen      = false;
  let activeTab       = 'global'; // 'global' | 'dms' | 'users' | 'dm-chat'
  let activeDmTarget  = null;     // { uid, displayName, photoURL }
  let activeDmThread  = null;     // threadId string

  let cachedMessages  = [];
  let onlineUsersMap  = new Map(); // uid -> user data
  let directoryUsers  = [];        // all registered users
  let dmThreads       = [];        // sorted threads
  let dmThreadsMap    = new Map(); // threadId -> thread data
  let cachedDmMsgs    = [];

  let globalUnread    = 0;
  let dmUnreadTotal   = 0;
  let blinkTimer      = null;
  let isSending       = false;
  let lastSendAt      = 0;
  let hintTimer       = null;
  let typingStopTimer = null;
  let typingSweepTimer = null;
  let lastTypingWrite = 0;
  let currentTypingIn = null;
  const originalTitle = document.title;

  // ── Fallback avatar SVG ─────────────────────────────────────
  const FALLBACK_AVG = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%23161b22'/%3E%3Ccircle cx='20' cy='16' r='8' fill='%2300e5ff'/%3E%3Cellipse cx='20' cy='38' rx='14' ry='10' fill='%2300e5ff'/%3E%3C/svg%3E`;

  /* ── Loaders ────────────────────────────────────────────────── */
  function loadCSS() {
    if (document.getElementById('lc-styles')) return;
    const l = document.createElement('link');
    l.id   = 'lc-styles';
    l.rel  = 'stylesheet';
    l.href = WIDGET_BASE + 'widget.css';
    document.head.appendChild(l);
  }

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  async function loadFirebase() {
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
    await loadScript(base + 'firebase-app-compat.js');
    await Promise.all([
      loadScript(base + 'firebase-auth-compat.js'),
      loadScript(base + 'firebase-firestore-compat.js')
    ]);
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    db   = firebase.firestore();
    auth = firebase.auth();
  }

  /* ── HTML ───────────────────────────────────────────────────── */
  function injectHTML() {
    if (document.getElementById('lc-root')) return;
    const root = document.createElement('div');
    root.id = 'lc-root';
    root.innerHTML = `
      <!-- Barra superior (visible en portada clásica; oculta en portada nueva) -->
      <div id="lc-bar">
        <div id="lc-bar-left">
          <div class="lc-bar-brand">
            <span class="lc-pulse-dot"></span>
            <span>LUVIA CHAT</span>
          </div>
        </div>
        <div id="lc-bar-right">
          <div id="lc-user-area"></div>
        </div>
      </div>

      <!-- Ventana flotante de Chat -->
      <div id="lc-window" class="lc-hidden" role="dialog" aria-label="Luvia Chat">
        <!-- Header -->
        <div id="lc-win-header">
          <div id="lc-win-title">
            <span class="lc-neon-dot"></span>
            <span class="lc-title-pink">Luvia</span> <span class="lc-title-blue">Chat</span>
          </div>
          <div id="lc-win-actions">
            <button id="lc-btn-min" type="button" title="Minimizar" aria-label="Minimizar chat">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="13" height="13"><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>
            <button id="lc-btn-close" class="lc-btn-close-x" type="button" title="Cerrar" aria-label="Cerrar chat">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>

        <!-- Pantalla de Login obligatorio con Google (visible si NO está logueado) -->
        <div id="lc-auth-gate">
          <div class="lc-auth-head">
            <div class="lc-auth-icon">🔒</div>
            <h3>Acceso a la comunidad</h3>
            <p>Iniciá sesión con tu cuenta de Google para entrar al chat global y enviar mensajes privados.</p>
          </div>

          <ul class="lc-auth-perks">
            <li><span>💬</span> Chat global en tiempo real</li>
            <li><span>✉️</span> Mensajes privados 1 a 1</li>
            <li><span>⚡</span> Personalizá tu nick cuando quieras</li>
          </ul>

          <p id="lc-auth-error" class="lc-auth-msg lc-auth-error lc-hidden" role="alert"></p>

          <button id="lc-btn-login" type="button">
            <svg viewBox="0 0 24 24" width="16" height="16" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
            Iniciar sesión con Google
          </button>
        </div>

        <!-- Barra de pestañas (visible cuando está logueado) -->
        <div id="lc-win-tabs" class="lc-hidden" role="tablist">
          <button type="button" class="lc-tab active" data-tab="global" role="tab" aria-selected="true">
            <span>Global</span>
            <span id="lc-tab-global-badge" class="lc-tab-badge lc-hidden">0</span>
          </button>
          <button type="button" class="lc-tab" data-tab="dms" role="tab" aria-selected="false">
            <span>Privados</span>
            <span id="lc-tab-dm-badge" class="lc-tab-badge lc-hidden">0</span>
          </button>
          <button type="button" class="lc-tab" data-tab="users" role="tab" aria-selected="false">
            <span>Usuarios</span>
            <span id="lc-tab-users-count" class="lc-tab-count">0</span>
          </button>
        </div>

        <!-- Sub-cabecera de chat privado activo -->
        <div id="lc-dm-header" class="lc-hidden">
          <button id="lc-dm-back" type="button" title="Volver a privados" aria-label="Volver">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <div class="lc-dm-peer">
            <div class="lc-user-av-wrap">
              <img id="lc-dm-peer-av" src="${FALLBACK_AVG}" alt="">
              <span id="lc-dm-peer-dot" class="lc-online-dot lc-hidden"></span>
            </div>
            <div class="lc-dm-peer-meta">
              <div id="lc-dm-peer-name" class="lc-dm-peer-name">Usuario</div>
              <div id="lc-dm-peer-status" class="lc-dm-peer-status">Desconectado</div>
            </div>
          </div>
          <button id="lc-dm-block-btn" type="button" class="lc-dm-block-btn" title="Bloquear usuario">
            Bloquear
          </button>
        </div>

        <!-- Cuerpo (visible cuando está logueado) -->
        <div id="lc-win-body" class="lc-hidden">
          <!-- Vista 1: Chat Global -->
          <div id="lc-view-global" class="lc-view">
            <div id="lc-msgs-area">
              <div id="lc-msgs-list"></div>
            </div>
          </div>

          <!-- Vista 2: Bandeja de Privados -->
          <div id="lc-view-dms" class="lc-view lc-hidden">
            <div id="lc-dm-inbox"></div>
          </div>

          <!-- Vista 3: Directorio de Usuarios -->
          <div id="lc-view-users" class="lc-view lc-hidden">
            <div class="lc-users-search-wrap">
              <input id="lc-user-search" type="search" placeholder="Buscar usuario por nick..." autocomplete="off">
            </div>
            <div id="lc-directory-list"></div>
          </div>

          <!-- Vista 4: Conversación Privada 1 a 1 -->
          <div id="lc-view-dm-chat" class="lc-view lc-hidden">
            <div id="lc-dm-blocked-banner" class="lc-blocked-banner lc-hidden">
              Bloqueaste a este usuario. Desbloquealo para volver a chatear.
            </div>
            <div id="lc-dm-msgs-area">
              <div id="lc-dm-msgs-list"></div>
            </div>
          </div>
        </div>

        <!-- Footer / Input (visible en Chat Global y DM activo) -->
        <div id="lc-win-footer" class="lc-hidden">
          <div id="lc-typing-bar" class="lc-typing-bar lc-hidden" aria-live="polite"></div>
          <div id="lc-input-hint" class="lc-input-hint lc-hidden"></div>
          <div id="lc-input-wrap">
            <button id="lc-btn-emoji" type="button" title="Emojis">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
            </button>
            <input id="lc-input" type="text" placeholder="Escribí un mensaje..." maxlength="400" autocomplete="off">
            <button id="lc-btn-send" type="button" title="Enviar mensaje" aria-label="Enviar mensaje">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </div>

          <!-- Selector de Emojis -->
          <div id="lc-emoji-picker" class="lc-hidden">
            <div id="lc-emoji-tabs">
              <button type="button" class="lc-emoji-tab active" data-cat="caras">😀</button>
              <button type="button" class="lc-emoji-tab" data-cat="gestos">👍</button>
              <button type="button" class="lc-emoji-tab" data-cat="corazones">❤️</button>
              <button type="button" class="lc-emoji-tab" data-cat="gaming">🎮</button>
              <button type="button" class="lc-emoji-tab" data-cat="fuego">🔥</button>
              <button type="button" class="lc-emoji-tab" data-cat="objetos">🎉</button>
            </div>
            <div id="lc-emoji-grid"></div>
          </div>
        </div>
      </div>

      <!-- Notificación flotante cuando alguien escribe y el chat está cerrado -->
      <button id="lc-typing-pill" type="button" class="lc-typing-pill lc-hidden" aria-live="polite"></button>

      <!-- Barra Lateral Derecha de Conectados -->
      <div id="lc-users-sidebar" class="lc-hidden">
        <div id="lc-sidebar-header">
          <div class="lc-sidebar-title">
            <span class="lc-pulse-dot"></span>
            <span>CONTACTOS EN LÍNEA (<span id="lc-sidebar-count">0</span>)</span>
          </div>
          <button id="lc-sidebar-close" type="button" title="Cerrar barra de contactos">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div class="lc-sidebar-global-chat-wrap">
          <button id="lc-bar-toggle" type="button" class="lc-sidebar-chat-btn" title="Abrir sala de Chat Global">
            <div class="lc-sidebar-chat-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
            </div>
            <div class="lc-sidebar-chat-info">
              <div class="lc-sidebar-chat-name">
                <span class="lc-title-pink">Chat</span> <span class="lc-title-blue">Global</span>
              </div>
              <div class="lc-sidebar-chat-sub">Sala comunitaria + Privados</div>
            </div>
            <div id="lc-badge-chat" class="lc-hidden">0</div>
          </button>
        </div>

        <div class="lc-sidebar-divider">
          <span>USUARIOS ACTIVOS (CLIC PARA PRIVADO)</span>
        </div>

        <div id="lc-users-list">
          <div class="lc-users-empty">Iniciá sesión para ver conectados</div>
        </div>
      </div>

      <!-- Modal de Configuración / Personalización de Nick -->
      <div id="lc-settings-modal" class="lc-hidden">
        <div class="lc-modal-backdrop"></div>
        <div class="lc-modal-card">
          <div class="lc-modal-header">
            <div class="lc-modal-title">
              <span class="lc-neon-dot"></span>
              <span class="lc-title-pink">Personalizar</span> <span class="lc-title-blue">Perfil</span>
            </div>
            <button id="lc-btn-close-settings" class="lc-btn-close-x" type="button" title="Cerrar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div class="lc-modal-body">
            <label for="lc-input-nick" class="lc-modal-label">Nombre visible en chat y privados:</label>
            <div class="lc-modal-input-wrap">
              <input id="lc-input-nick" type="text" maxlength="25" placeholder="Tu nuevo nick..." autocomplete="off">
              <span id="lc-nick-char-count">0/25</span>
            </div>
            <p id="lc-modal-error" class="lc-modal-error lc-hidden"></p>
            <p class="lc-modal-hint">Este nombre se muestra en el chat global, lista de conectados y mensajes privados.</p>
          </div>
          <div class="lc-modal-footer">
            <button id="lc-btn-logout-modal" type="button" class="lc-btn-danger">Cerrar sesión</button>
            <div class="lc-modal-footer-right">
              <button id="lc-btn-cancel-settings" type="button" class="lc-btn-secondary">Cancelar</button>
              <button id="lc-btn-save-settings" type="button" class="lc-btn-primary">
                <span class="lc-btn-text">Guardar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(root);
  }

  /* ── Helpers ────────────────────────────────────────────────── */
  function esc(t) {
    return String(t || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function tsToMs(ts) {
    if (!ts) return 0;
    if (ts.toDate) return ts.toDate().getTime();
    if (ts.seconds) return ts.seconds * 1000;
    return new Date(ts).getTime() || 0;
  }

  function fmtTime(ts) {
    if (!ts) return 'ahora';
    const d    = ts.toDate ? ts.toDate() : new Date(ts);
    const now  = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 5)     return 'ahora';
    if (diff < 60)    return diff + 's';
    if (diff < 3600)  return Math.floor(diff / 60) + 'm';
    if (diff < 86400) return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
  }

  function photo(url) { return url || FALLBACK_AVG; }

  function getThreadId(uidA, uidB) {
    return [uidA, uidB].sort().join('_');
  }

  function isUserOnline(uid) {
    return onlineUsersMap.has(uid);
  }

  function isNearBottom(areaId) {
    const a = document.getElementById(areaId);
    if (!a) return true;
    return a.scrollHeight - a.scrollTop - a.clientHeight < 140;
  }

  function scrollToBottom(areaId) {
    const a = document.getElementById(areaId);
    if (a) setTimeout(() => { a.scrollTop = a.scrollHeight; }, 40);
  }

  function showInputHint(msg) {
    const el = document.getElementById('lc-input-hint');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('lc-hidden');
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(() => el.classList.add('lc-hidden'), 2600);
  }

  function friendlyAuthError(err) {
    const code = (err && err.code) || '';
    switch (code) {
      case 'auth/popup-blocked':          return 'Tu navegador bloqueó la ventana de Google. Permití popups y probá de nuevo.';
      case 'auth/user-disabled':          return 'Esta cuenta fue deshabilitada.';
      case 'auth/too-many-requests':      return 'Demasiados intentos. Esperá un momento y probá de nuevo.';
      case 'auth/network-request-failed': return 'Sin conexión. Revisá tu internet.';
      default:                            return (err && err.message) || 'Error al iniciar sesión con Google.';
    }
  }

  /* ── Badges & Notificaciones ───────────────────────────────── */
  function updateAllBadges() {
    const total = globalUnread + dmUnreadTotal;

    const badge     = document.getElementById('lc-badge');
    const badgeChat = document.getElementById('lc-badge-chat');
    const tabGlobal = document.getElementById('lc-tab-global-badge');
    const tabDm     = document.getElementById('lc-tab-dm-badge');

    [badge, badgeChat].forEach(el => {
      if (!el) return;
      if (total > 0) {
        el.textContent = total > 99 ? '99+' : String(total);
        el.classList.remove('lc-hidden');
      } else {
        el.textContent = '0';
        el.classList.add('lc-hidden');
      }
    });

    if (tabGlobal) {
      if (globalUnread > 0) {
        tabGlobal.textContent = globalUnread > 99 ? '99+' : String(globalUnread);
        tabGlobal.classList.remove('lc-hidden');
      } else {
        tabGlobal.classList.add('lc-hidden');
      }
    }

    if (tabDm) {
      if (dmUnreadTotal > 0) {
        tabDm.textContent = dmUnreadTotal > 99 ? '99+' : String(dmUnreadTotal);
        tabDm.classList.remove('lc-hidden');
      } else {
        tabDm.classList.add('lc-hidden');
      }
    }

    // Badge en el botón de chat de la portada nueva (si existe)
    const profileChatBtn = document.getElementById('chat-btn');
    if (profileChatBtn) {
      let dot = profileChatBtn.querySelector('.lc-profile-badge');
      if (total > 0) {
        if (!dot) {
          dot = document.createElement('span');
          dot.className = 'lc-profile-badge';
          profileChatBtn.appendChild(dot);
        }
        dot.textContent = total > 99 ? '99+' : String(total);
      } else if (dot) {
        dot.remove();
      }
    }

    if (total > 0 && !windowOpen) startBlink(total);
    else if (total === 0) stopBlink();
  }

  function startBlink(count) {
    if (blinkTimer) return;
    let t = true;
    blinkTimer = setInterval(() => {
      const total = globalUnread + dmUnreadTotal;
      if (total <= 0) { stopBlink(); return; }
      document.title = t ? `(${total}) 💬 Nuevo mensaje` : originalTitle;
      t = !t;
    }, 900);
  }

  function stopBlink() {
    if (blinkTimer) { clearInterval(blinkTimer); blinkTimer = null; }
    document.title = originalTitle;
  }

  /* ── Navegación de vistas dentro de la ventana ─────────────── */
  function setView(view) {
    activeTab = view;

    const views = {
      global:    document.getElementById('lc-view-global'),
      dms:       document.getElementById('lc-view-dms'),
      users:     document.getElementById('lc-view-users'),
      'dm-chat': document.getElementById('lc-view-dm-chat')
    };

    Object.entries(views).forEach(([k, el]) => {
      if (!el) return;
      el.classList.toggle('lc-hidden', k !== view);
    });

    const tabsBar  = document.getElementById('lc-win-tabs');
    const dmHeader = document.getElementById('lc-dm-header');
    const footer   = document.getElementById('lc-win-footer');
    const input    = document.getElementById('lc-input');

    if (view === 'dm-chat') {
      tabsBar?.classList.add('lc-hidden');
      dmHeader?.classList.remove('lc-hidden');
    } else {
      tabsBar?.classList.remove('lc-hidden');
      dmHeader?.classList.add('lc-hidden');
      stopDmMessages();
      activeDmTarget = null;
      activeDmThread = null;
    }

    clearMyTyping();
    renderTypingIndicators();

    document.querySelectorAll('#lc-win-tabs .lc-tab').forEach(btn => {
      const isAct = btn.dataset.tab === view;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });

    const showFooter = (view === 'global' || view === 'dm-chat') && !!currentUser;
    footer?.classList.toggle('lc-hidden', !showFooter);
    document.getElementById('lc-emoji-picker')?.classList.add('lc-hidden');

    if (view === 'global') {
      globalUnread = 0;
      updateAllBadges();
      if (input) input.placeholder = 'Escribí en el chat global...';
      renderMessages(cachedMessages);
      scrollToBottom('lc-msgs-area');
    } else if (view === 'dms') {
      renderDmInbox();
    } else if (view === 'users') {
      renderDirectory();
    } else if (view === 'dm-chat' && activeDmTarget) {
      if (input) input.placeholder = `Mensaje privado para ${activeDmTarget.displayName || 'Usuario'}...`;
      updateDmHeaderUI();
      scrollToBottom('lc-dm-msgs-area');
    }
  }

  /* ── Construir elemento de mensaje ─────────────────────────── */
  function buildMsg(data, allowDmClick) {
    const myUid    = currentUser ? currentUser.uid : null;
    const isSystem = !!data.isSystem;
    const isMine   = !isSystem && myUid && data.uid === myUid;
    const name     = esc(data.displayName || 'Usuario');
    const txt      = esc(data.text || '');
    const ts       = fmtTime(data.timestamp);
    const img      = photo(data.photoURL);

    const div = document.createElement('div');
    if (isSystem) {
      div.className = 'lc-msg lc-system';
      div.innerHTML = `<div class="lc-system-pill">${name}: ${txt}</div>`;
      return div;
    }

    div.className = 'lc-msg ' + (isMine ? 'lc-mine' : 'lc-other');

    if (isMine) {
      div.innerHTML = `
        <div class="lc-bubble-wrap">
          <span class="lc-sender lc-sender-mine">${name}</span>
          <div class="lc-bubble">${txt}</div>
          <span class="lc-ts">${ts}</span>
        </div>`;
    } else {
      const clickableAttr = (allowDmClick && data.uid)
        ? `data-dm-uid="${esc(data.uid)}" data-dm-name="${name}" data-dm-photo="${esc(data.photoURL || '')}" title="Enviar mensaje privado a ${name}"`
        : '';
      const clickClass = (allowDmClick && data.uid) ? ' lc-clickable-user' : '';
      div.innerHTML = `
        <img class="lc-avatar-sm${clickClass}" ${clickableAttr} src="${img}" alt="" onerror="this.src='${FALLBACK_AVG}'">
        <div class="lc-bubble-wrap">
          <span class="lc-sender${clickClass}" ${clickableAttr}>${name}</span>
          <div class="lc-bubble">${txt}</div>
          <span class="lc-ts">${ts}</span>
        </div>`;
    }
    return div;
  }

  /* ── Renderizar mensajes globales ──────────────────────────── */
  function renderMessages(messages) {
    const list = document.getElementById('lc-msgs-list');
    if (!list) return;
    const wasLow = isNearBottom('lc-msgs-area');

    const visible = (messages || []).filter(m => !m.uid || !blockedUids.has(m.uid));

    list.innerHTML = '';
    if (visible.length === 0) {
      list.innerHTML = `<div class="lc-empty-chat">
        <div class="lc-welcome-icon">✨</div>
        <p>¡Sé el primero en escribir!</p>
      </div>`;
      return;
    }

    visible.forEach(msg => list.appendChild(buildMsg(msg, true)));
    if (wasLow) scrollToBottom('lc-msgs-area');
  }

  /* ── Renderizar mensajes de DM activo ──────────────────────── */
  function renderDmMessages(messages) {
    const list = document.getElementById('lc-dm-msgs-list');
    if (!list) return;
    const wasLow = isNearBottom('lc-dm-msgs-area');

    list.innerHTML = '';
    if (!messages || messages.length === 0) {
      const targetName = esc((activeDmTarget && activeDmTarget.displayName) || 'este usuario');
      list.innerHTML = `<div class="lc-empty-chat">
        <div class="lc-welcome-icon">💬</div>
        <p>Conversación privada con <strong>${targetName}</strong></p>
        <p class="lc-welcome-sub">Solo ustedes dos pueden ver estos mensajes.</p>
      </div>`;
      return;
    }

    messages.forEach(msg => list.appendChild(buildMsg(msg, false)));
    if (wasLow) scrollToBottom('lc-dm-msgs-area');
  }

  /* ── Renderizar bandeja de privados ────────────────────────── */
  function renderDmInbox() {
    const box = document.getElementById('lc-dm-inbox');
    if (!box || !currentUser) return;

    if (!dmThreads.length) {
      box.innerHTML = `<div class="lc-empty-chat">
        <div class="lc-welcome-icon">✉️</div>
        <p>Todavía no tenés mensajes privados.</p>
        <p class="lc-welcome-sub">Tocá cualquier usuario en la pestaña <strong>Usuarios</strong> o en el Chat Global para iniciar un privado.</p>
      </div>`;
      return;
    }

    box.innerHTML = '';
    dmThreads.forEach(t => {
      const otherUid = (t.participants || []).find(p => p !== currentUser.uid);
      if (!otherUid) return;

      const info       = (t.participantInfo && t.participantInfo[otherUid]) || {};
      const dirUser    = directoryUsers.find(u => u.uid === otherUid);
      const onlineUser = onlineUsersMap.get(otherUid);
      const name       = (onlineUser && onlineUser.displayName) || (dirUser && dirUser.displayName) || info.displayName || 'Usuario';
      const av         = (onlineUser && onlineUser.photoURL)    || (dirUser && dirUser.photoURL)    || info.photoURL    || '';
      const online     = isUserOnline(otherUid);
      const unread     = (t.unreadBy && Number(t.unreadBy[currentUser.uid])) || 0;
      const isBlocked  = blockedUids.has(otherUid);
      const prefix     = t.lastSenderUid === currentUser.uid ? 'Vos: ' : '';
      const preview    = isBlocked ? 'Usuario bloqueado' : (t.lastMessage ? prefix + t.lastMessage : 'Sin mensajes');

      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'lc-dm-item' + (unread > 0 ? ' is-unread' : '');
      row.innerHTML = `
        <div class="lc-user-av-wrap">
          <img src="${photo(av)}" alt="" onerror="this.src='${FALLBACK_AVG}'">
          ${online ? '<span class="lc-online-dot"></span>' : ''}
        </div>
        <div class="lc-dm-item-info">
          <div class="lc-dm-item-top">
            <span class="lc-dm-item-name">${esc(name)}</span>
            <span class="lc-dm-item-time">${fmtTime(t.lastAt)}</span>
          </div>
          <div class="lc-dm-item-bottom">
            <span class="lc-dm-item-preview">${esc(preview)}</span>
            ${unread > 0 ? `<span class="lc-dm-unread-pill">${unread > 99 ? '99+' : unread}</span>` : ''}
          </div>
        </div>
      `;
      row.addEventListener('click', () => {
        openDmWith({ uid: otherUid, displayName: name, photoURL: av });
      });
      box.appendChild(row);
    });
  }

  /* ── Renderizar directorio de usuarios ─────────────────────── */
  function renderDirectory() {
    const list = document.getElementById('lc-directory-list');
    if (!list || !currentUser) return;

    const query = (document.getElementById('lc-user-search')?.value || '').trim().toLowerCase();

    // Unificar usuarios de `users` + `online-users` por si alguno aún no creó doc en `users`
    const merged = new Map();
    directoryUsers.forEach(u => {
      if (u.uid && u.uid !== currentUser.uid) merged.set(u.uid, u);
    });
    onlineUsersMap.forEach((u, uid) => {
      if (uid !== currentUser.uid) {
        merged.set(uid, Object.assign({}, merged.get(uid) || {}, u));
      }
    });

    let items = Array.from(merged.values());
    if (query) {
      items = items.filter(u => (u.displayName || '').toLowerCase().includes(query));
    }

    // Ordenar: online primero, luego alfabético
    items.sort((a, b) => {
      const ao = isUserOnline(a.uid) ? 1 : 0;
      const bo = isUserOnline(b.uid) ? 1 : 0;
      if (ao !== bo) return bo - ao;
      return (a.displayName || '').localeCompare(b.displayName || '', 'es');
    });

    if (!items.length) {
      list.innerHTML = `<div class="lc-users-empty">${query ? 'No se encontraron usuarios.' : 'Todavía no hay otros usuarios registrados.'}</div>`;
      return;
    }

    list.innerHTML = '';
    items.forEach(u => {
      const online = isUserOnline(u.uid);
      const blocked = blockedUids.has(u.uid);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'lc-dir-item';
      row.innerHTML = `
        <div class="lc-user-av-wrap">
          <img src="${photo(u.photoURL)}" alt="" onerror="this.src='${FALLBACK_AVG}'">
          ${online ? '<span class="lc-online-dot"></span>' : ''}
        </div>
        <div class="lc-dir-meta">
          <span class="lc-dir-name">${esc(u.displayName || 'Usuario')}</span>
          <span class="lc-dir-state ${online ? 'is-online' : ''}">${blocked ? 'Bloqueado' : (online ? 'En línea' : 'Desconectado')}</span>
        </div>
        <span class="lc-dir-cta">Privado</span>
      `;
      row.addEventListener('click', () => {
        openDmWith({ uid: u.uid, displayName: u.displayName || 'Usuario', photoURL: u.photoURL || '' });
      });
      list.appendChild(row);
    });
  }

  /* ── Abrir conversación privada con un usuario ─────────────── */
  function openDmWith(target) {
    if (!currentUser || !target || !target.uid) return;
    if (target.uid === currentUser.uid) return;

    if (!windowOpen) openWindow();

    activeDmTarget = {
      uid:         target.uid,
      displayName: target.displayName || 'Usuario',
      photoURL:    target.photoURL || ''
    };
    activeDmThread = getThreadId(currentUser.uid, target.uid);

    setView('dm-chat');
    updateDmHeaderUI();

    // Si el hilo ya existe en Firestore, suscribir a sus mensajes y marcar leído
    if (dmThreadsMap.has(activeDmThread)) {
      startDmMessages(activeDmThread);
      markThreadRead(activeDmThread);
    } else {
      cachedDmMsgs = [];
      renderDmMessages([]);
    }

    setTimeout(() => document.getElementById('lc-input')?.focus(), 80);
  }

  function updateDmHeaderUI() {
    if (!activeDmTarget) return;
    const online  = isUserOnline(activeDmTarget.uid);
    const blocked = blockedUids.has(activeDmTarget.uid);

    const avEl     = document.getElementById('lc-dm-peer-av');
    const dotEl    = document.getElementById('lc-dm-peer-dot');
    const nameEl   = document.getElementById('lc-dm-peer-name');
    const statEl   = document.getElementById('lc-dm-peer-status');
    const blkBtn   = document.getElementById('lc-dm-block-btn');
    const blkBan   = document.getElementById('lc-dm-blocked-banner');
    const input    = document.getElementById('lc-input');
    const sendBtn  = document.getElementById('lc-btn-send');

    if (avEl)   avEl.src = photo(activeDmTarget.photoURL);
    if (dotEl)  dotEl.classList.toggle('lc-hidden', !online);
    if (nameEl) nameEl.textContent = activeDmTarget.displayName || 'Usuario';
    if (statEl) {
      statEl.textContent = online ? 'En línea' : 'Desconectado';
      statEl.classList.toggle('is-online', online);
    }
    if (blkBtn) {
      blkBtn.textContent = blocked ? 'Desbloquear' : 'Bloquear';
      blkBtn.classList.toggle('is-blocked', blocked);
    }
    if (blkBan) blkBan.classList.toggle('lc-hidden', !blocked);
    if (input && activeTab === 'dm-chat') input.disabled = blocked;
    if (sendBtn && activeTab === 'dm-chat') sendBtn.disabled = blocked;
  }

  async function toggleBlockUser() {
    if (!currentUser || !activeDmTarget) return;
    const targetUid = activeDmTarget.uid;
    const isBlocked = blockedUids.has(targetUid);

    try {
      await db.collection('users').doc(currentUser.uid).set({
        uid: currentUser.uid,
        blockedUids: isBlocked
          ? firebase.firestore.FieldValue.arrayRemove(targetUid)
          : firebase.firestore.FieldValue.arrayUnion(targetUid)
      }, { merge: true });
    } catch (err) {
      console.error('[LuviaChat] error al bloquear/desbloquear:', err);
      showInputHint('No se pudo actualizar el bloqueo.');
    }
  }

  async function markThreadRead(threadId) {
    if (!currentUser || !threadId) return;
    const t = dmThreadsMap.get(threadId);
    const myUnread = (t && t.unreadBy && Number(t.unreadBy[currentUser.uid])) || 0;
    if (myUnread <= 0) return;

    try {
      await db.collection('dm-threads').doc(threadId).set({
        unreadBy: { [currentUser.uid]: 0 }
      }, { merge: true });
    } catch (e) {
      console.warn('[LuviaChat] markThreadRead warning:', e);
    }
  }

  /* ── Suscripciones Firestore (solo con sesión activa) ──────── */
  function startMessages() {
    if (messagesUnsub || !currentUser) return;

    let initialized = false;
    let prevLastKey = null;

    messagesUnsub = db.collection('chat-messages')
      .orderBy('timestamp', 'asc')
      .limitToLast(100)
      .onSnapshot(snapshot => {
        cachedMessages = [];
        snapshot.forEach(doc => cachedMessages.push(doc.data()));

        const lastDoc = snapshot.docs[snapshot.docs.length - 1];
        const lastKey = lastDoc ? lastDoc.id : null;
        const lastData = lastDoc ? lastDoc.data() : null;

        if (initialized && lastKey && lastKey !== prevLastKey) {
          const isFromOther = lastData && lastData.uid !== currentUser.uid && !blockedUids.has(lastData.uid);
          if (isFromOther && (!windowOpen || activeTab !== 'global')) {
            globalUnread += 1;
            updateAllBadges();
          }
        }
        prevLastKey = lastKey;
        initialized = true;

        if (activeTab === 'global') {
          renderMessages(cachedMessages);
        }
      }, err => {
        console.warn('[LuviaChat] messages snapshot error:', err);
      });
  }

  function startDmThreads() {
    if (dmThreadsUnsub || !currentUser) return;

    dmThreadsUnsub = db.collection('dm-threads')
      .where('participants', 'array-contains', currentUser.uid)
      .onSnapshot(snapshot => {
        dmThreads = [];
        dmThreadsMap.clear();
        let totalUnread = 0;

        snapshot.forEach(doc => {
          const data = Object.assign({ id: doc.id }, doc.data());
          dmThreads.push(data);
          dmThreadsMap.set(doc.id, data);

          const otherUid = (data.participants || []).find(p => p !== currentUser.uid);
          if (otherUid && !blockedUids.has(otherUid)) {
            totalUnread += (data.unreadBy && Number(data.unreadBy[currentUser.uid])) || 0;
          }
        });

        dmThreads.sort((a, b) => tsToMs(b.lastAt) - tsToMs(a.lastAt));
        dmUnreadTotal = totalUnread;
        updateAllBadges();

        if (activeTab === 'dms') {
          renderDmInbox();
        }
        if (activeTab === 'dm-chat' && activeDmThread && dmThreadsMap.has(activeDmThread)) {
          if (!dmMsgsUnsub) startDmMessages(activeDmThread);
          if (windowOpen) markThreadRead(activeDmThread);
        }
      }, err => {
        console.warn('[LuviaChat] dmThreads snapshot error:', err);
      });
  }

  function startDmMessages(threadId) {
    stopDmMessages();
    if (!currentUser || !threadId) return;

    dmMsgsUnsub = db.collection('dm-threads')
      .doc(threadId)
      .collection('messages')
      .orderBy('timestamp', 'asc')
      .limitToLast(100)
      .onSnapshot(snapshot => {
        cachedDmMsgs = [];
        snapshot.forEach(doc => cachedDmMsgs.push(doc.data()));
        renderDmMessages(cachedDmMsgs);
        if (windowOpen && activeTab === 'dm-chat') {
          markThreadRead(threadId);
        }
      }, err => {
        console.warn('[LuviaChat] dmMessages snapshot error:', err);
      });
  }

  function stopDmMessages() {
    if (dmMsgsUnsub) {
      dmMsgsUnsub();
      dmMsgsUnsub = null;
    }
  }

  function startMyProfile() {
    if (myProfileUnsub || !currentUser) return;

    myProfileUnsub = db.collection('users').doc(currentUser.uid)
      .onSnapshot(doc => {
        myProfile = doc.exists ? doc.data() : null;
        blockedUids = new Set((myProfile && Array.isArray(myProfile.blockedUids)) ? myProfile.blockedUids : []);
        if (activeTab === 'global') renderMessages(cachedMessages);
        if (activeTab === 'dms') renderDmInbox();
        if (activeTab === 'users') renderDirectory();
        if (activeTab === 'dm-chat') updateDmHeaderUI();
      }, err => {
        console.warn('[LuviaChat] myProfile snapshot warning:', err);
      });
  }

  function startDirectory() {
    if (directoryUnsub || !currentUser) return;

    directoryUnsub = db.collection('users')
      .limit(100)
      .onSnapshot(snapshot => {
        directoryUsers = [];
        snapshot.forEach(doc => {
          const d = doc.data();
          if (d && d.uid) directoryUsers.push(d);
        });
        if (activeTab === 'users') renderDirectory();
        if (activeTab === 'dms') renderDmInbox();
      }, err => {
        console.warn('[LuviaChat] directory snapshot warning:', err);
      });
  }

  function startUsers() {
    if (usersUnsub) { usersUnsub(); usersUnsub = null; }
    if (!currentUser) {
      renderSidebarLoggedOut();
      return;
    }

    usersUnsub = db.collection('online-users')
      .where('online', '==', true)
      .onSnapshot(snapshot => {
        const now = Date.now();
        const activeUsers = [];
        onlineUsersMap.clear();

        snapshot.forEach(d => {
          const u = d.data();
          const seenMs = tsToMs(u.lastSeen);
          const isRecent = !seenMs || (now - seenMs <= 150000);
          if (isRecent && u.uid) {
            activeUsers.push(u);
            onlineUsersMap.set(u.uid, u);
          }
        });

        updateOnlineCounters(activeUsers.length);
        renderSidebarUsers(activeUsers);
        renderTypingIndicators();
        if (activeTab === 'users') renderDirectory();
        if (activeTab === 'dms') renderDmInbox();
        if (activeTab === 'dm-chat') updateDmHeaderUI();
      }, err => {
        console.warn('[LuviaChat] users snapshot warning:', err);
      });
  }

  function updateOnlineCounters(count) {
    const num        = document.getElementById('lc-online-num');
    const sidebarNum = document.getElementById('lc-sidebar-count');
    const heroNum    = document.getElementById('hero-online-num');
    const tabCount   = document.getElementById('lc-tab-users-count');
    if (num)        num.textContent        = count;
    if (sidebarNum) sidebarNum.textContent = count;
    if (heroNum)    heroNum.textContent    = count;
    if (tabCount)   tabCount.textContent   = count;
  }

  function renderSidebarLoggedOut() {
    updateOnlineCounters(0);
    const list = document.getElementById('lc-users-list');
    if (!list) return;
    list.innerHTML = `
      <div class="lc-users-empty">
        <p style="margin-bottom:10px;">Iniciá sesión para ver conectados y enviar privados.</p>
        <button type="button" id="lc-sidebar-login-btn" class="lc-btn-primary" style="width:100%;">Iniciar sesión con Google</button>
      </div>`;
    document.getElementById('lc-sidebar-login-btn')?.addEventListener('click', () => openWindow());
  }

  function renderSidebarUsers(activeUsers) {
    const list = document.getElementById('lc-users-list');
    if (!list) return;
    if (!activeUsers.length) {
      list.innerHTML = '<div class="lc-users-empty">Sin usuarios conectados</div>';
      return;
    }
    list.innerHTML = '';
    activeUsers.forEach(u => {
      const isMe = currentUser && u.uid === currentUser.uid;
      const el = document.createElement('div');
      el.className = 'lc-user-item' + (isMe ? ' is-me' : '');
      el.title = isMe ? 'Sos vos' : `Enviar privado a ${u.displayName || 'Usuario'}`;
      el.innerHTML = `
        <div class="lc-user-av-wrap">
          <img src="${photo(u.photoURL)}" alt="" onerror="this.src='${FALLBACK_AVG}'">
          <span class="lc-online-dot"></span>
        </div>
        <span class="lc-user-label">${esc(u.displayName || 'Usuario')}${isMe ? ' (vos)' : ''}</span>`;
      if (!isMe) {
        el.addEventListener('click', () => {
          openDmWith({ uid: u.uid, displayName: u.displayName || 'Usuario', photoURL: u.photoURL || '' });
        });
      }
      list.appendChild(el);
    });
  }

  /* ── Indicador "escribiendo..." en tiempo real ─────────────── */
  function getActiveTypingTarget() {
    if (!currentUser || !windowOpen) return null;
    if (activeTab === 'global') return 'global';
    if (activeTab === 'dm-chat' && activeDmThread) return activeDmThread;
    return null;
  }

  function notifyTyping() {
    const target = getActiveTypingTarget();
    if (!target) return;

    const now = Date.now();
    if (currentTypingIn !== target || now - lastTypingWrite > 2500) {
      currentTypingIn = target;
      lastTypingWrite = now;
      db.collection('online-users').doc(currentUser.uid).set({
        typingIn: target,
        typingAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(() => {});
    }

    if (typingStopTimer) clearTimeout(typingStopTimer);
    typingStopTimer = setTimeout(() => clearMyTyping(), 3500);
  }

  function clearMyTyping() {
    if (typingStopTimer) { clearTimeout(typingStopTimer); typingStopTimer = null; }
    if (!currentTypingIn || !currentUser || !db) {
      currentTypingIn = null;
      return;
    }
    currentTypingIn = null;
    lastTypingWrite = 0;
    db.collection('online-users').doc(currentUser.uid).set({
      typingIn: null
    }, { merge: true }).catch(() => {});
  }

  function renderTypingIndicators() {
    const bar  = document.getElementById('lc-typing-bar');
    const pill = document.getElementById('lc-typing-pill');
    const chatBtn = document.getElementById('chat-btn');

    if (!currentUser) {
      bar?.classList.add('lc-hidden');
      pill?.classList.add('lc-hidden');
      chatBtn?.classList.remove('is-typing');
      return;
    }

    const now = Date.now();
    const globalTypers = [];
    const dmTypersForMe = []; // { user, threadId }

    onlineUsersMap.forEach((u, uid) => {
      if (uid === currentUser.uid || blockedUids.has(uid)) return;
      if (!u.typingIn) return;
      const tMs = tsToMs(u.typingAt);
      if (tMs && now - tMs > 6500) return;

      if (u.typingIn === 'global') {
        globalTypers.push(u);
      } else if (typeof u.typingIn === 'string' && u.typingIn === getThreadId(currentUser.uid, uid)) {
        dmTypersForMe.push({ user: u, threadId: u.typingIn });
      }
    });

    const dotsHtml = '<span class="lc-typing-dots"><i></i><i></i><i></i></span>';

    // 1) Indicador dentro de la ventana de chat
    if (bar) {
      let inBarText = '';
      if (activeTab === 'global' && globalTypers.length) {
        inBarText = globalTypers.length === 1
          ? `${esc(globalTypers[0].displayName || 'Alguien')} está escribiendo`
          : `${esc(globalTypers[0].displayName || 'Alguien')} y ${globalTypers.length - 1} más están escribiendo`;
      } else if (activeTab === 'dm-chat' && activeDmTarget) {
        const match = dmTypersForMe.find(item => item.user.uid === activeDmTarget.uid);
        if (match) {
          inBarText = `${esc(match.user.displayName || activeDmTarget.displayName || 'Usuario')} está escribiendo`;
        }
      }

      if (inBarText) {
        bar.innerHTML = `${dotsHtml}<span>${inBarText}…</span>`;
        bar.classList.remove('lc-hidden');
      } else {
        bar.classList.add('lc-hidden');
      }
    }

    // 2) Notificación flotante cuando el chat está cerrado (o en otra pestaña si te escriben por DM)
    const dmToNotify = dmTypersForMe.find(item => !windowOpen || activeTab !== 'dm-chat' || !activeDmTarget || activeDmTarget.uid !== item.user.uid);
    const showGlobalOutside = !windowOpen && globalTypers.length > 0;

    if (pill) {
      if (dmToNotify) {
        const u = dmToNotify.user;
        pill.dataset.typingMode = 'dm';
        pill.dataset.typingUid = u.uid;
        pill.dataset.typingName = u.displayName || 'Usuario';
        pill.dataset.typingPhoto = u.photoURL || '';
        pill.innerHTML = `${dotsHtml}<span><strong>${esc(u.displayName || 'Usuario')}</strong> te está escribiendo…</span>`;
        pill.classList.remove('lc-hidden');
        chatBtn?.classList.add('is-typing');
      } else if (showGlobalOutside) {
        const label = globalTypers.length === 1
          ? `<strong>${esc(globalTypers[0].displayName || 'Alguien')}</strong> está escribiendo en el chat…`
          : `<strong>${globalTypers.length} usuarios</strong> están escribiendo en el chat…`;
        pill.dataset.typingMode = 'global';
        delete pill.dataset.typingUid;
        pill.innerHTML = `${dotsHtml}<span>${label}</span>`;
        pill.classList.remove('lc-hidden');
        chatBtn?.classList.add('is-typing');
      } else {
        pill.classList.add('lc-hidden');
        chatBtn?.classList.remove('is-typing');
      }
    }
  }

  function stopAllListeners() {
    clearMyTyping();
    if (typingSweepTimer) { clearInterval(typingSweepTimer); typingSweepTimer = null; }
    if (messagesUnsub)  { messagesUnsub();  messagesUnsub  = null; }
    if (usersUnsub)     { usersUnsub();     usersUnsub     = null; }
    if (directoryUnsub) { directoryUnsub(); directoryUnsub = null; }
    if (dmThreadsUnsub) { dmThreadsUnsub(); dmThreadsUnsub = null; }
    if (myProfileUnsub) { myProfileUnsub(); myProfileUnsub = null; }
    stopDmMessages();

    cachedMessages = [];
    cachedDmMsgs   = [];
    directoryUsers = [];
    dmThreads      = [];
    dmThreadsMap.clear();
    onlineUsersMap.clear();
    blockedUids.clear();
    globalUnread   = 0;
    dmUnreadTotal  = 0;
    activeDmTarget = null;
    activeDmThread = null;
    updateAllBadges();
    renderSidebarLoggedOut();
  }

  /* ── Enviar mensaje (Global o Privado) ─────────────────────── */
  async function sendMessage() {
    if (isSending) return;

    const user = (auth && auth.currentUser) || currentUser;
    if (!user) {
      showInputHint('Tenés que iniciar sesión para escribir.');
      return;
    }

    const input = document.getElementById('lc-input');
    const btn   = document.getElementById('lc-btn-send');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    const now = Date.now();
    if (now - lastSendAt < SEND_COOLDOWN_MS) {
      showInputHint('Esperá un segundo antes de enviar otro mensaje.');
      return;
    }

    // Comando de administrador en Chat Global
    if (activeTab === 'global' && (text.toLowerCase() === '/clear' || text.toLowerCase() === '/limpiar')) {
      const userEmail = (user.email || '').toLowerCase();
      if (!ADMIN_EMAILS.includes(userEmail)) {
        showInputHint('Comando reservado para el Administrador.');
        input.value = '';
        return;
      }
      if (!confirm('¿Deseás vaciar y borrar todos los mensajes del chat global? Esta acción no se puede deshacer.')) {
        return;
      }

      isSending = true;
      input.value = '';
      if (btn) btn.disabled = true;

      try {
        const snap = await db.collection('chat-messages').get();
        const batch = db.batch();
        snap.forEach(doc => batch.delete(doc.ref));
        await batch.commit();

        await db.collection('chat-messages').add({
          uid:         user.uid,
          isSystem:    true,
          displayName: '🛡️ Moderación',
          photoURL:    '',
          text:        'El chat ha sido vaciado por el administrador.',
          timestamp:   firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.error('[LuviaChat] error al limpiar chat:', err);
        showInputHint('Error al vaciar chat: ' + (err.message || 'permisos insuficientes'));
      } finally {
        isSending = false;
        if (btn) btn.disabled = false;
        setTimeout(() => input.focus(), 50);
      }
      return;
    }

    // Envío a DM privado
    if (activeTab === 'dm-chat') {
      if (!activeDmTarget || !activeDmThread) return;
      if (blockedUids.has(activeDmTarget.uid)) {
        showInputHint('Desbloqueá a este usuario para escribirle.');
        return;
      }

      clearMyTyping();
      isSending = true;
      lastSendAt = now;
      input.value = '';
      if (btn) btn.disabled = true;

      try {
        const threadRef = db.collection('dm-threads').doc(activeDmThread);
        const participants = [user.uid, activeDmTarget.uid].sort();
        const existed = dmThreadsMap.has(activeDmThread);

        await threadRef.set({
          participants: participants,
          participantInfo: {
            [user.uid]: {
              displayName: user.displayName || 'Usuario',
              photoURL:    user.photoURL    || ''
            },
            [activeDmTarget.uid]: {
              displayName: activeDmTarget.displayName || 'Usuario',
              photoURL:    activeDmTarget.photoURL    || ''
            }
          },
          lastMessage:   text.slice(0, 120),
          lastSenderUid: user.uid,
          lastAt:        firebase.firestore.FieldValue.serverTimestamp(),
          unreadBy: {
            [user.uid]: 0,
            [activeDmTarget.uid]: firebase.firestore.FieldValue.increment(1)
          }
        }, { merge: true });

        await threadRef.collection('messages').add({
          uid:         user.uid,
          displayName: user.displayName || 'Usuario',
          photoURL:    user.photoURL    || '',
          text:        text,
          timestamp:   firebase.firestore.FieldValue.serverTimestamp()
        });

        if (!existed && !dmMsgsUnsub) {
          startDmMessages(activeDmThread);
        }
      } catch (e) {
        console.error('[LuviaChat] DM send error:', e);
        input.value = text;
        showInputHint('Error al enviar privado. Revisá las reglas de Firestore.');
      } finally {
        isSending = false;
        if (btn) btn.disabled = false;
        setTimeout(() => input.focus(), 50);
      }
      return;
    }

    // Envío a Chat Global
    clearMyTyping();
    isSending = true;
    lastSendAt = now;
    input.value = '';
    if (btn) btn.disabled = true;

    try {
      await db.collection('chat-messages').add({
        uid:         user.uid,
        displayName: user.displayName || 'Usuario',
        photoURL:    user.photoURL    || '',
        text:        text,
        timestamp:   firebase.firestore.FieldValue.serverTimestamp()
      });
    } catch (e) {
      console.error('[LuviaChat] send error:', e);
      input.value = text;
      showInputHint('Error al enviar el mensaje.');
    } finally {
      isSending = false;
      if (btn) btn.disabled = false;
      setTimeout(() => input.focus(), 50);
    }
  }

  /* ── Presencia y Perfil en Firestore ───────────────────────── */
  async function syncUserProfile(user, forcedNick) {
    if (!user) return;
    const nick = (forcedNick || user.displayName || (user.email ? user.email.split('@')[0] : 'Usuario')).slice(0, 25);
    try {
      await db.collection('users').doc(user.uid).set({
        uid:              user.uid,
        displayName:      nick,
        displayNameLower: nick.toLowerCase(),
        photoURL:         user.photoURL || '',
        updatedAt:        firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    } catch (e) {
      console.warn('[LuviaChat] profile sync error:', e);
    }
  }

  async function setOnline(user) {
    if (!user) return;
    const nick = user.displayName || (user.email ? user.email.split('@')[0] : 'Usuario');
    try {
      await db.collection('online-users').doc(user.uid).set({
        uid:         user.uid,
        displayName: nick,
        photoURL:    user.photoURL || '',
        online:      true,
        lastSeen:    firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      if (presenceTimer) clearInterval(presenceTimer);
      presenceTimer = setInterval(() => {
        const u = auth.currentUser;
        if (!u) return;
        db.collection('online-users').doc(u.uid).update({
          online:   true,
          lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(() => {});
      }, 35000);

      window.addEventListener('beforeunload', () => setOffline(user.uid));
    } catch (e) {
      console.warn('[LuviaChat] presence error:', e);
    }
  }

  function setOffline(uid) {
    if (!uid) return;
    try {
      db.collection('online-users').doc(uid).update({ online: false, typingIn: null }).catch(() => {});
    } catch (e) {}
  }

  /* ── Auth UI ────────────────────────────────────────────────── */
  function updateAuthUI(user) {
    const userArea = document.getElementById('lc-user-area');
    const authGate = document.getElementById('lc-auth-gate');
    const tabsBar  = document.getElementById('lc-win-tabs');
    const winBody  = document.getElementById('lc-win-body');
    const footer   = document.getElementById('lc-win-footer');
    const dmHeader = document.getElementById('lc-dm-header');

    if (user) {
      const displayName = esc(user.displayName || (user.email ? user.email.split('@')[0] : 'Usuario'));
      if (userArea) {
        userArea.innerHTML = `
          <span class="lc-bar-name" title="${displayName}">${displayName}</span>
          <button id="lc-btn-settings" class="lc-settings-btn" type="button" title="Personalizar perfil">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </button>
          <button id="lc-btn-logout" class="lc-logout-btn" type="button" title="Cerrar sesión" aria-label="Cerrar sesión">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
        `;
      }
      authGate?.classList.add('lc-hidden');
      winBody?.classList.remove('lc-hidden');
      setView(activeTab || 'global');
    } else {
      if (userArea) userArea.innerHTML = '';
      authGate?.classList.remove('lc-hidden');
      tabsBar?.classList.add('lc-hidden');
      dmHeader?.classList.add('lc-hidden');
      winBody?.classList.add('lc-hidden');
      footer?.classList.add('lc-hidden');
    }
  }

  /* ── Login / Logout (solo Google) ──────────────────────────── */
  function setAuthError(msg) {
    const errEl = document.getElementById('lc-auth-error');
    if (!errEl) return;
    if (msg) {
      errEl.textContent = msg;
      errEl.classList.remove('lc-hidden');
    } else {
      errEl.textContent = '';
      errEl.classList.add('lc-hidden');
    }
  }

  async function doGoogleLogin() {
    setAuthError('');
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await auth.signInWithPopup(provider);
    } catch (e) {
      if (e.code !== 'auth/popup-closed-by-user') {
        console.error('[LuviaChat] login error:', e);
        setAuthError(friendlyAuthError(e));
      }
    }
  }

  async function doLogout() {
    const u = (auth && auth.currentUser) || currentUser;
    if (u) setOffline(u.uid);
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
    stopAllListeners();
    try { await auth.signOut(); } catch (e) {}
  }

  /* ── Abrir / Cerrar ventana ─────────────────────────────────── */
  function openWindow() {
    const win = document.getElementById('lc-window');
    if (!win) return;

    if (!win.dataset.dragged) {
      win.style.left = '';
      win.style.top = '';
      win.style.bottom = '';
      win.style.right = '';
    }

    win.classList.remove('lc-hidden');
    windowOpen = true;
    stopBlink();
    renderTypingIndicators();

    currentUser = (auth && auth.currentUser) ? auth.currentUser : currentUser;
    updateAuthUI(currentUser);

    if (currentUser) {
      if (activeTab === 'global') {
        globalUnread = 0;
        updateAllBadges();
        scrollToBottom('lc-msgs-area');
        setTimeout(() => document.getElementById('lc-input')?.focus(), 100);
      } else if (activeTab === 'dm-chat' && activeDmThread) {
        markThreadRead(activeDmThread);
        scrollToBottom('lc-dm-msgs-area');
        setTimeout(() => document.getElementById('lc-input')?.focus(), 100);
      }
    }
  }

  function closeWindow() {
    clearMyTyping();
    document.getElementById('lc-window')?.classList.add('lc-hidden');
    document.getElementById('lc-emoji-picker')?.classList.add('lc-hidden');
    windowOpen = false;
    renderTypingIndicators();
  }

  /* ── Emojis ─────────────────────────────────────────────────── */
  const EMOJI_CATEGORIES = {
    caras: [
      '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇','🥰','😍','🤩','😘','😗',
      '😚','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑','😶','😏','😒',
      '🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤮','🤧','🥵','🥶','🥴','😵',
      '🤯','🤠','🥳','😎','🤓','🧐','😕','😟','🙁','😮','😯','😲','😳','🥺','😦','😧','😨','😰',
      '😥','😢','😭','😱','😖','😣','😞','😓','😩','😫','🥱','😤','😡','😠','🤬','😈','👿','💀'
    ],
    gestos: [
      '👍','👎','👊','✊','🤛','🤜','🤞','✌️','🤟','🤘','👌','🤏','👈','👉','👆','👇','☝️','✋',
      '🤚','🖐️','🖖','👋','🤙','💪','🦾','🖕','✍️','🙏','🤝','👏','🙌','👐','🤲','💅','🤳','💃'
    ],
    corazones: [
      '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝',
      '💟','💌','💋','💯','💢','💥','💫','✨','💬','👁️‍🗨️','🗨️','💭','💤'
    ],
    gaming: [
      '🎮','🕹️','👾','🤖','🎯','🎲','🔫','🗡️','⚔️','🛡️','🏆','🥇','🥈','🥉','🏅','🎖️',
      '👑','🎧','🎤','🎙️','💻','🖥️','📱','🔋','⚡','🚀','🛸','🌟','🔥','💣'
    ],
    fuego: [
      '🔥','💥','⚡','✨','⭐','🌟','🌠','☀️','🌈','🌪️','🌊','🧊','❄️','💎','👑','🔮',
      '🧿','🎈','🎉','🎊','🧨','🎆','🎇','🍻','🍺','🥂','🍾','🍷','🍸','🍹'
    ],
    objetos: [
      '🎉','🎁','🔔','📢','📣','🎵','🎶','🎸','🎹','🍿','🍕','🍔','🍟','🌭','🌮','🍣',
      '🍦','🍩','🍪','🍫','🍬','🍭','☕','🧉','🕶️','👟','👑','🧢','🎒','💼'
    ]
  };

  function renderEmojis(category = 'caras') {
    const grid = document.getElementById('lc-emoji-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const list = EMOJI_CATEGORIES[category] || EMOJI_CATEGORIES.caras;
    list.forEach(emoji => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lc-emoji-item';
      btn.textContent = emoji;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        insertEmoji(emoji);
      });
      grid.appendChild(btn);
    });
  }

  function insertEmoji(emoji) {
    const input = document.getElementById('lc-input');
    if (!input || input.disabled) return;
    const start = input.selectionStart || input.value.length;
    const end   = input.selectionEnd || input.value.length;
    const val   = input.value;
    input.value = val.substring(0, start) + emoji + val.substring(end);
    input.selectionStart = input.selectionEnd = start + emoji.length;
    input.focus();
  }

  /* ── Drag & Drop ────────────────────────────────────────────── */
  function makeDraggable(win, handle) {
    if (!win || !handle) return;
    let isDragging = false;
    let startX = 0, startY = 0;
    let initialLeft = 0, initialTop = 0;

    handle.addEventListener('mousedown', (e) => {
      if (e.target.closest('#lc-win-actions')) return;
      if (window.innerWidth <= 768) return;

      isDragging = true;
      const rect = win.getBoundingClientRect();

      win.style.bottom = 'auto';
      win.style.right  = 'auto';
      win.style.left   = rect.left + 'px';
      win.style.top    = rect.top + 'px';

      startX = e.clientX;
      startY = e.clientY;
      initialLeft = rect.left;
      initialTop  = rect.top;

      document.body.style.userSelect = 'none';

      const onMouseMove = (moveEvent) => {
        if (!isDragging) return;
        win.dataset.dragged = 'true';
        let newLeft = initialLeft + (moveEvent.clientX - startX);
        let newTop  = initialTop  + (moveEvent.clientY - startY);
        const maxLeft = window.innerWidth  - win.offsetWidth  - 8;
        const maxTop  = window.innerHeight - win.offsetHeight - 8;
        win.style.left = Math.max(8, Math.min(newLeft, maxLeft)) + 'px';
        win.style.top  = Math.max(8, Math.min(newTop,  maxTop))  + 'px';
      };

      const onMouseUp = () => {
        isDragging = false;
        document.body.style.userSelect = '';
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });

    handle.addEventListener('dblclick', (e) => {
      if (e.target.closest('#lc-win-actions')) return;
      delete win.dataset.dragged;
      win.style.left   = '';
      win.style.top    = '';
      win.style.bottom = '';
      win.style.right  = '';
    });
  }

  /* ── Eventos ────────────────────────────────────────────────── */
  function initEvents() {
    const win = document.getElementById('lc-window');
    const header = document.getElementById('lc-win-header');
    makeDraggable(win, header);

    // Barra superior abre/cierra el chat (también usada por js/perfil/modules/chat.js)
    document.getElementById('lc-bar')?.addEventListener('click', (e) => {
      if (e.target.closest('#lc-btn-settings') || e.target.closest('#lc-btn-logout')) return;
      windowOpen ? closeWindow() : openWindow();
    });

    document.getElementById('lc-bar-toggle')?.addEventListener('click', (e) => {
      e.stopPropagation();
      windowOpen ? closeWindow() : openWindow();
    });

    document.getElementById('lc-btn-close')?.addEventListener('click', closeWindow);
    document.getElementById('lc-btn-min')?.addEventListener('click', closeWindow);

    // Sidebar de conectados
    const sidebar = document.getElementById('lc-users-sidebar');
    document.getElementById('lc-sidebar-toggle')?.addEventListener('click', () => {
      sidebar?.classList.toggle('lc-hidden');
    });
    document.getElementById('hero-online-btn')?.addEventListener('click', () => {
      sidebar?.classList.remove('lc-hidden');
    });
    document.getElementById('lc-sidebar-close')?.addEventListener('click', () => {
      sidebar?.classList.add('lc-hidden');
    });

    // Login obligatorio con Google
    document.getElementById('lc-btn-login')?.addEventListener('click', doGoogleLogin);

    // Pestañas principales del Chat (Global / Privados / Usuarios)
    document.querySelectorAll('#lc-win-tabs .lc-tab').forEach(tab => {
      tab.addEventListener('click', () => setView(tab.dataset.tab));
    });

    // Buscador de usuarios
    document.getElementById('lc-user-search')?.addEventListener('input', renderDirectory);

    // Controles de DM activo
    document.getElementById('lc-dm-back')?.addEventListener('click', () => setView('dms'));
    document.getElementById('lc-dm-block-btn')?.addEventListener('click', toggleBlockUser);

    // Clic en nombre/avatar de otro usuario en el Chat Global -> abrir privado
    document.getElementById('lc-msgs-list')?.addEventListener('click', (e) => {
      const target = e.target.closest('[data-dm-uid]');
      if (!target) return;
      openDmWith({
        uid:         target.dataset.dmUid,
        displayName: target.dataset.dmName || 'Usuario',
        photoURL:    target.dataset.dmPhoto || ''
      });
    });

    // Emojis
    const emojiBtn    = document.getElementById('lc-btn-emoji');
    const emojiPicker = document.getElementById('lc-emoji-picker');
    emojiBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = emojiPicker?.classList.toggle('lc-hidden');
      if (!isHidden) renderEmojis('caras');
    });

    document.querySelectorAll('.lc-emoji-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        document.querySelectorAll('.lc-emoji-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderEmojis(tab.dataset.cat);
      });
    });

    document.addEventListener('click', (e) => {
      if (emojiPicker && !emojiPicker.contains(e.target) && e.target !== emojiBtn && !emojiBtn?.contains(e.target)) {
        emojiPicker.classList.add('lc-hidden');
      }
    });

    // Envío de mensajes y detección de escritura
    document.getElementById('lc-btn-send')?.addEventListener('click', sendMessage);
    const msgInput = document.getElementById('lc-input');
    msgInput?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });
    msgInput?.addEventListener('input', () => {
      if (msgInput.value.trim()) notifyTyping();
      else clearMyTyping();
    });
    msgInput?.addEventListener('blur', clearMyTyping);

    // Clic en la notificación flotante de "escribiendo..." -> abrir el chat o DM directo
    document.getElementById('lc-typing-pill')?.addEventListener('click', (e) => {
      const pill = e.currentTarget;
      if (pill.dataset.typingMode === 'dm' && pill.dataset.typingUid) {
        openDmWith({
          uid:         pill.dataset.typingUid,
          displayName: pill.dataset.typingName || 'Usuario',
          photoURL:    pill.dataset.typingPhoto || ''
        });
      } else {
        openWindow();
        setView('global');
      }
    });

    /* ── Configuración / Personalizar Perfil + Logout ── */
    const settingsModal = document.getElementById('lc-settings-modal');
    const inputNick     = document.getElementById('lc-input-nick');
    const charCount     = document.getElementById('lc-nick-char-count');
    const modalError    = document.getElementById('lc-modal-error');
    const btnSaveNick   = document.getElementById('lc-btn-save-settings');

    function openSettingsModal() {
      const u = (auth && auth.currentUser) || currentUser;
      if (!u) return;
      if (inputNick) {
        inputNick.value = u.displayName || '';
        if (charCount) charCount.textContent = `${inputNick.value.length}/25`;
      }
      if (modalError) {
        modalError.textContent = '';
        modalError.classList.add('lc-hidden');
      }
      settingsModal?.classList.remove('lc-hidden');
      setTimeout(() => inputNick?.focus(), 80);
    }

    function closeSettingsModal() {
      settingsModal?.classList.add('lc-hidden');
      if (modalError) {
        modalError.textContent = '';
        modalError.classList.add('lc-hidden');
      }
    }

    document.addEventListener('click', (e) => {
      const settingsBtn = e.target.closest('#lc-btn-settings');
      if (settingsBtn) {
        e.stopPropagation();
        e.preventDefault();
        openSettingsModal();
        return;
      }
      const logoutBtn = e.target.closest('#lc-btn-logout');
      if (logoutBtn) {
        e.stopPropagation();
        e.preventDefault();
        if (confirm('¿Querés cerrar tu sesión del chat?')) doLogout();
      }
    });

    document.getElementById('lc-btn-logout-modal')?.addEventListener('click', () => {
      closeSettingsModal();
      doLogout();
    });

    document.getElementById('lc-btn-close-settings')?.addEventListener('click', (e) => {
      e.stopPropagation(); closeSettingsModal();
    });
    document.getElementById('lc-btn-cancel-settings')?.addEventListener('click', (e) => {
      e.stopPropagation(); closeSettingsModal();
    });
    settingsModal?.querySelector('.lc-modal-backdrop')?.addEventListener('click', closeSettingsModal);

    inputNick?.addEventListener('input', () => {
      if (charCount) charCount.textContent = `${inputNick.value.length}/25`;
      if (modalError && !modalError.classList.contains('lc-hidden')) {
        modalError.classList.add('lc-hidden');
      }
    });

    async function saveNick() {
      const u = (auth && auth.currentUser) || currentUser;
      if (!u) return;

      const newNick = (inputNick?.value || '').trim();
      if (newNick.length < 2) {
        if (modalError) {
          modalError.textContent = 'El nick debe tener al menos 2 caracteres.';
          modalError.classList.remove('lc-hidden');
        }
        return;
      }
      if (newNick.length > 25) {
        if (modalError) {
          modalError.textContent = 'El nick no puede tener más de 25 caracteres.';
          modalError.classList.remove('lc-hidden');
        }
        return;
      }

      if (btnSaveNick) {
        btnSaveNick.disabled = true;
        btnSaveNick.classList.add('lc-btn-loading');
      }

      try {
        await u.updateProfile({ displayName: newNick });
        await Promise.all([
          syncUserProfile(u, newNick),
          db.collection('online-users').doc(u.uid).set({ displayName: newNick }, { merge: true })
        ]);
        currentUser = (auth && auth.currentUser) || u;
        updateAuthUI(currentUser);
        if (activeTab === 'global') renderMessages(cachedMessages);
        closeSettingsModal();
      } catch (err) {
        console.error('[LuviaChat] error al actualizar nick:', err);
        if (modalError) {
          modalError.textContent = 'Error al actualizar el nick: ' + (err.message || 'Intentá de nuevo.');
          modalError.classList.remove('lc-hidden');
        }
      } finally {
        if (btnSaveNick) {
          btnSaveNick.disabled = false;
          btnSaveNick.classList.remove('lc-btn-loading');
        }
      }
    }

    btnSaveNick?.addEventListener('click', (e) => { e.stopPropagation(); saveNick(); });
    inputNick?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); saveNick(); }
      else if (e.key === 'Escape') closeSettingsModal();
    });
  }

  /* ── Auth state ─────────────────────────────────────────────── */
  function emitAuthState(user) {
    const email = (user && user.email ? user.email : '').toLowerCase();
    const isAdmin = !!user && ADMIN_EMAILS.includes(email);
    const detail = { user: user || null, isAdmin };
    window.__luviaAuth = detail;
    window.dispatchEvent(new CustomEvent('luvia:auth', { detail }));
  }

  function initAuth() {
    auth.onAuthStateChanged(async user => {
      currentUser = user;
      updateAuthUI(user);
      emitAuthState(user);

      if (user) {
        await Promise.all([
          syncUserProfile(user),
          setOnline(user)
        ]);
        startMyProfile();
        startMessages();
        startUsers();
        startDirectory();
        startDmThreads();
        if (typingSweepTimer) clearInterval(typingSweepTimer);
        typingSweepTimer = setInterval(renderTypingIndicators, 2000);
      } else {
        if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
        stopAllListeners();
      }
    });
  }

  /* ── Init ───────────────────────────────────────────────────── */
  async function init() {
    loadCSS();
    await loadFirebase();
    injectHTML();
    initEvents();
    initAuth();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
