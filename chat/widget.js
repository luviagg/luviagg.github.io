(function () {
  'use strict';

  /* ============================================================
     LUVIA CHAT WIDGET — Sala Global con Google Auth
     v4 — Solución definitiva a presencia, suscripciones y envíos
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
  let currentUser   = null;
  let messagesUnsub = null;
  let usersUnsub    = null;
  let presenceTimer = null;
  let windowOpen    = false;
  let unreadCount   = 0;
  let blinkTimer    = null;
  let isSending     = false;
  const originalTitle = document.title;

  // ── Fallback avatar SVG ─────────────────────────────────────
  const FALLBACK_AVG = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='20' fill='%23161b22'/%3E%3Ccircle cx='20' cy='16' r='8' fill='%2300ff88'/%3E%3Cellipse cx='20' cy='38' rx='14' ry='10' fill='%2300ff88'/%3E%3C/svg%3E`;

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
      <!-- Barra inferior -->
      <div id="lc-bar">
        <div id="lc-bar-left">
          <!-- Espacio reservado para branding o status -->
          <div class="lc-bar-brand">
            <span class="lc-pulse-dot"></span>
            <span>LUVIA CHAT</span>
          </div>
        </div>
        <div id="lc-bar-right">
          <div id="lc-user-area"></div>
          <button id="lc-sidebar-toggle" class="lc-sidebar-btn" title="Ver lista de conectados">
            <span class="lc-pulse-dot"></span>
            <span id="lc-online-num">0</span>
            <span class="lc-hide-mobile">Conectados</span>
            <div id="lc-badge" class="lc-hidden">0</div>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
          </button>
        </div>
      </div>

      <!-- Ventana flotante de Chat -->
      <div id="lc-window" class="lc-hidden">
        <!-- Header -->
        <div id="lc-win-header">
          <div id="lc-win-title">
            <span class="lc-neon-dot"></span>
            <span class="lc-title-pink">Chat</span> <span class="lc-title-blue">Global</span>
          </div>
          <div id="lc-win-actions">
            <button id="lc-btn-min" title="Minimizar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="13" height="13"><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>
            <button id="lc-btn-close" class="lc-btn-close-x" title="Cerrar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>

        <!-- Cuerpo -->
        <div id="lc-win-body">
          <div id="lc-msgs-area">
            <div id="lc-msgs-list">
              <div class="lc-welcome-msg">
                <div class="lc-welcome-icon">✨</div>
                <p>¡Bienvenid@ a <span class="lc-title-pink">LUVIA</span> <span class="lc-title-blue">GG</span> Chat!</p>
                <p class="lc-welcome-sub">Iniciá sesión con Google para participar.</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div id="lc-win-footer">
          <!-- Input (visible cuando está logueado) -->
          <div id="lc-input-wrap" class="lc-hidden">
            <!-- Botón Carita Emojis WhatsApp (lado izquierdo) -->
            <button id="lc-btn-emoji" type="button" title="Emojis estilo WhatsApp">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
            </button>
            <input id="lc-input" type="text" placeholder="Escribí un mensaje..." maxlength="400" autocomplete="off">
            <button id="lc-btn-send" title="Enviar mensaje">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </div>

          <!-- Selector de Emojis estilo WhatsApp Flotante -->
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

          <!-- Login (visible cuando NO está logueado) -->
          <div id="lc-login-wrap">
            <button id="lc-btn-login">
              <svg viewBox="0 0 24 24" width="15" height="15" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
              Iniciar sesión con Google
            </button>
          </div>
        </div>
      </div>

      <!-- Barra Lateral Derecha de Conectados (Estilo Facebook Clásico) -->
      <div id="lc-users-sidebar" class="lc-hidden">
        <div id="lc-sidebar-header">
          <div class="lc-sidebar-title">
            <span class="lc-pulse-dot"></span>
            <span>CONTACTOS EN LÍNEA (<span id="lc-sidebar-count">0</span>)</span>
          </div>
          <button id="lc-sidebar-close" title="Cerrar barra de contactos">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <!-- Botón Chat Global DENTRO de la lista de conectados -->
        <div class="lc-sidebar-global-chat-wrap">
          <button id="lc-bar-toggle" class="lc-sidebar-chat-btn" title="Abrir sala de Chat Global">
            <div class="lc-sidebar-chat-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
            </div>
            <div class="lc-sidebar-chat-info">
              <div class="lc-sidebar-chat-name">
                <span class="lc-title-pink">Chat</span> <span class="lc-title-blue">Global</span>
              </div>
              <div class="lc-sidebar-chat-sub">Sala comunitaria general</div>
            </div>
            <div id="lc-badge-chat" class="lc-hidden">0</div>
          </button>
        </div>

        <div class="lc-sidebar-divider">
          <span>USUARIOS ACTIVOS</span>
        </div>

        <div id="lc-users-list">
          <div class="lc-users-empty">Cargando conectados...</div>
        </div>
      </div>
    `;
    document.body.appendChild(root);
  }

  /* ── Helpers ────────────────────────────────────────────────── */
  function esc(t) {
    return String(t || '')
      .replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function fmtTime(ts) {
    if (!ts) return 'ahora';
    const d    = ts.toDate ? ts.toDate() : new Date(ts);
    const now  = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 5)    return 'ahora';
    if (diff < 60)   return diff + 's';
    if (diff < 3600) return Math.floor(diff / 60) + 'm';
    return d.toLocaleTimeString('es-AR', { hour:'2-digit', minute:'2-digit' });
  }

  function photo(url) { return url || FALLBACK_AVG; }

  function isNearBottom() {
    const a = document.getElementById('lc-msgs-area');
    if (!a) return true;
    return a.scrollHeight - a.scrollTop - a.clientHeight < 140;
  }

  function scrollToBottom() {
    const a = document.getElementById('lc-msgs-area');
    if (a) setTimeout(() => { a.scrollTop = a.scrollHeight; }, 40);
  }

  /* ── Construir elemento de mensaje ─────────────────────────── */
  function buildMsg(data) {
    const myUid  = (auth && auth.currentUser) ? auth.currentUser.uid : (currentUser ? currentUser.uid : null);
    const isMine = myUid && data.uid === myUid;
    const name   = esc(data.displayName || 'Usuario');
    const txt    = esc(data.text || '');
    const ts     = fmtTime(data.timestamp);
    const img    = photo(data.photoURL);

    const div = document.createElement('div');
    div.className = 'lc-msg ' + (isMine ? 'lc-mine' : 'lc-other');

    if (isMine) {
      div.innerHTML = `
        <div class="lc-bubble-wrap">
          <span class="lc-sender lc-sender-mine">${name}</span>
          <div class="lc-bubble">${txt}</div>
          <span class="lc-ts">${ts}</span>
        </div>`;
    } else {
      div.innerHTML = `
        <img class="lc-avatar-sm" src="${img}" alt="" onerror="this.src='${FALLBACK_AVG}'">
        <div class="lc-bubble-wrap">
          <span class="lc-sender">${name}</span>
          <div class="lc-bubble">${txt}</div>
          <span class="lc-ts">${ts}</span>
        </div>`;
    }
    return div;
  }

  /* ── Renderizar todos los mensajes ──────────────────────────── */
  function renderMessages(messages) {
    const list = document.getElementById('lc-msgs-list');
    if (!list) return;
    const wasLow = isNearBottom();

    list.innerHTML = '';
    if (!messages || messages.length === 0) {
      list.innerHTML = `<div class="lc-empty-chat">
        <div class="lc-welcome-icon">✨</div>
        <p>¡Sé el primero en escribir!</p>
      </div>`;
      return;
    }

    messages.forEach(msg => list.appendChild(buildMsg(msg)));
    if (wasLow) scrollToBottom();
  }

  /* ── Suscripción mensajes ───────────────────────────────────── */
  let cachedMessages = [];

  function startMessages() {
    if (messagesUnsub) return;

    let prevCount = -1;

    messagesUnsub = db.collection('chat-messages')
      .orderBy('timestamp', 'asc')
      .limitToLast(100)
      .onSnapshot(snapshot => {
        cachedMessages = [];
        snapshot.forEach(doc => {
          const data = doc.data();
          cachedMessages.push(data);
        });

        renderMessages(cachedMessages);

        const n = snapshot.size;
        if (!windowOpen && prevCount >= 0 && n > prevCount) {
          const diff = n - prevCount;
          unreadCount += diff;
          const badge     = document.getElementById('lc-badge');
          const badgeChat = document.getElementById('lc-badge-chat');
          if (badge)     { badge.textContent = unreadCount; badge.classList.remove('lc-hidden'); }
          if (badgeChat) { badgeChat.textContent = unreadCount; badgeChat.classList.remove('lc-hidden'); }
          startBlink();
        }
        prevCount = n;
      }, err => {
        console.warn('[LuviaChat] messages snapshot error:', err);
      });
  }

  function stopMessages() {
    if (messagesUnsub) {
      messagesUnsub();
      messagesUnsub = null;
    }
  }

  /* ── Suscripción usuarios online con filtro de inactividad ───── */
  function startUsers() {
    if (usersUnsub) {
      usersUnsub();
      usersUnsub = null;
    }

    usersUnsub = db.collection('online-users')
      .where('online', '==', true)
      .onSnapshot(snapshot => {
        const now = Date.now();
        const activeUsers = [];

        snapshot.forEach(d => {
          const u = d.data();
          let isRecent = true;
          if (u.lastSeen) {
            const seenMs = u.lastSeen.toDate ? u.lastSeen.toDate().getTime() : (u.lastSeen.seconds ? u.lastSeen.seconds * 1000 : 0);
            // Si no emitió heartbeat en más de 2.5 minutos, considerarlo offline
            if (seenMs && (now - seenMs > 150000)) {
              isRecent = false;
            }
          }
          if (isRecent) {
            activeUsers.push(u);
          }
        });

        const num         = document.getElementById('lc-online-num');
        const sidebarNum  = document.getElementById('lc-sidebar-count');
        const heroNum     = document.getElementById('hero-online-num');
        if (num)        num.textContent        = activeUsers.length;
        if (sidebarNum) sidebarNum.textContent = activeUsers.length;
        if (heroNum)    heroNum.textContent    = activeUsers.length;

        const list = document.getElementById('lc-users-list');
        if (!list) return;
        if (!activeUsers.length) {
          list.innerHTML = '<div class="lc-users-empty">Sin usuarios conectados</div>';
          return;
        }
        list.innerHTML = '';
        activeUsers.forEach(u => {
          const el = document.createElement('div');
          el.className = 'lc-user-item';
          el.innerHTML = `
            <div class="lc-user-av-wrap">
              <img src="${photo(u.photoURL)}" alt="" onerror="this.src='${FALLBACK_AVG}'">
              <span class="lc-online-dot"></span>
            </div>
            <span class="lc-user-label">${esc(u.displayName || 'Usuario')}</span>`;
          list.appendChild(el);
        });
      }, err => {
        console.warn('[LuviaChat] users snapshot warning:', err);
      });
  }

  const ADMIN_EMAILS = ['myluvia.gg@gmail.com'];

  /* ── Enviar mensaje & Comandos Admin ────────────────────────── */
  async function sendMessage() {
    if (isSending) return;

    const user = (auth && auth.currentUser) || currentUser;
    if (!user) {
      alert('Debes iniciar sesión con Google para enviar mensajes.');
      return;
    }

    const input = document.getElementById('lc-input');
    const btn   = document.getElementById('lc-btn-send');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    // Comando de Administrador para Limpiar Chat: /clear o /limpiar
    if (text.toLowerCase() === '/clear' || text.toLowerCase() === '/limpiar') {
      const userEmail = (user.email || '').toLowerCase();
      if (!ADMIN_EMAILS.includes(userEmail)) {
        alert('Comando reservado para el Administrador del sitio.');
        input.value = '';
        return;
      }

      if (!confirm('¿Deseas vaciar y borrar todos los mensajes del chat? Esta acción no se puede deshacer.')) {
        return;
      }

      isSending = true;
      input.value = '';
      if (btn) btn.disabled = true;

      try {
        const snap = await db.collection('chat-messages').get();
        const batch = db.batch();
        snap.forEach(doc => {
          batch.delete(doc.ref);
        });
        await batch.commit();

        // Mensaje de sistema informativo tras la purga
        await db.collection('chat-messages').add({
          uid:         'system',
          displayName: '🛡️ Moderación',
          photoURL:    '',
          text:        'El chat ha sido vaciado por el administrador.',
          timestamp:   firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.error('[LuviaChat] error al limpiar chat:', err);
        alert('Error al vaciar chat: ' + err.message);
      } finally {
        isSending = false;
        if (btn) btn.disabled = false;
        setTimeout(() => input.focus(), 50);
      }
      return;
    }

    isSending = true;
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
      alert('Error al enviar el mensaje: ' + (e.message || 'Verifica tu conexión'));
    } finally {
      isSending = false;
      if (btn) btn.disabled = false;
      setTimeout(() => input.focus(), 50);
    }
  }

  /* ── Presencia y Heartbeat ──────────────────────────────────── */
  async function setOnline(user) {
    if (!user) return;
    try {
      await db.collection('online-users').doc(user.uid).set({
        uid:         user.uid,
        displayName: user.displayName || 'Usuario',
        photoURL:    user.photoURL    || '',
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
      db.collection('online-users').doc(uid).update({ online: false }).catch(() => {});
    } catch (e) {}
  }

  /* ── Auth UI ────────────────────────────────────────────────── */
  function updateAuthUI(user) {
    const userArea  = document.getElementById('lc-user-area');
    const inputWrap = document.getElementById('lc-input-wrap');
    const loginWrap = document.getElementById('lc-login-wrap');

    if (user) {
      const first = esc((user.displayName || 'Usuario').split(' ')[0]);
      if (userArea) userArea.innerHTML = `
        <img class="lc-bar-av" src="${photo(user.photoURL)}" alt="" onerror="this.src='${FALLBACK_AVG}'">
        <span class="lc-bar-name">${first}</span>
        <button class="lc-logout-btn" id="lc-logout-btn" title="Cerrar sesión">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        </button>`;
      document.getElementById('lc-logout-btn')?.addEventListener('click', doLogout);
      inputWrap?.classList.remove('lc-hidden');
      loginWrap?.classList.add('lc-hidden');
    } else {
      if (userArea) userArea.innerHTML = '';
      inputWrap?.classList.add('lc-hidden');
      loginWrap?.classList.remove('lc-hidden');
    }
  }

  /* ── Login / Logout ─────────────────────────────────────────── */
  async function doLogin() {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await auth.signInWithPopup(provider);
    } catch (e) {
      if (e.code !== 'auth/popup-closed-by-user') {
        console.error('[LuviaChat] login error:', e);
        alert('Error al autenticar: ' + e.message);
      }
    }
  }

  async function doLogout() {
    const u = auth.currentUser || currentUser;
    if (u) setOffline(u.uid);
    if (presenceTimer) clearInterval(presenceTimer);
    try { await auth.signOut(); } catch (e) {}
  }

  /* ── Notificación título ────────────────────────────────────── */
  function startBlink() {
    if (blinkTimer) return;
    let t = true;
    blinkTimer = setInterval(() => {
      document.title = t ? `(${unreadCount}) 💬 Nuevo msg` : originalTitle;
      t = !t;
    }, 900);
  }

  function stopBlink() {
    if (blinkTimer) { clearInterval(blinkTimer); blinkTimer = null; }
    document.title = originalTitle;
  }

  /* ── Abrir / Cerrar ventana ─────────────────────────────────── */
  function openWindow() {
    const win = document.getElementById('lc-window');
    if (!win) return;
    win.classList.remove('lc-hidden');
    windowOpen = true;

    unreadCount = 0;
    const badge     = document.getElementById('lc-badge');
    const badgeChat = document.getElementById('lc-badge-chat');
    if (badge)     { badge.textContent = '0'; badge.classList.add('lc-hidden'); }
    if (badgeChat) { badgeChat.textContent = '0'; badgeChat.classList.add('lc-hidden'); }
    stopBlink();

    currentUser = (auth && auth.currentUser) ? auth.currentUser : currentUser;
    updateAuthUI(currentUser);

    // Asegurar suscripciones activas
    startMessages();
    renderMessages(cachedMessages);

    scrollToBottom();
    if (currentUser) {
      setTimeout(() => document.getElementById('lc-input')?.focus(), 100);
    }
  }

  function closeWindow() {
    document.getElementById('lc-window')?.classList.add('lc-hidden');
    windowOpen = false;
  }

  /* ── Emojis estilo WhatsApp ────────────────────────────────── */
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
    if (!input) return;
    const start = input.selectionStart || input.value.length;
    const end   = input.selectionEnd || input.value.length;
    const val   = input.value;
    input.value = val.substring(0, start) + emoji + val.substring(end);
    input.selectionStart = input.selectionEnd = start + emoji.length;
    input.focus();
  }

  /* ── Eventos ────────────────────────────────────────────────── */
  function initEvents() {
    document.getElementById('lc-bar-toggle')?.addEventListener('click', () => {
      windowOpen ? closeWindow() : openWindow();
    });

    document.getElementById('lc-btn-close')?.addEventListener('click', closeWindow);
    document.getElementById('lc-btn-min')?.addEventListener('click', closeWindow);

    // Sidebar lateral de conectados estilo Facebook
    const sidebar = document.getElementById('lc-users-sidebar');
    document.getElementById('lc-sidebar-toggle')?.addEventListener('click', () => {
      sidebar?.classList.toggle('lc-hidden');
    });
    // Botón interactivo EN LÍNEA en el Hero/Avatar
    document.getElementById('hero-online-btn')?.addEventListener('click', () => {
      sidebar?.classList.remove('lc-hidden');
    });
    document.getElementById('lc-sidebar-close')?.addEventListener('click', () => {
      sidebar?.classList.add('lc-hidden');
    });

    // Toggle panel de Emojis WhatsApp
    const emojiBtn    = document.getElementById('lc-btn-emoji');
    const emojiPicker = document.getElementById('lc-emoji-picker');
    emojiBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = emojiPicker?.classList.toggle('lc-hidden');
      if (!isHidden) {
        renderEmojis('caras');
      }
    });

    // Pestañas de categorías de emojis
    document.querySelectorAll('.lc-emoji-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        document.querySelectorAll('.lc-emoji-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderEmojis(tab.dataset.cat);
      });
    });

    // Cerrar emoji picker al hacer clic afuera
    document.addEventListener('click', (e) => {
      if (emojiPicker && !emojiPicker.contains(e.target) && e.target !== emojiBtn && !emojiBtn?.contains(e.target)) {
        emojiPicker.classList.add('lc-hidden');
      }
    });

    document.getElementById('lc-btn-login')?.addEventListener('click', doLogin);

    document.getElementById('lc-btn-send')?.addEventListener('click', sendMessage);
    document.getElementById('lc-input')?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });
  }

  /* ── Auth state ─────────────────────────────────────────────── */
  function initAuth() {
    auth.onAuthStateChanged(async user => {
      currentUser = user;
      updateAuthUI(user);

      if (user) {
        await setOnline(user);
      } else {
        if (presenceTimer) clearInterval(presenceTimer);
      }

      // Re-renderizar mensajes si ya estaban cargados para colorear correctamente mis mensajes
      renderMessages(cachedMessages);
      // Reiniciar startUsers para asegurar permisos y datos actualizados
      startUsers();
    });
  }

  /* ── Init ───────────────────────────────────────────────────── */
  async function init() {
    loadCSS();
    await loadFirebase();
    injectHTML();
    initEvents();
    initAuth();
    startMessages();
    startUsers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
