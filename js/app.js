/* =====================================================================
   APP.JS — Main Application Logic, State, Events, CFG Generation
   ===================================================================== */

// ================================================================
// STATE
// ================================================================
// Debounce timer for generateAndPreview
let _previewDebounceTimer = null;

const APP = {
  state: {
    platform: 'steam',
    activeModule: 'identity',
    activeTool: 'modules',
    // Module data: { enabled, vars }
    modules: {},
    // Keybinds: { KEY: 'command' }
    keybinds: { ...DEFAULT_KEYBINDS },
    // Buy bind slots
    buyBinds: JSON.parse(JSON.stringify(DEFAULT_BUY_BINDS)),
    // Aliases: { alias_id: { enabled, ...config } }
    aliases: {},
    // Filename
    filename: 'config',
    // Crosshair background
    crosshairBg: 'dark',
    // Active game
    game: 'cs16',
  },

  // ── Save full state to localStorage ──
  persistState() {
    try {
      const snapshot = {
        platform: this.state.platform,
        game: this.state.game || 'cs16',
        activeModule: this.state.activeModule,
        modules: this.state.modules,
        keybinds: this.state.keybinds,
        buyBinds: this.state.buyBinds,
        aliases: this.state.aliases,
        filename: this.state.filename,
        crosshairBg: this.state.crosshairBg,
      };
      localStorage.setItem('cs_cfg_state', JSON.stringify(snapshot));
    } catch(e) {}
  },

  // ── Restore full state from localStorage ──
  restoreState() {
    try {
      const raw = localStorage.getItem('cs_cfg_state');
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return false;
      if (saved.platform)    this.state.platform    = saved.platform;
      if (saved.game)        this.state.game        = saved.game;
      if (saved.activeModule)this.state.activeModule= saved.activeModule;
      if (saved.modules)     this.state.modules     = saved.modules;
      if (saved.keybinds)    this.state.keybinds    = saved.keybinds;
      if (saved.buyBinds)    this.state.buyBinds    = saved.buyBinds;
      if (saved.aliases)     this.state.aliases     = saved.aliases;
      if (saved.filename)    this.state.filename    = saved.filename;
      if (saved.crosshairBg) this.state.crosshairBg = saved.crosshairBg;
      return true;
    } catch(e) { return false; }
  },

  init() {
    this.initParticles();

    // Restore persisted state FIRST, then init missing defaults
    const hadSavedState = this.restoreState();
    this.initModuleState();

    this.initKeyCaptureListeners();
    this.renderSidebar();
    this.renderAllModules();
    this.attachEvents();
    this.renderUserPresets();

    // Set dynamic copyright year
    const yearEl = document.getElementById('current-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // Set theme on load
    const savedTheme = localStorage.getItem('cs_cfg_theme') || 'default';
    this.setTheme(savedTheme);

    // Sync UI with restored state (game + platform)
    if (hadSavedState) {
      const game = this.state.game || 'cs16';
      document.querySelectorAll('.game-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.game === game));
      const logoSub = document.getElementById('logo-sub');
      if (logoSub) {
        const names = {
          cs15: 'Counter-Strike 1.5',
          cs16: 'Counter-Strike 1.6',
          cscz: 'Condition Zero',
          hl: 'Half-Life',
          sven: 'Sven Co-op',
          css: 'Counter-Strike: Source',
          cs2: 'Counter-Strike 2'
        };
        logoSub.textContent = names[game] || 'Counter-Strike 1.6';
      }
      const fnInput = document.getElementById('filename-input');
      if (fnInput) fnInput.value = this.state.filename || 'config';
    }


    // Initialize resizable splitter
    this.initSplitter();

    // Restore saved layout configurations
    const isVertical = localStorage.getItem('cs_cfg_layout_vertical') === 'true';
    if (isVertical) {
      const workspace = document.getElementById('main-workspace');
      if (workspace) workspace.classList.add('layout-vertical');
      const btn = document.getElementById('btn-toggle-orientation');
      if (btn) btn.classList.add('active');
      const savedHeight = localStorage.getItem('cs_cfg_preview_h') || '300px';
      const preview = document.getElementById('preview-panel');
      if (preview) {
        preview.style.height = savedHeight;
        preview.style.width = '100%';
        preview.style.flex = 'none';
      }
    } else {
      const savedWidth = localStorage.getItem('cs_cfg_preview_w');
      if (savedWidth) {
        const preview = document.getElementById('preview-panel');
        if (preview) {
          preview.style.width = savedWidth;
          preview.style.flex = 'none';
        }
      }
    }
    const isSwapped = localStorage.getItem('cs_cfg_layout_swapped') === 'true';
    if (isSwapped) {
      const workspace = document.getElementById('main-workspace');
      if (workspace) workspace.classList.add('layout-swapped');
    }
    const isOptionsCollapsed = localStorage.getItem('cs_cfg_options_collapsed') === 'true';
    if (isOptionsCollapsed) {
      const workspace = document.getElementById('main-workspace');
      if (workspace) workspace.classList.add('options-collapsed');
      const btn = document.getElementById('btn-toggle-options');
      if (btn) btn.classList.add('active');
    }
    const isPreviewCollapsed = localStorage.getItem('cs_cfg_preview_collapsed') === 'true';
    if (isPreviewCollapsed) {
      const workspace = document.getElementById('main-workspace');
      if (workspace) workspace.classList.add('preview-collapsed');
      const btn = document.getElementById('btn-toggle-preview');
      if (btn) btn.classList.add('active');
    }

    // Mobile sidebar toggle
    this.initMobileSidebar();

    // Select tool from URL (?tool=graffiti or #graffiti) or default on boot
    const urlTool = new URLSearchParams(window.location.search).get('tool') || window.location.hash.replace(/^#/, '');
    const validTools = ['modules', 'optimizer', 'graffiti', 'gui', 'sounds', 'gif'];
    const initialTool = validTools.includes(urlTool) ? urlTool : (this.state.activeTool || 'modules');
    this.selectTool(initialTool);

    this.generateAndPreview();
    this.initCrosshairCanvas();
    this.attachGuiEvents();
    setTimeout(() => this.animatePanelsIn(), 100);

    if (hadSavedState) showToast('Sesión anterior restaurada ✓', 'success');
  },

  // ── Key capture listener setup ──
  initKeyCaptureListeners() {
    window.addEventListener('keydown', (e) => {
      if (!isListeningForKey) return;
      e.preventDefault();
      e.stopPropagation();
      const csKey = mapBrowserKeyToCS(e);
      if (csKey) handleCapturedKey(csKey);
    }, true);

    window.addEventListener('mousedown', (e) => {
      if (!isListeningForKey) return;
      const box = document.getElementById('key-listener');
      if (box && box.contains(e.target) && !box.classList.contains('active')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const mouseButtons = { 0: 'MOUSE1', 1: 'MOUSE3', 2: 'MOUSE2', 3: 'MOUSE4', 4: 'MOUSE5' };
      const csKey = mouseButtons[e.button];
      if (csKey) handleCapturedKey(csKey);
    }, true);

    window.addEventListener('wheel', (e) => {
      if (!isListeningForKey) return;
      e.preventDefault();
      e.stopPropagation();
      const csKey = e.deltaY > 0 ? 'MWHEELDOWN' : 'MWHEELUP';
      handleCapturedKey(csKey);
    }, true);
  },

  // ── Initialize module state from defaults ──
  initModuleState() {
    for (const mod of MODULES_CONFIG) {
      if (!this.state.modules[mod.id]) {
        const isCore = mod.id === 'keybinds' || mod.id === 'buymenu';
        this.state.modules[mod.id] = { enabled: isCore, vars: {} };
      }
    }
    // Init aliases
    for (const alias of PREDEFINED_ALIASES) {
      if (!this.state.aliases[alias.id]) {
        this.state.aliases[alias.id] = { enabled: false, ...alias };
      }
    }
  },

  // ── Render Sidebar Navigation ──
  renderSidebar() {
    const nav = document.getElementById('module-nav');
    nav.innerHTML = MODULES_CONFIG.map(mod => {
      const enabled  = this.state.modules[mod.id]?.enabled;
      const isActive = this.state.activeModule === mod.id;
      return `<li class="module-nav-item">
        <button class="module-nav-btn ${isActive ? 'active' : ''}"
          id="nav-${mod.id}"
          onclick="APP.scrollToModule('${mod.id}')">
          <span class="nav-icon">${mod.icon}</span>
          <span class="nav-label">${mod.label}</span>
          ${enabled ? `<span class="nav-enabled-badge">ON</span>` : ''}
        </button>
      </li>`;
    }).join('');
  },

  // ── Render ALL module panels ──
  renderAllModules() {
    const container = document.getElementById('module-panels');
    if (!container) return;
    const html = MODULES_CONFIG.map(mod => this.renderModulePanel(mod)).join('');
    container.innerHTML = html;
    this.refreshCrosshairPreview();
  },

  // ── Render a single module panel ──
  renderModulePanel(mod) {
    const modState = this.state.modules[mod.id] || {};
    const enabled  = modState.enabled ?? false;
    const isActive = this.state.activeModule === mod.id;

    // Pick accent color
    const iconStyle = `background:${mod.color}22;color:${mod.color};`;
    const activeGlow = isActive ? `box-shadow:0 0 0 1px ${mod.color}33;` : '';
    // Panel is open if it's the active module
    const isOpen = isActive;

    // Build enable toggle
    const toggleHtml = `
      <div class="module-enable-toggle" onclick="event.stopPropagation()">
        <span class="module-enable-label">${enabled ? '<span style="color:var(--accent)">Incluido</span>' : 'No incluido'}</span>
        <label class="toggle">
          <input type="checkbox" ${enabled ? 'checked' : ''}
            onchange="APP.toggleModule('${mod.id}',this.checked)">
          <span class="toggle-track"></span>
        </label>
      </div>`;

    // Build body content
    let bodyContent = '';
    if (mod.special === 'keyboard') {
      bodyContent = renderKeyboardModule(this.state);
    } else if (mod.special === 'buymenu') {
      bodyContent = renderBuyMenuModule(this.state);
    } else if (mod.special === 'aliases') {
      bodyContent = renderAliasesModule(this.state);
    } else if (mod.special === 'crosshair') {
      bodyContent = renderCrosshairPreview(this.state) + renderCvarModule(mod, this.state);
    } else if (mod.sections) {
      bodyContent = renderCvarModule(mod, this.state);
    }

    return `
      <div class="module-panel ${isActive ? 'active-module' : ''}" id="panel-${mod.id}" style="${activeGlow}">
        <div class="panel-header ${isOpen ? 'open' : ''}" id="header-${mod.id}"
          onclick="APP.togglePanelOpen('${mod.id}')">
          <div class="panel-icon" style="${iconStyle}">${mod.icon}</div>
          <div class="panel-title-wrap">
            <div class="panel-title">${mod.label}</div>
            <div class="panel-subtitle">${mod.subtitle}</div>
          </div>
          <div class="panel-toggle" onclick="event.stopPropagation()">${toggleHtml}</div>
          <svg class="panel-chevron" viewBox="0 0 20 20" fill="none">
            <path d="M5 7.5l5 5 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div class="panel-body ${isOpen ? 'open' : ''}" id="body-${mod.id}">
          ${bodyContent}
        </div>
      </div>`;
  },

  // ── Toggle module panel open/close (animación fluida con scrollHeight real) ──
  togglePanelOpen(modId) {
    const header = document.getElementById(`header-${modId}`);
    const body   = document.getElementById(`body-${modId}`);
    if (!header || !body) return;
    const isOpen = header.classList.contains('open');

    if (!isOpen) {
      // ABRIR: activar la clase para que el DOM genere el contenido, luego medir
      body.classList.add('open');
      const targetH = body.scrollHeight;
      body.style.maxHeight = '0px';
      body.style.overflow  = 'hidden';
      body.style.paddingTop    = '0';
      body.style.paddingBottom = '0';
      // doble rAF: garantiza que el browser registra el estado base antes de animar
      requestAnimationFrame(() => requestAnimationFrame(() => {
        body.style.transition    = 'max-height 340ms cubic-bezier(0.4,0,0.2,1), padding-top 240ms ease, padding-bottom 240ms ease';
        body.style.maxHeight     = targetH + 'px';
        body.style.paddingTop    = '';
        body.style.paddingBottom = '';
        const onEnd = (e) => {
          if (e.propertyName !== 'max-height') return;
          // Limpiar estilos inline para que el contenido pueda cambiar de tamaño después
          body.style.maxHeight  = '';
          body.style.overflow   = '';
          body.style.transition = '';
          body.removeEventListener('transitionend', onEnd);
        };
        body.addEventListener('transitionend', onEnd);
      }));
    } else {
      // CERRAR: fijar la altura actual antes de animar a 0
      body.style.overflow   = 'hidden';
      body.style.maxHeight  = body.scrollHeight + 'px';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        body.style.transition    = 'max-height 280ms cubic-bezier(0.4,0,0.2,1), padding-top 200ms ease, padding-bottom 200ms ease';
        body.style.maxHeight     = '0px';
        body.style.paddingTop    = '0';
        body.style.paddingBottom = '0';
        const onEnd = (e) => {
          if (e.propertyName !== 'max-height') return;
          body.classList.remove('open');
          body.style.maxHeight     = '';
          body.style.overflow      = '';
          body.style.transition    = '';
          body.style.paddingTop    = '';
          body.style.paddingBottom = '';
          body.removeEventListener('transitionend', onEnd);
        };
        body.addEventListener('transitionend', onEnd);
      }));
    }

    header.classList.toggle('open', !isOpen);
    this.state.activeModule = modId;
    this.updateNavActive(modId);
  },

  // ── Enable/disable a module in the CFG ──
  toggleModule(modId, enabled) {
    if (!this.state.modules[modId]) this.state.modules[modId] = { vars: {} };
    this.state.modules[modId].enabled = enabled;
    // Update nav badge
    const navBtn = document.getElementById(`nav-${modId}`);
    if (navBtn) {
      const badge = navBtn.querySelector('.nav-enabled-badge');
      if (enabled && !badge) {
        navBtn.insertAdjacentHTML('beforeend', '<span class="nav-enabled-badge">ON</span>');
      } else if (!enabled && badge) {
        badge.remove();
      }
    }
    // Update panel header label and checkbox
    const header = document.getElementById(`header-${modId}`);
    if (header) {
      const label = header.querySelector('.module-enable-label');
      if (label) label.innerHTML = enabled
        ? '<span style="color:var(--accent)">Incluido</span>'
        : 'No incluido';
      const checkbox = header.querySelector('input[type="checkbox"]');
      if (checkbox) checkbox.checked = enabled;
    }
    this.generateAndPreview();
  },

  // ── Set a cvar value ──
  setCvar(modId, cvarKey, value) {
    if (!this.state.modules[modId]) this.state.modules[modId] = { enabled: false, vars: {} };
    this.state.modules[modId].vars[cvarKey] = value;
    
    // Highlight suggestion buttons matching this value
    this.updatePresetActiveStates(modId, cvarKey, value);

    // Reset preset select to custom state
    this.dirtyPreset();

    // Automatically enable the module if it's not enabled yet
    if (!this.state.modules[modId].enabled) {
      this.toggleModule(modId, true);
    } else {
      this.generateAndPreview();
    }
  },

  updatePresetActiveStates(modId, cvarKey, value) {
    const rowId = `row-${modId}-${cvarKey.replace(/[\s.]/g,'_')}`;
    const row = document.getElementById(rowId);
    if (!row) return;
    row.querySelectorAll('.action-btn').forEach(btn => {
      const isPresetActive = String(btn.dataset.presetVal) === String(value);
      btn.classList.toggle('selected', isPresetActive);
    });
  },

  dirtyPreset() {
    const presetSelect = document.getElementById('preset-select');
    if (presetSelect) presetSelect.value = '';
  },

  // ── Update nav active state ──
  updateNavActive(modId) {
    document.querySelectorAll('.module-nav-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById(`nav-${modId}`);
    if (btn) btn.classList.add('active');
  },

  // ── Scroll to module panel ──
  scrollToModule(modId) {
    const panel = document.getElementById(`panel-${modId}`);
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Also open it if closed
      const body = document.getElementById(`body-${modId}`);
      if (!body.classList.contains('open')) this.togglePanelOpen(modId);
    }
    this.state.activeModule = modId;
    this.updateNavActive(modId);
  },

  // ── Load a preset ──
  loadPreset(presetKey) {
    if (!presetKey || presetKey === '') return;
    const preset = PRESETS[presetKey];
    if (!preset) return;

    if (presetKey === 'blank') {
      this.state.modules = {};
      this.state.keybinds = {};
      this.state.buyBinds = [];
      this.state.aliases  = {};
      this.initModuleState();
      
      // Reset filename to config
      this.state.filename = 'config';
      const fnInput = document.getElementById('filename-input');
      if (fnInput) fnInput.value = 'config';
      this.updateInstallPath();
    } else {
      // Reset all modules
      for (const mod of MODULES_CONFIG) {
        const isCore = mod.id === 'keybinds' || mod.id === 'buymenu';
        this.state.modules[mod.id] = { enabled: isCore, vars: {} };
      }
      this.state.aliases = {};
      this.initModuleState();
      // Apply preset
      for (const [modId, modData] of Object.entries(preset.modules || {})) {
        this.state.modules[modId] = {
          enabled: modData.enabled ?? true,
          vars: { ...(modData.vars || {}) },
        };
      }
      // Reset to default binds
      this.state.keybinds = { ...DEFAULT_KEYBINDS };
      this.state.buyBinds = JSON.parse(JSON.stringify(DEFAULT_BUY_BINDS));

      // Update filename to match preset key
      this.state.filename = presetKey;
      const fnInput = document.getElementById('filename-input');
      if (fnInput) fnInput.value = presetKey;
      this.updateInstallPath();
    }

    this.renderAllModules();
    this.renderSidebar();
    this.generateAndPreview();
    showToast(`Preset "${preset.label}" cargado`, 'success');
    
    // Maintain the active preset selection
    const presetSelect = document.getElementById('preset-select');
    if (presetSelect) presetSelect.value = presetKey;
  },

  // ── Generate CFG text ──
  generateCFG() {
    const lines = [];
    const p = this.state.platform;
    const addComment = (txt) => lines.push(`// ${txt}`);
    const addLine    = (txt) => lines.push(txt);
    const addBlank   = ()    => lines.push('');
    const addSection = (title) => {
      addBlank();
      addLine(`// ${'─'.repeat(50)}`);
      addLine(`// ${title}`);
      addLine(`// ${'─'.repeat(50)}`);
    };

    addLine(`//   _       _    _  _      _  _____   _____  `);
    addLine(`//  | |     | |  | || |    | ||_   _| /  _  \\ `);
    addLine(`//  | |     | |  | | \\ \\  / /   | |   | |_| | `);
    addLine(`//  | |___  | |__| |  \\ \\/ /   _| |_  |  _  | `);
    addLine(`//  |_____| \\____/     \\__/   |_____| |_| |_|`);
    addLine(`//  ================================================================`);
    addLine(`//  Configuración personalizada por LUVIA`);
    addLine(`//  Sitio Oficial: https://luviagg.github.io`);
    addLine(`//  `);
    addLine(`//  Plataforma: ${p === 'steam' ? 'Steam' : 'No-Steam'}`);
    addLine(`//  Fecha: ${new Date().toLocaleDateString('es-AR', { day:'2-digit', month:'2-digit', year:'numeric' })}`);
    addLine(`//  ================================================================`);

    let game = this.state.game || 'cs16';
    if (game === 'hl' || game === 'sven') game = 'cs16';

    for (const mod of MODULES_CONFIG) {
      const modState = this.state.modules[mod.id] || {};
      if (!modState.enabled) continue;

      // Skip special modules here (handled separately)
      if (mod.special === 'keyboard') continue;
      if (mod.special === 'buymenu') continue;
      if (mod.special === 'aliases') continue;

      const visibleSections = (mod.sections || []).filter(section => {
        if (section.games && !section.games.includes(game)) return false;
        return true;
      });
      if (visibleSections.length === 0) continue;

      addSection(mod.label.toUpperCase() + ' — ' + mod.subtitle);
      const vars = modState.vars || {};

      for (const section of visibleSections) {
        for (const varDef of section.vars) {
          if (varDef.games && !varDef.games.includes(game)) continue;
          // Skip steam-only vars on nosteam
          if (varDef.steamOnly && p === 'nosteam') continue;
          if (varDef.nosteamOnly && p === 'steam') continue;

          const val = vars[varDef.cvar] ?? varDef.default;
          if (val === '' || val === null || val === undefined) continue;

          // Format value
          const formatted = String(val);
          const cvarCmd = varDef.cvar.split(' ')[0];
          const rest    = varDef.cvar.split(' ').slice(1).join(' ');

          addLine(`${cvarCmd}${rest ? ' ' + rest : ''} "${formatted}"`);
        }
      }
    }

    // Keybinds module
    const keybindsModState = this.state.modules['keybinds'] || {};
    const buyModState = this.state.modules['buymenu'] || {};
    const buyKeys = buyModState.enabled ? this.state.buyBinds.map(b => b.key.toUpperCase()) : [];

    if (keybindsModState.enabled) {
      addSection('KEYBINDS');
      for (const [key, cmd] of Object.entries(this.state.keybinds)) {
        if (!cmd) continue;
        if (buyKeys.includes(key.toUpperCase())) continue; // Skip: written under COMPRA RÁPIDA
        if (cmd.startsWith('un')) {
          addLine(`${cmd} "${key}"`);
        } else {
          addLine(`bind "${key}" "${cmd}"`);
        }
      }
    }

    // Buy binds module
    if (buyModState.enabled && this.state.buyBinds.length > 0) {
      addSection('COMPRA RÁPIDA');
      for (const slot of this.state.buyBinds) {
        if (!slot.key || slot.items.length === 0) continue;
        const itemsCmd = slot.items.join('; ');
        const extraCmd = slot.extra ? `; ${slot.extra}` : '';
        const cmd = itemsCmd + extraCmd;
        addLine(`// ${slot.label}`);
        addLine(`bind "${slot.key}" "${cmd}"`);
      }
    }

    // Aliases module
    const aliasModState = this.state.modules['aliases'] || {};
    if (aliasModState.enabled) {
      addSection('ALIASES Y SCRIPTS');
      for (const aliasDef of PREDEFINED_ALIASES) {
        const saved = this.state.aliases[aliasDef.id] || {};
        const merged = { ...aliasDef, ...saved };
        if (!merged.enabled) continue;
        const generated = aliasDef.generate(merged);
        if (generated.length === 0) continue;
        addLine(`// --- ${aliasDef.label} ---`);
        for (const l of generated) addLine(l);
        addBlank();
      }
    }

    addBlank();
    return lines;
  },

  // ── Generate and update preview (debounced 150ms) ──
  generateAndPreview() {
    clearTimeout(_previewDebounceTimer);
    _previewDebounceTimer = setTimeout(() => {
      const lines = this.generateCFG();
      const raw   = lines.join('\n');
      const canvas = document.getElementById('cfg-preview-canvas');
      if (canvas) {
        this.drawCFGToCanvas(canvas, lines);
      }

      const statLines = document.getElementById('stat-lines');
      if (statLines) statLines.textContent = `${lines.length} líneas`;

      // Scan for tandem config dependencies
      const tandemWarning = document.getElementById('tandem-warning');
      const tandemName    = document.getElementById('tandem-cfg-name');
      if (tandemWarning && tandemName) {
        const tandemFile = scanForTandemConfigs(raw);
        if (tandemFile) {
          tandemWarning.classList.remove('hidden');
          tandemName.textContent = tandemFile;
        } else {
          tandemWarning.classList.add('hidden');
        }
      }

      // Persist state after every change
      this.persistState();

      // Update install path
      this.updateInstallPath();
    }, 150);
  },

  updateInstallPath() {
    const p = this.state.platform;
    const game = this.state.game || 'cs16';
    const pathEl = document.getElementById('install-path');
    const cmdEl  = document.getElementById('exec-cmd');
    const fname  = this.state.filename || 'config';

    if (pathEl) {
      if (game === 'cs15') {
        pathEl.innerHTML = `<span class="path-label">Ruta CS 1.5 WON:</span><code>Sierra/Half-Life/cstrike/</code>`;
      } else if (game === 'cscz') {
        if (p === 'steam') {
          pathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Half-Life/czero/</code>`;
        } else {
          pathEl.innerHTML = `<span class="path-label">No-Steam:</span><code>Condition Zero/czero/</code>`;
        }
      } else if (game === 'hl') {
        pathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Half-Life/valve/</code>`;
      } else if (game === 'sven') {
        pathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Sven Co-op/svencoop/</code>`;
      } else if (game === 'css') {
        pathEl.innerHTML = `<span class="path-label">CS:S Path:</span><code>Steam/steamapps/common/Counter-Strike Source/cstrike/cfg/</code>`;
      } else if (game === 'cs2') {
        pathEl.innerHTML = `<span class="path-label">CS2 Path:</span><code>Steam/steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg/</code>`;
      } else {
        if (p === 'steam') {
          pathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Half-Life/cstrike/</code>`;
        } else {
          pathEl.innerHTML = `<span class="path-label">No-Steam:</span><code>counter-strike/cstrike/</code> o <code>valve/cstrike/</code>`;
        }
      }
    }

    // Update spray install paths
    const sprayPathEl = document.getElementById('spray-install-path');
    if (sprayPathEl) {
      if (game === 'cs15') {
        sprayPathEl.innerHTML = `<span class="path-label">Ruta CS 1.5 WON:</span><code>Sierra/Half-Life/cstrike/</code>`;
      } else if (game === 'cscz') {
        if (p === 'steam') {
          sprayPathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Half-Life/czero/</code>`;
        } else {
          sprayPathEl.innerHTML = `<span class="path-label">No-Steam:</span><code>Condition Zero/czero/</code>`;
        }
      } else if (game === 'hl') {
        sprayPathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Half-Life/valve/</code>`;
      } else if (game === 'sven') {
        sprayPathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Sven Co-op/svencoop/</code>`;
      } else if (game === 'css') {
        sprayPathEl.innerHTML = `<span class="path-label">CS:S Path:</span><code>Steam/steamapps/common/Counter-Strike Source/cstrike/</code>`;
      } else if (game === 'cs2') {
        sprayPathEl.innerHTML = `<span class="path-label">CS2:</span><code>No compatible con sprays personalizados</code>`;
      } else {
        if (p === 'steam') {
          sprayPathEl.innerHTML = `<span class="path-label">Steam:</span><code>Steam/steamapps/common/Half-Life/cstrike/</code>`;
        } else {
          sprayPathEl.innerHTML = `<span class="path-label">No-Steam:</span><code>counter-strike/cstrike/</code> o <code>valve/cstrike/</code>`;
        }
      }
    }

    if (cmdEl) cmdEl.textContent = `exec ${fname}.cfg`;
  },

  // ── Download CFG ──
  downloadCFG() {
    const lines = this.generateCFG();
    const raw   = lines.join('\r\n');
    const fname = (this.state.filename || 'config') + '.cfg';
    const blob  = new Blob([raw], { type: 'text/plain;charset=utf-8' });
    const url   = URL.createObjectURL(blob);
    const a     = document.createElement('a');
    a.href = url; a.download = fname;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`✅ Descargado: ${fname}`, 'success');
  },

  // ── Copy CFG to clipboard ──
  copyCFG() {
    const lines = this.generateCFG();
    const raw   = lines.join('\n');
    navigator.clipboard.writeText(raw).then(() => {
      showToast('📋 CFG copiado al portapapeles', 'success');
    }).catch(() => {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = raw; document.body.appendChild(ta);
      ta.select(); document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('📋 CFG copiado al portapapeles', 'success');
    });
  },

  // ── Switch platform ──
  setPlatform(platform) {
    this.state.platform = platform;

    this.updateInstallPath();
    // Re-render modules to show/hide platform-specific cvars
    this.renderAllModules();
    this.generateAndPreview();
    showToast(`Plataforma: ${platform === 'steam' ? '🎮 Steam' : '💀 No-Steam'}`, 'info');
  },

  // ── Import CFG ──
  importCFG(text) {
    const lines = text.split('\n');
    let imported = 0;
    
    // Clear and reset state on import to match the imported file
    this.state.buyBinds = [];
    this.state.keybinds = {};
    
    // Get all valid buy items from data
    const buyItemsList = [];
    for (const cat of Object.values(BUY_ITEMS)) {
      for (const item of cat.items) {
        buyItemsList.push(item.cmd);
      }
    }

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('//')) continue;
      
      const lowerLine = line.toLowerCase();

      // Match: bind "KEY" "command"
      const bindMatch = line.match(/^bind\s+"?([^"\s]+)"?\s+"([^"]+)"/i);
      if (bindMatch) {
        const rawKey = bindMatch[1];
        const key = rawKey.toUpperCase();
        const cmd = bindMatch[2].trim();

        // Always save to the unified keybinds registry (for keyboard mapping visualizer)
        this.state.keybinds[key] = cmd;

        // Split command by semicolon to check for buy items
        const subCmds = cmd.split(';').map(s => s.trim());
        const buyItems = [];
        const extraCmds = [];

        for (const sub of subCmds) {
          if (buyItemsList.includes(sub.toLowerCase())) {
            buyItems.push(sub.toLowerCase());
          } else {
            extraCmds.push(sub);
          }
        }

        if (buyItems.length > 0) {
          // It's also a buy bind! Add it to the helper menu state
          const label = `Compra Rápida (${key})`;
          this.state.buyBinds.push({
            id: `buy_slot_${this.state.buyBinds.length}`,
            key: key,
            label: label,
            items: buyItems,
            extra: extraCmds.join('; ')
          });
          if (!this.state.modules.buymenu) this.state.modules.buymenu = { enabled: true, vars: {} };
          this.state.modules.buymenu.enabled = true;
        } else {
          if (!this.state.modules.keybinds) this.state.modules.keybinds = { enabled: true, vars: {} };
          this.state.modules.keybinds.enabled = true;
        }
        imported++;
        continue;
      }

      // Match: cvar "value"
      const cvarMatch = line.match(/^(\S+)\s+"([^"]*)"/);
      if (cvarMatch) {
        const key = cvarMatch[1];
        const val = cvarMatch[2];
        this.importCvarValue(key, val);
        imported++;
        continue;
      }

      // Match: cvar value (no quotes)
      const cvarNoQ = line.match(/^(\S+)\s+(\S+)/);
      if (cvarNoQ && !lowerLine.startsWith('alias') && !lowerLine.startsWith('echo') && !lowerLine.startsWith('exec') && !lowerLine.startsWith('bind')) {
        this.importCvarValue(cvarNoQ[1], cvarNoQ[2]);
        imported++;
      }
    }

    this.renderAllModules();
    this.renderSidebar();
    this.generateAndPreview();
    showToast(`CFG importada: ~${imported} líneas procesadas`, 'success');
  },

  importCvarValue(key, val) {
    // Find which module this cvar belongs to
    for (const mod of MODULES_CONFIG) {
      if (!mod.sections) continue;
      for (const section of mod.sections) {
        for (const varDef of section.vars) {
          if (varDef.cvar.split(' ')[0].toLowerCase() === key.toLowerCase()) {
            if (!this.state.modules[mod.id]) this.state.modules[mod.id] = { enabled: true, vars: {} };
            this.state.modules[mod.id].enabled = true;
            this.state.modules[mod.id].vars[varDef.cvar] = isNaN(Number(val)) ? val : Number(val);
            return;
          }
        }
      }
    }
  },

  // ── Init crosshair canvas ──
  initCrosshairCanvas() {
    this.refreshCrosshairPreview();
  },

  refreshCrosshairPreview() {
    const canvas = document.getElementById('crosshair-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const hud = (this.state.modules.hud || {}).vars || {};
    const colorStr = hud['cl_crosshair_color'] || '255 255 255';
    const size     = hud['cl_crosshair_size']  || 'small';
    const translu  = Number(hud['cl_crosshair_translucent']) === 1;

    const [r, g, b] = colorStr.split(' ').map(Number);
    const color = `rgba(${r},${g},${b},${translu ? 0.5 : 1})`;
    const sizeMap = { small: 8, medium: 12, large: 18, auto: 10 };
    const half    = sizeMap[size] || 8;
    const gap     = 3;
    const thick   = 2;

    // Draw procedural background map
    this.drawCrosshairBg(ctx, canvas.width, canvas.height, this.state.crosshairBg || 'dark');

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    ctx.fillStyle = color;
    
    // Shadow outline for better contrast on light backgrounds (pro HUD style!)
    ctx.shadowBlur  = 2;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    
    // Top
    ctx.fillRect(cx - thick/2, cy - gap - half, thick, half);
    // Bottom
    ctx.fillRect(cx - thick/2, cy + gap, thick, half);
    // Left
    ctx.fillRect(cx - gap - half, cy - thick/2, half, thick);
    // Right
    ctx.fillRect(cx + gap, cy - thick/2, half, thick);
    // Dot if crosshair cvar is 1
    if (Number(hud['crosshair']) === 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  },

  drawCrosshairBg(ctx, width, height, type) {
    if (type === 'light') {
      ctx.fillStyle = '#eef2f3';
      ctx.fillRect(0, 0, width, height);
    } else if (type === 'dust2') {
      // Procedural Dust2 wall: sandy yellow with stones
      ctx.fillStyle = '#c5af8a';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#a48e69';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = 0; y <= height; y += 40) {
        ctx.moveTo(0, y); ctx.lineTo(width, y);
        const offset = (y / 40) % 2 === 0 ? 0 : 50;
        for (let x = offset; x <= width; x += 100) {
          ctx.moveTo(x, y); ctx.lineTo(x, y + 40);
        }
      }
      ctx.stroke();
      // Add a shadow overlay to simulate depth
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, 0, width, height);
    } else if (type === 'inferno') {
      // Procedural Inferno tunnel: dark brown brick
      ctx.fillStyle = '#4e332c';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#321f1a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = 0; y <= height; y += 30) {
        ctx.moveTo(0, y); ctx.lineTo(width, y);
        const offset = (y / 30) % 2 === 0 ? 0 : 40;
        for (let x = offset; x <= width; x += 80) {
          ctx.moveTo(x, y); ctx.lineTo(x, y + 30);
        }
      }
      ctx.stroke();
    } else if (type === 'aztec') {
      // Procedural Aztec temple: mossy green stone blocks
      ctx.fillStyle = '#2b3f2b';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#1e2c1e'; // moss spots
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc((i * 80 + 40) % width, (i * 50 + 20) % height, 25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#111b11';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let y = 0; y <= height; y += 40) {
        ctx.moveTo(0, y); ctx.lineTo(width, y);
        const offset = (y / 40) % 2 === 0 ? 0 : 60;
        for (let x = offset; x <= width; x += 120) {
          ctx.moveTo(x, y); ctx.lineTo(x, y + 40);
        }
      }
      ctx.stroke();
    } else {
      // 'dark'
      ctx.fillStyle = '#111b1a';
      ctx.fillRect(0, 0, width, height);
    }
  },

  // ── Particles background ──
  initParticles() {
    const canvas = document.getElementById('bg-canvas');
    const ctx    = canvas.getContext('2d');
    let w, h, particles = [], animFrameId = null;
    const N = 60;

    function resize() {
      w = canvas.width  = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    function mkParticle() {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.5 + 0.3,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        a: Math.random() * 0.4 + 0.05,
      };
    }
    for (let i = 0; i < N; i++) particles.push(mkParticle());

    function draw() {
      ctx.clearRect(0, 0, w, h);

      // Get accent color dynamically from CSS variables once per frame
      const accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#00ff88';

      // Very subtle grid
      ctx.strokeStyle = 'rgba(255,255,255,0.015)';
      ctx.lineWidth   = 1;
      const gs = 60;
      for (let x = 0; x < w; x += gs) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += gs) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      for (const p of particles) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.restore();
      }
      animFrameId = requestAnimationFrame(draw);
    }

    // Pause animation when tab is hidden (saves CPU/GPU)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = null; }
      } else {
        if (!animFrameId) draw();
      }
    });

    draw();
  },

  // ── Mobile sidebar toggle ──
  initMobileSidebar() {
    const btn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');
    if (!btn || !sidebar) return;

    btn.addEventListener('click', () => {
      const isOpen = sidebar.classList.toggle('mobile-open');
      btn.setAttribute('aria-expanded', isOpen);
      btn.classList.toggle('active', isOpen);
    });

    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', (e) => {
      if (window.innerWidth > 900) return;
      if (!sidebar.contains(e.target) && !btn.contains(e.target)) {
        sidebar.classList.remove('mobile-open');
        btn.setAttribute('aria-expanded', 'false');
        btn.classList.remove('active');
      }
    });
  },

  // ── Animate panels in ──
  animatePanelsIn() {
    const panels = document.querySelectorAll('.module-panel');
    panels.forEach((p, i) => {
      p.style.opacity = '0';
      p.style.transform = 'translateY(20px)';
      setTimeout(() => {
        p.style.transition = 'opacity 400ms ease, transform 400ms ease';
        p.style.opacity = '1';
        p.style.transform = 'translateY(0)';
      }, i * 50);
    });
  },

  // ── Attach all event listeners ──
  attachEvents() {

    // Preset
    document.getElementById('preset-select').addEventListener('change', (e) => {
      this.loadPreset(e.target.value);
    });
    // Download
    document.getElementById('btn-download').addEventListener('click', () => {
      const fname = (this.state.filename || 'config') + '.cfg';
      this.triggerAdAndDownload(fname, 'Configuración de consola personalizada para CS 1.6', () => this.downloadCFG());
    });
    // Copy
    document.getElementById('btn-copy').addEventListener('click', () => {
      const fname = (this.state.filename || 'config') + '.cfg';
      this.triggerAdAndDownload(fname, 'Configuración de consola personalizada para CS 1.6', () => this.copyCFG(), true);
    });
    // CFG Reset
    document.getElementById('btn-reset-cfg').addEventListener('click', () => {
      if (confirm('¿Resetear la configuración de módulos y binds del CFG?')) {
        this.state.modules  = {};
        this.state.keybinds = { ...DEFAULT_KEYBINDS };
        this.state.buyBinds = JSON.parse(JSON.stringify(DEFAULT_BUY_BINDS));
        this.state.aliases  = {};
        this.initModuleState();
        this.renderAllModules();
        this.renderSidebar();
        this.generateAndPreview();
        showToast('CFG reseteada ✓', 'info');
      }
    });
    // CFG Import button
    document.getElementById('btn-import-cfg').addEventListener('click', () => {
      document.getElementById('import-modal').classList.remove('hidden');
    });

    // GUI Reset
    const btnResetGui = document.getElementById('btn-reset-gui');
    if (btnResetGui) {
      btnResetGui.addEventListener('click', () => {
        if (confirm('¿Resetear los colores y fondo de pantalla del menú (GUI)?')) {
          const accentInput = document.getElementById('gui-color-accent');
          const windowInput = document.getElementById('gui-color-window');
          const textInput = document.getElementById('gui-color-text');
          const guiPresetSelect = document.getElementById('gui-preset-select');
          
          if (accentInput) accentInput.value = '#00ff88';
          if (windowInput) windowInput.value = '#282020';
          if (textInput) textInput.value = '#ffffff';
          if (guiPresetSelect) guiPresetSelect.value = '';

          this.state.guiWallpaperSrc = null;
          const previewBox = document.getElementById('gui-menu-preview-box');
          if (previewBox) {
            previewBox.style.backgroundImage = 'none';
          }

          const statusBox = document.getElementById('gui-conversion-status');
          if (statusBox) statusBox.classList.add('hidden');

          const btnDownloadTgas = document.getElementById('btn-download-tgas');
          if (btnDownloadTgas) btnDownloadTgas.setAttribute('disabled', 'true');

          this.updateGuiThemeFromPickers();
          showToast('Diseño GUI restablecido ✓', 'info');
        }
      });
    }

    // Spray Reset
    const btnResetSpray = document.getElementById('btn-reset-spray');
    if (btnResetSpray) {
      btnResetSpray.addEventListener('click', () => {
        if (confirm('¿Limpiar el spray cargado?')) {
          this.drawSprayToCanvas();
          const statusBox = document.getElementById('conversion-status');
          if (statusBox) statusBox.classList.add('hidden');
          const btnDownloadWad = document.getElementById('btn-download-wad');
          if (btnDownloadWad) btnDownloadWad.setAttribute('disabled', 'true');
          showToast('Spray limpiado ✓', 'info');
        }
      });
    }
    document.getElementById('import-close').addEventListener('click', () => {
      document.getElementById('import-modal').classList.add('hidden');
    });
    document.getElementById('import-backdrop').addEventListener('click', () => {
      document.getElementById('import-modal').classList.add('hidden');
    });
    document.getElementById('import-cancel').addEventListener('click', () => {
      document.getElementById('import-modal').classList.add('hidden');
    });

    // File import upload zone listeners
    const uploadZone = document.getElementById('file-upload-zone');
    const fileInput  = document.getElementById('import-file-input');

    uploadZone.addEventListener('click', () => {
      fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (evt) => {
        document.getElementById('import-textarea').value = evt.target.result;
        showToast(`Archivo "${file.name}" cargado en el editor`, 'success');
      };
      reader.readAsText(file);
    });

    uploadZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = 'var(--accent)';
      uploadZone.style.background = 'rgba(0, 255, 136, 0.05)';
    });

    uploadZone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = 'var(--border)';
      uploadZone.style.background = 'rgba(0, 0, 0, 0.2)';
    });

    uploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = 'var(--border)';
      uploadZone.style.background = 'rgba(0, 0, 0, 0.2)';
      
      const file = e.dataTransfer.files[0];
      if (file) {
        if (file.name.endsWith('.cfg') || file.type === 'text/plain') {
          const reader = new FileReader();
          reader.onload = (evt) => {
            document.getElementById('import-textarea').value = evt.target.result;
            showToast(`Archivo "${file.name}" cargado en el editor`, 'success');
          };
          reader.readAsText(file);
        } else {
          showToast('El archivo debe ser un archivo de configuración .cfg', 'error');
        }
      }
    });

    document.getElementById('import-parse').addEventListener('click', () => {
      const text = document.getElementById('import-textarea').value;
      if (!text.trim()) { showToast('No hay contenido para cargar', 'error'); return; }
      this.importCFG(text);
      document.getElementById('import-modal').classList.add('hidden');
      // Clear values
      document.getElementById('import-textarea').value = '';
      fileInput.value = '';
    });

    // Filename input listeners
    const fnInput = document.getElementById('filename-input');
    if (fnInput) {
      fnInput.addEventListener('input', (e) => {
        this.state.filename = e.target.value.trim() || 'config';
        this.updateInstallPath();
      });
      fnInput.addEventListener('change', (e) => {
        let sanitized = e.target.value.replace(/[^a-zA-Z0-9_\-]/g, '');
        if (!sanitized) sanitized = 'config';
        e.target.value = sanitized;
        this.state.filename = sanitized;
        this.updateInstallPath();
      });
    }

    // Modal backdrop
    document.getElementById('modal-backdrop').addEventListener('click', closeModal);
    document.getElementById('modal-close').addEventListener('click', closeModal);

    // User presets save button
    const savePresetBtn = document.getElementById('btn-save-preset');
    if (savePresetBtn) {
      savePresetBtn.addEventListener('click', () => this.saveUserPreset());
    }

    // Game selector buttons
    document.querySelectorAll('.game-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const game = btn.dataset.game;
        if (game === 'cs16' || game === 'cscz') {
          // Close all dropdowns except current
          document.querySelectorAll('.game-dropdown-menu').forEach(d => {
            if (d.id !== `${game}-dropdown`) d.classList.remove('open');
          });
          const dropdown = document.getElementById(`${game}-dropdown`);
          if (dropdown) {
            dropdown.classList.toggle('open');
            e.stopPropagation();
          }
        } else {
          // CS 1.5, CS:S and CS2 default to Steam/WON configuration paths
          this.state.platform = 'steam';
          this.setGame(game);
          // Close all dropdowns
          document.querySelectorAll('.game-dropdown-menu').forEach(d => d.classList.remove('open'));
        }
      });
    });

    // Close dropdown on click outside
    document.addEventListener('click', () => {
      document.querySelectorAll('.game-dropdown-menu').forEach(d => d.classList.remove('open'));
    });

    // Sidebar collapse sections
    const collapseModulesBtn = document.getElementById('btn-collapse-modules');
    if (collapseModulesBtn) {
      collapseModulesBtn.addEventListener('click', () => {
        this.selectTool('modules');
        this.toggleSidebarSection('modules');
      });
    }

    ['optimizer', 'graffiti', 'wallpaper', 'sounds', 'hud', 'gif'].forEach(id => {
      const btn = document.getElementById(`btn-collapse-${id}`);
      if (btn) {
        btn.addEventListener('click', () => {
          this.selectTool(id);
        });
      }
    });

    // --- Spray File Uploader Listeners ---
    const sprayDropArea = document.getElementById('spray-drop-area');
    const sprayFileInput = document.getElementById('spray-file-input');
    const sprayDownloadWadBtn = document.getElementById('btn-download-wad');
    const sprayResampleChk = document.getElementById('point-resample');
    const sprayDitherChk = document.getElementById('spray-dither');
    const spraySharpenChk = document.getElementById('spray-sharpen');
    const sprayMaxPixelsSel = document.getElementById('spray-max-pixels');

    if (sprayDropArea && sprayFileInput) {
      sprayDropArea.addEventListener('click', () => sprayFileInput.click());
      
      sprayFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
          this.sprayFile = file;
          this.handleSprayFileSelect(file);
        }
      });
      
      // Drag & Drop
      ['dragenter', 'dragover'].forEach(eventName => {
        sprayDropArea.addEventListener(eventName, (e) => {
          e.preventDefault();
          sprayDropArea.classList.add('drag-over');
        }, false);
      });
      ['dragleave', 'drop'].forEach(eventName => {
        sprayDropArea.addEventListener(eventName, (e) => {
          e.preventDefault();
          sprayDropArea.classList.remove('drag-over');
        }, false);
      });
      sprayDropArea.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const file = dt.files[0];
        if (file && file.type.startsWith('image/')) {
          this.sprayFile = file;
          this.handleSprayFileSelect(file);
        }
      }, false);
    }
    
    [sprayResampleChk, sprayDitherChk, spraySharpenChk, sprayMaxPixelsSel].forEach(el => {
      if (el) {
        el.addEventListener('change', () => {
          if (this.sprayFile) {
            this.handleSprayFileSelect(this.sprayFile);
          }
        });
      }
    });

    if (sprayDownloadWadBtn) {
      sprayDownloadWadBtn.addEventListener('click', () => {
        this.triggerAdAndDownload('tempdecal.wad', 'Grafiti customizado para CS 1.6', () => this.downloadWadFile());
      });
    }

    const copyrightBtn = document.getElementById('neon-copyright-btn');
    if (copyrightBtn) {
      copyrightBtn.addEventListener('click', () => {
        this.toggleSidebarView();
      });
    }

    // Back to builder button
    const backBtn = document.getElementById('btn-back-to-builder');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        this.toggleSidebarView('default');
      });
    }

    // Disclaimer modal show handlers
    const openDisclaimer = () => {
      const modal = document.getElementById('disclaimer-modal');
      if (modal) modal.classList.remove('hidden');
    };
    const closeDisclaimer = () => {
      const modal = document.getElementById('disclaimer-modal');
      if (modal) modal.classList.add('hidden');
    };

    const btnShowDisclaimer = document.getElementById('btn-show-disclaimer');
    if (btnShowDisclaimer) {
      btnShowDisclaimer.addEventListener('click', (e) => {
        e.preventDefault();
        openDisclaimer();
      });
    }

    // Disclaimer modal close handlers
    const disclaimerClose = document.getElementById('disclaimer-close');
    if (disclaimerClose) disclaimerClose.addEventListener('click', closeDisclaimer);

    const disclaimerBackdrop = document.getElementById('disclaimer-backdrop');
    if (disclaimerBackdrop) disclaimerBackdrop.addEventListener('click', closeDisclaimer);

    const disclaimerAccept = document.getElementById('disclaimer-accept');
    if (disclaimerAccept) disclaimerAccept.addEventListener('click', closeDisclaimer);

    // Download Ad Modal close handlers
    const closeAdModal = () => {
      const modal = document.getElementById('download-ad-modal');
      if (modal) modal.classList.add('hidden');
      if (this.adInterval) {
        clearInterval(this.adInterval);
        this.adInterval = null;
      }
    };
    const adClose = document.getElementById('download-ad-close');
    if (adClose) adClose.addEventListener('click', () => {
      closeAdModal();
      showToast('Descarga cancelada', 'info');
    });
    const adBackdrop = document.getElementById('download-ad-backdrop');
    if (adBackdrop) adBackdrop.addEventListener('click', () => {
      closeAdModal();
      showToast('Descarga cancelada', 'info');
    });
  },

  selectTool(toolId) {
    this.state.activeTool = toolId;
    
    // 1. Update active states on sidebar collapse buttons
    document.querySelectorAll('.sidebar-collapse-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    // For modules, the ID is btn-collapse-modules
    const activeBtn = document.getElementById(`btn-collapse-${toolId}`);
    if (activeBtn) {
      activeBtn.classList.add('active');
    }
    
    // 2. Hide all workspaces, show the active one
    const contentArea = document.getElementById('content-area');
    const previewPanel = document.getElementById('preview-panel');
    const mainWorkspace = document.getElementById('main-workspace');
    if (!contentArea || !previewPanel) return;
    
    // Content Views
    const modulePanels = document.getElementById('module-panels');
    const optimizerContentView = document.getElementById('optimizer-content-view');
    const graffitiContentView = document.getElementById('graffiti-content-view');
    const placeholderContentView = document.getElementById('placeholder-content-view');
    const soundsContentView = document.getElementById('sounds-content-view');
    const gifContentView = document.getElementById('gif-content-view');
    
    // Preview Views
    const cfgPreviewContent = document.getElementById('cfg-preview-content');
    const graffitiPreviewContent = document.getElementById('graffiti-preview-content');
    const placeholderPreviewContent = document.getElementById('placeholder-preview-content');
    
    const guiContentView = document.getElementById('gui-content-view');
    const guiPreviewContent = document.getElementById('gui-preview-content');

    // Reset default layout state
    if (mainWorkspace) mainWorkspace.classList.remove('preview-collapsed');
    if (optimizerContentView) optimizerContentView.classList.add('hidden');
    if (soundsContentView) soundsContentView.classList.add('hidden');
    if (gifContentView) gifContentView.classList.add('hidden');

    if (toolId === 'modules') {
      if (modulePanels) modulePanels.classList.remove('hidden');
      if (graffitiContentView) graffitiContentView.classList.add('hidden');
      if (guiContentView) guiContentView.classList.add('hidden');
      if (placeholderContentView) placeholderContentView.classList.add('hidden');
      
      if (cfgPreviewContent) cfgPreviewContent.classList.remove('hidden');
      if (graffitiPreviewContent) graffitiPreviewContent.classList.add('hidden');
      if (guiPreviewContent) guiPreviewContent.classList.add('hidden');
      if (placeholderPreviewContent) placeholderPreviewContent.classList.add('hidden');
      
      this.updateInstallPath();
    } else if (toolId === 'optimizer') {
      if (modulePanels) modulePanels.classList.add('hidden');
      if (optimizerContentView) optimizerContentView.classList.remove('hidden');
      if (graffitiContentView) graffitiContentView.classList.add('hidden');
      if (guiContentView) guiContentView.classList.add('hidden');
      if (placeholderContentView) placeholderContentView.classList.add('hidden');
      
      if (cfgPreviewContent) cfgPreviewContent.classList.remove('hidden');
      if (graffitiPreviewContent) graffitiPreviewContent.classList.add('hidden');
      if (guiPreviewContent) guiPreviewContent.classList.add('hidden');
      if (placeholderPreviewContent) placeholderPreviewContent.classList.add('hidden');
      
      this.updateInstallPath();
    } else if (toolId === 'graffiti') {
      if (modulePanels) modulePanels.classList.add('hidden');
      if (graffitiContentView) graffitiContentView.classList.remove('hidden');
      if (guiContentView) guiContentView.classList.add('hidden');
      if (placeholderContentView) placeholderContentView.classList.add('hidden');
      
      if (cfgPreviewContent) cfgPreviewContent.classList.add('hidden');
      if (graffitiPreviewContent) graffitiPreviewContent.classList.remove('hidden');
      if (guiPreviewContent) guiPreviewContent.classList.add('hidden');
      if (placeholderPreviewContent) placeholderPreviewContent.classList.add('hidden');
      
      this.updateInstallPath();
      this.drawSprayToCanvas();
      this.updateGraffitiView();
    } else if (toolId === 'wallpaper') {
      if (modulePanels) modulePanels.classList.add('hidden');
      if (graffitiContentView) graffitiContentView.classList.add('hidden');
      if (guiContentView) guiContentView.classList.remove('hidden');
      if (placeholderContentView) placeholderContentView.classList.add('hidden');
      
      if (cfgPreviewContent) cfgPreviewContent.classList.add('hidden');
      if (graffitiPreviewContent) graffitiPreviewContent.classList.add('hidden');
      if (guiPreviewContent) guiPreviewContent.classList.remove('hidden');
      if (placeholderPreviewContent) placeholderPreviewContent.classList.add('hidden');
      
      this.updateInstallPath();
      this.updateGuiThemeFromPickers();
    } else if (toolId === 'sounds') {
      if (modulePanels) modulePanels.classList.add('hidden');
      if (graffitiContentView) graffitiContentView.classList.add('hidden');
      if (guiContentView) guiContentView.classList.add('hidden');
      if (placeholderContentView) placeholderContentView.classList.add('hidden');
      if (soundsContentView) soundsContentView.classList.remove('hidden');
      
      if (cfgPreviewContent) cfgPreviewContent.classList.add('hidden');
      if (graffitiPreviewContent) graffitiPreviewContent.classList.add('hidden');
      if (guiPreviewContent) guiPreviewContent.classList.add('hidden');
      if (placeholderPreviewContent) placeholderPreviewContent.classList.add('hidden');
      
      if (mainWorkspace) mainWorkspace.classList.add('preview-collapsed');
      this.updateInstallPath();
    } else if (toolId === 'gif') {
      if (modulePanels) modulePanels.classList.add('hidden');
      if (graffitiContentView) graffitiContentView.classList.add('hidden');
      if (guiContentView) guiContentView.classList.add('hidden');
      if (placeholderContentView) placeholderContentView.classList.add('hidden');
      if (soundsContentView) soundsContentView.classList.add('hidden');
      if (gifContentView) gifContentView.classList.remove('hidden');
      
      if (cfgPreviewContent) cfgPreviewContent.classList.add('hidden');
      if (graffitiPreviewContent) graffitiPreviewContent.classList.add('hidden');
      if (guiPreviewContent) guiPreviewContent.classList.add('hidden');
      if (placeholderPreviewContent) placeholderPreviewContent.classList.add('hidden');
      
      if (mainWorkspace) mainWorkspace.classList.add('preview-collapsed');
      this.updateInstallPath();
    } else {
      if (modulePanels) modulePanels.classList.add('hidden');
      if (graffitiContentView) graffitiContentView.classList.add('hidden');
      if (guiContentView) guiContentView.classList.add('hidden');
      if (placeholderContentView) placeholderContentView.classList.remove('hidden');
      
      if (cfgPreviewContent) cfgPreviewContent.classList.add('hidden');
      if (graffitiPreviewContent) graffitiPreviewContent.classList.add('hidden');
      if (guiPreviewContent) guiPreviewContent.classList.add('hidden');
      if (placeholderPreviewContent) placeholderPreviewContent.classList.remove('hidden');
      
      const pTitle = document.getElementById('placeholder-title');
      const pIcon = document.getElementById('placeholder-icon');
      const pDesc = document.getElementById('placeholder-desc');
      
      const toolDetails = {
        hud: { title: 'HUB Customizer', icon: '📺', desc: 'Personaliza completamente el radar, color de vida y escala del HUD del juego.' }
      };
      
      const details = toolDetails[toolId] || { title: 'Herramienta', icon: '🛠️', desc: 'Esta sección estará disponible próximamente.' };
      if (pTitle) pTitle.textContent = details.title;
      if (pIcon) pIcon.textContent = details.icon;
      if (pDesc) pDesc.textContent = details.desc;
    }
  },

  setGame(game) {
    this.state.game = game;

    // Highlight active game button
    document.querySelectorAll('.game-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.game === game);
    });

    // Update logo subtitle
    const logoSub = document.getElementById('logo-sub');
    if (logoSub) {
      const names = {
        cs15: 'Counter-Strike 1.5',
        cs16: 'Counter-Strike 1.6',
        cscz: 'Condition Zero',
        hl: 'Half-Life',
        sven: 'Sven Co-op',
        css: 'Counter-Strike: Source',
        cs2: 'Counter-Strike 2'
      };
      logoSub.textContent = names[game] || 'Counter-Strike 1.6';
    }

    // Update installation instructions text
    this.updateInstallPath();

    // Re-render UI panels
    this.renderSidebar();
    this.renderAllModules();
    this.generateAndPreview();
    this.updateGraffitiView();

    const toastNames = {
      cs15: '💾 CS 1.5',
      cs16: '🔫 CS 1.6',
      cscz: '☣️ CS:CZ',
      css: '🎯 CS:Source',
      cs2: '🔥 CS2'
    };
    showToast(`Modo de juego: ${toastNames[game] || game}`, 'info');
  },

  updateGraffitiView() {
    const game = this.state.game || 'cs16';
    const converterBody = document.getElementById('graffiti-converter-body');
    const cs2InfoBody = document.getElementById('graffiti-cs2-info-body');
    const graffitiPreviewContent = document.getElementById('graffiti-preview-content');

    if (!converterBody || !cs2InfoBody) return;

    if (game === 'cs2') {
      converterBody.classList.add('hidden');
      cs2InfoBody.classList.remove('hidden');
      if (graffitiPreviewContent) {
        graffitiPreviewContent.classList.add('hidden');
      }
    } else {
      converterBody.classList.remove('hidden');
      cs2InfoBody.classList.add('hidden');
      if (this.state.activeTool === 'graffiti' && graffitiPreviewContent) {
        graffitiPreviewContent.classList.remove('hidden');
      }
    }
  },

  updateGuiThemeFromPickers() {
    const accent = document.getElementById('gui-color-accent')?.value || '#00ff88';
    const windowColor = document.getElementById('gui-color-window')?.value || '#282020';
    const textColor = document.getElementById('gui-color-text')?.value || '#ffffff';

    const dialogBox = document.getElementById('gui-dialog-box');
    const accentLink = document.getElementById('gui-preview-link-accent');
    const closeBtn = document.getElementById('gui-close-btn');

    if (dialogBox) {
      dialogBox.style.background = windowColor;
      dialogBox.style.borderColor = accent;
      dialogBox.style.color = textColor;
    }

    if (accentLink) {
      accentLink.style.color = accent;
    }

    if (closeBtn) {
      closeBtn.style.color = accent;
    }

    // Update highlights inside the dialog
    document.querySelectorAll('.gui-preview-dialog-row.active').forEach(el => {
      el.style.backgroundColor = accent + '33'; // ~20% opacity
    });

    document.querySelectorAll('.gui-preview-btn').forEach(btn => {
      btn.style.borderColor = accent;
      btn.style.color = textColor;
    });

    // Update warning visibility if it's CS2/CS:GO
    const game = this.state.game || 'cs16';
    const warning = document.getElementById('gui-game-warning');
    if (warning) {
      if (game === 'cs2' || game === 'css') {
        warning.style.display = 'flex';
      } else {
        warning.style.display = 'none';
      }
    }
  },

  attachGuiEvents() {
    const accentInput = document.getElementById('gui-color-accent');
    const windowInput = document.getElementById('gui-color-window');
    const textInput = document.getElementById('gui-color-text');

    const GUI_PRESETS = {
      matrix: { name: '💚 Matrix (Predeterminado)', accent: '#00ff88', window: '#151c18', text: '#ffffff' },
      classic: { name: '🟫 Classic GoldSrc (Marrón Clásico)', accent: '#ffb300', window: '#3e3830', text: '#ffffff' },
      cyberpunk: { name: '💛 Cyberpunk 2077', accent: '#fcee0a', window: '#0a0b0d', text: '#00f0ff' },
      blood: { name: '❤️ Blood Red (Rojo Sangre)', accent: '#ff2a2a', window: '#1a0f0f', text: '#ffffff' },
      deepblue: { name: '💙 Deep Space Blue', accent: '#00d2ff', window: '#0a0e17', text: '#ffffff' },
      carbon: { name: '🖤 Carbon Black (Todo Oscuro)', accent: '#e0e0e0', window: '#121212', text: '#ffffff' },
      navy: { name: '👔 CS:GO Navy Blue', accent: '#4b69ff', window: '#1a2233', text: '#ffffff' },
      asimov: { name: '🍊 Asimov (Naranja y Blanco)', accent: '#ff6a00', window: '#202022', text: '#ffffff' },
      retrowave: { name: '🔮 Retrowave (Púrpura Neon)', accent: '#ff007f', window: '#130022', text: '#00ffff' },
      ice: { name: '❄️ Tundra Ice (Celeste Hielo)', accent: '#a5f3fc', window: '#0f172a', text: '#f1f5f9' },
      military: { name: '🪖 Military Green (Verde Militar)', accent: '#84cc16', window: '#1f2937', text: '#f3f4f6' },
      gold: { name: '👑 Gold Luxury (Oro Premium)', accent: '#fbbf24', window: '#1c1917', text: '#fafaf9' },
      vampire: { name: '🧛 Vampire (Púrpura y Rojo)', accent: '#8b5cf6', window: '#180b18', text: '#ffffff' },
      solarized: { name: '☀️ Solarized Orange', accent: '#f97316', window: '#27272a', text: '#f4f4f5' },
      aqua: { name: '🌊 Aqua Splash', accent: '#06b6d4', window: '#0b1a20', text: '#e0f2fe' },
      lime: { name: '🍋 Acid Lime', accent: '#a3e635', window: '#0f170a', text: '#ffffff' },
      hyperbeast: { name: '🦄 Hyper Beast (Colores Locos)', accent: '#ec4899', window: '#1e1b4b', text: '#22d3ee' },
      stealth: { name: '👻 Stealth Ghost (Gris Fantasma)', accent: '#94a3b8', window: '#1e293b', text: '#f1f5f9' },
      desert: { name: '🏜️ Desert Storm (Arena)', accent: '#d97706', window: '#292524', text: '#f5f5f4' },
      toxic: { name: '☣️ Toxic Waste (Amarillo Ácido)', accent: '#d9f99d', window: '#141517', text: '#ffffff' }
    };

    const guiPresetSelect = document.getElementById('gui-preset-select');
    if (guiPresetSelect) {
      guiPresetSelect.innerHTML = '<option value="">— Cargar Preset de Colores —</option>' + 
        Object.keys(GUI_PRESETS).map(key => {
          return `<option value="${key}">${GUI_PRESETS[key].name}</option>`;
        }).join('');
        
      guiPresetSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val && GUI_PRESETS[val]) {
          const preset = GUI_PRESETS[val];
          if (accentInput) accentInput.value = preset.accent;
          if (windowInput) windowInput.value = preset.window;
          if (textInput) textInput.value = preset.text;
          this.updateGuiThemeFromPickers();
          showToast(`Tema cargado: ${preset.name.split(' ').slice(1).join(' ')}`, 'success');
        }
      });
    }

    if (accentInput) accentInput.addEventListener('input', () => this.updateGuiThemeFromPickers());
    if (windowInput) windowInput.addEventListener('input', () => this.updateGuiThemeFromPickers());
    if (textInput) textInput.addEventListener('input', () => this.updateGuiThemeFromPickers());

    // Download TrackerScheme.res
    const btnDownloadScheme = document.getElementById('btn-download-scheme');
    if (btnDownloadScheme) {
      btnDownloadScheme.addEventListener('click', () => {
        this.triggerAdAndDownload('TrackerScheme.res', 'Personalización de colores del menú', () => this.downloadSchemeFile());
      });
    }

    // Drag and Drop events for GUI Wallpaper
    const dropArea = document.getElementById('gui-drop-area');
    const fileInput = document.getElementById('gui-file-input');

    if (dropArea && fileInput) {
      dropArea.addEventListener('click', () => fileInput.click());

      ['dragenter', 'dragover'].forEach(eventName => {
        dropArea.addEventListener(eventName, (e) => {
          e.preventDefault();
          dropArea.classList.add('highlight');
        }, false);
      });

      ['dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, (e) => {
          e.preventDefault();
          dropArea.classList.remove('highlight');
        }, false);
      });

      dropArea.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length > 0) {
          this.handleGuiWallpaperSelect(files[0]);
        }
      }, false);

      fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
          this.handleGuiWallpaperSelect(e.target.files[0]);
        }
      });
    }

    // Download Sliced TGAs ZIP
    const btnDownloadTgas = document.getElementById('btn-download-tgas');
    if (btnDownloadTgas) {
      btnDownloadTgas.addEventListener('click', () => {
        if (!this.state.guiWallpaperSrc) return;
        this.triggerAdAndDownload('cs_16_sliced_wallpaper.zip', 'Fondo de pantalla mosaico TGA (12 piezas)', () => this.downloadTgaZipFile());
      });
    }
  },

  handleGuiWallpaperSelect(file) {
    if (!file.type.startsWith('image/')) {
      showToast('Por favor, selecciona un archivo de imagen válido', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      this.state.guiWallpaperSrc = dataUrl;

      const previewBox = document.getElementById('gui-menu-preview-box');
      if (previewBox) {
        previewBox.style.backgroundImage = `url(${dataUrl})`;
      }

      const statusBox = document.getElementById('gui-conversion-status');
      const statusText = document.getElementById('gui-conversion-status-text');
      if (statusBox && statusText) {
        statusBox.classList.remove('hidden');
        statusText.textContent = `Imagen "${file.name}" cargada correctamente`;
      }

      const btnDownloadTgas = document.getElementById('btn-download-tgas');
      if (btnDownloadTgas) {
        btnDownloadTgas.removeAttribute('disabled');
      }

      showToast('Fondo de menú cargado ✓', 'success');
    };
    reader.readAsDataURL(file);
  },

  generateAndDownloadTgaZip() {
    if (!this.state.guiWallpaperSrc) return;
    showToast('Procesando mosaico de fondos...', 'info');

    const img = new Image();
    img.onload = () => {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = 1024;
      tempCanvas.height = 768;
      const tempCtx = tempCanvas.getContext('2d');
      tempCtx.drawImage(img, 0, 0, 1024, 768);

      const zip = new JSZip();
      const cols = 4;
      const rows = 3;
      const colNames = ['a', 'b', 'c', 'd'];
      
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = 256;
      sliceCanvas.height = 256;
      const sliceCtx = sliceCanvas.getContext('2d');

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          sliceCtx.clearRect(0, 0, 256, 256);
          sliceCtx.drawImage(tempCanvas, c * 256, r * 256, 256, 256, 0, 0, 256, 256);
          const imgData = sliceCtx.getImageData(0, 0, 256, 256);
          const tgaBuffer = this.createTgaBuffer(256, 256, imgData.data);
          const filename = `1024_${r + 1}_${colNames[c]}.tga`;
          zip.file(`resource/background/${filename}`, tgaBuffer);
        }
      }

      zip.generateAsync({ type: 'blob' }).then((content) => {
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'cs_16_sliced_wallpaper.zip';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('¡Fondo slicado (ZIP) descargado!', 'success');
      }).catch((err) => {
        console.error(err);
        showToast('Error generando archivo ZIP', 'error');
      });
    };
    img.src = this.state.guiWallpaperSrc;
  },

  createTgaBuffer(width, height, pixelData) {
    const header = new Uint8Array(18);
    header[2] = 2; // Uncompressed true-color
    header[12] = width & 0xFF;
    header[13] = (width >> 8) & 0xFF;
    header[14] = height & 0xFF;
    header[15] = (height >> 8) & 0xFF;
    header[16] = 24; // 24 bits depth
    header[17] = 0x20; // Top-left origin descriptor
    
    const bgrData = new Uint8Array(width * height * 3);
    let bgrIdx = 0;
    for (let i = 0; i < pixelData.length; i += 4) {
      bgrData[bgrIdx++] = pixelData[i + 2]; // B
      bgrData[bgrIdx++] = pixelData[i + 1]; // G
      bgrData[bgrIdx++] = pixelData[i];     // R
    }
    
    const buffer = new Uint8Array(header.length + bgrData.length);
    buffer.set(header, 0);
    buffer.set(bgrData, header.length);
    return buffer;
  },

  toggleSidebarView(view) {
    const defaultView = document.getElementById('sidebar-default-view');
    const networksView = document.getElementById('sidebar-networks-view');
    if (!defaultView || !networksView) return;

    if (view === 'networks' || (view === undefined && networksView.classList.contains('hidden'))) {
      defaultView.classList.add('hidden');
      networksView.classList.remove('hidden');
    } else {
      defaultView.classList.remove('hidden');
      networksView.classList.add('hidden');
    }
  },

  toggleSidebarSection(sectionId) {
    const btn = document.getElementById(`btn-collapse-${sectionId}`);
    const content = document.getElementById(`sidebar-${sectionId}-content`);
    if (!btn || !content) return;

    const isOpen = btn.classList.contains('open');

    if (!isOpen) {
      // Open
      btn.classList.add('open');
      content.classList.add('open');
      const targetH = content.scrollHeight;
      content.style.maxHeight = '0px';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        content.style.maxHeight = targetH + 'px';
        const onEnd = (e) => {
          if (e.propertyName !== 'max-height') return;
          content.style.maxHeight = '';
          content.removeEventListener('transitionend', onEnd);
        };
        content.addEventListener('transitionend', onEnd);
      }));
    } else {
      // Close
      content.style.maxHeight = content.scrollHeight + 'px';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        btn.classList.remove('open');
        content.classList.remove('open');
        content.style.maxHeight = '0px';
        const onEnd = (e) => {
          if (e.propertyName !== 'max-height') return;
          content.style.maxHeight = '';
          content.removeEventListener('transitionend', onEnd);
        };
        content.addEventListener('transitionend', onEnd);
      }));
    }
  },

  setTheme(themeName) {
    // Remove existing theme classes from body
    document.body.className = document.body.className.replace(/\btheme-[^\s]+\b/g, '').trim();
    // Add the new theme class if not default
    if (themeName !== 'default') {
      document.body.classList.add(`theme-${themeName}`);
    }
    // Save to localStorage
    localStorage.setItem('cs_cfg_theme', themeName);
    
    // Sync dropdown select if it exists
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) themeSelect.value = themeName;
  },

  // ── User Presets (LocalStorage) ──
  saveUserPreset() {
    const input = document.getElementById('new-preset-name');
    const name = input?.value?.trim();
    if (!name) {
      // Shake animation on empty input
      if (input) {
        input.classList.add('input-shake');
        setTimeout(() => input.classList.remove('input-shake'), 500);
      }
      showToast('Escribí un nombre para el preset', 'error');
      return;
    }
    
    const presetData = {
      modules: this.state.modules,
      keybinds: this.state.keybinds,
      buyBinds: this.state.buyBinds,
      aliases: this.state.aliases,
      filename: this.state.filename,
      platform: this.state.platform,
      game: this.state.game || 'cs16',
    };

    let saved = {};
    try {
      const raw = localStorage.getItem('cs_cfg_user_presets');
      if (raw) saved = JSON.parse(raw);
    } catch(e) {}

    saved[name] = presetData;
    localStorage.setItem('cs_cfg_user_presets', JSON.stringify(saved));
    
    if (input) input.value = '';
    showToast(`Preset "${name}" guardado con éxito`, 'success');
    this.renderUserPresets();
  },

  deleteUserPreset(name) {
    if (!confirm(`¿Eliminar el preset "${name}"?`)) return;
    let saved = {};
    try {
      const raw = localStorage.getItem('cs_cfg_user_presets');
      if (raw) saved = JSON.parse(raw);
    } catch(e) {}

    delete saved[name];
    localStorage.setItem('cs_cfg_user_presets', JSON.stringify(saved));
    
    showToast(`Preset "${name}" eliminado`, 'info');
    this.renderUserPresets();
  },

  loadUserPreset(name) {
    let saved = {};
    try {
      const raw = localStorage.getItem('cs_cfg_user_presets');
      if (raw) saved = JSON.parse(raw);
    } catch(e) {}

    const preset = saved[name];
    if (!preset) { showToast('No se encontró el preset', 'error'); return; }

    this.state.modules = preset.modules || {};
    this.state.keybinds = preset.keybinds || {};
    this.state.buyBinds = preset.buyBinds || [];
    this.state.aliases = preset.aliases || {};
    this.state.filename = preset.filename || 'config';
    this.state.platform = preset.platform || 'steam';
    this.state.game = preset.game || 'cs16';

    // Update UI elements
    const fnInput = document.getElementById('filename-input');
    if (fnInput) fnInput.value = this.state.filename;
    
    document.querySelectorAll('.game-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.game === this.state.game);
    });



    // Update logo subtitle
    const logoSub = document.getElementById('logo-sub');
    if (logoSub) {
      const names = {
        cs15: 'Counter-Strike 1.5',
        cs16: 'Counter-Strike 1.6',
        cscz: 'Condition Zero',
        hl: 'Half-Life',
        sven: 'Sven Co-op',
        css: 'Counter-Strike: Source',
        cs2: 'Counter-Strike 2'
      };
      logoSub.textContent = names[this.state.game] || 'Counter-Strike 1.6';
    }

    this.updateInstallPath();
    this.renderAllModules();
    this.renderSidebar();
    this.generateAndPreview();
    
    showToast(`Preset "${name}" cargado`, 'success');
  },

  renderUserPresets() {
    const listEl = document.getElementById('user-presets-list');
    if (!listEl) return;

    let saved = {};
    try {
      const raw = localStorage.getItem('cs_cfg_user_presets');
      if (raw) saved = JSON.parse(raw);
    } catch(e) {}

    const names = Object.keys(saved);
    if (names.length === 0) {
      listEl.innerHTML = `<li style="font-size:10px;color:var(--text-3);padding:4px;text-align:center;">No hay presets guardados</li>`;
      return;
    }

    listEl.innerHTML = names.map(name => `
      <li class="user-preset-item">
        <span class="preset-load-link" onclick="APP.loadUserPreset('${escJs(name)}')">${escHtml(name)}</span>
        <button class="preset-delete-btn" onclick="APP.deleteUserPreset('${escJs(name)}')" title="Borrar preset">✕</button>
      </li>
    `).join('');
  },

  initSplitter() {
    const splitter = document.getElementById('layout-splitter');
    const workspace = document.getElementById('main-workspace');
    const content = document.getElementById('content-area');
    const preview = document.getElementById('preview-panel');
    if (!splitter || !workspace || !content || !preview) return;

    let isDragging = false;

    splitter.addEventListener('mousedown', (e) => {
      isDragging = true;
      splitter.classList.add('dragging');
      const isVertical = workspace.classList.contains('layout-vertical');
      document.body.style.cursor = isVertical ? 'row-resize' : 'col-resize';
      document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      
      const workspaceRect = workspace.getBoundingClientRect();
      const isSwapped = workspace.classList.contains('layout-swapped');
      const isVertical = workspace.classList.contains('layout-vertical');
      
      if (isVertical) {
        // Calculate vertical split ratio based on mouse position relative to workspace height
        let y = e.clientY - workspaceRect.top;
        if (isSwapped) {
          y = workspaceRect.height - y;
        }
        
        const minContentHeight = 180;
        const minPreviewHeight = 150;
        const totalHeight = workspaceRect.height;
        
        let previewHeight = totalHeight - y - 4; // 4px offset for splitter
        
        if (previewHeight < minPreviewHeight) previewHeight = minPreviewHeight;
        if (totalHeight - previewHeight < minContentHeight) previewHeight = totalHeight - minContentHeight;
        
        preview.style.height = `${previewHeight}px`;
        preview.style.width = '100%';
        preview.style.flex = 'none';
        content.style.flex = '1';
      } else {
        // Calculate horizontal split ratio based on mouse position relative to workspace width
        let x = e.clientX - workspaceRect.left;
        if (isSwapped) {
          x = workspaceRect.width - x;
        }
        
        const minContentWidth = 250;
        const minPreviewWidth = 280;
        const totalWidth = workspaceRect.width;
        
        let previewWidth = totalWidth - x - 4; // 4px offset for splitter
        
        if (previewWidth < minPreviewWidth) previewWidth = minPreviewWidth;
        if (totalWidth - previewWidth < minContentWidth) previewWidth = totalWidth - minContentWidth;
        
        preview.style.width = `${previewWidth}px`;
        preview.style.height = '';
        preview.style.flex = 'none';
        content.style.flex = '1';
      }
    });

    document.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        splitter.classList.remove('dragging');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        
        const isVertical = workspace.classList.contains('layout-vertical');
        if (isVertical) {
          localStorage.setItem('cs_cfg_preview_h', preview.style.height);
        } else {
          localStorage.setItem('cs_cfg_preview_w', preview.style.width);
        }
      }
    });
  },

  toggleLayoutOrientation() {
    const workspace = document.getElementById('main-workspace');
    const preview = document.getElementById('preview-panel');
    if (!workspace || !preview) return;

    const isVertical = workspace.classList.toggle('layout-vertical');
    localStorage.setItem('cs_cfg_layout_vertical', isVertical);

    const btn = document.getElementById('btn-toggle-orientation');
    if (btn) btn.classList.toggle('active', isVertical);

    // Reset styles to avoid stretching issues between grid directions
    if (isVertical) {
      preview.style.width = '100%';
      const savedHeight = localStorage.getItem('cs_cfg_preview_h') || '300px';
      preview.style.height = savedHeight;
      preview.style.flex = 'none';
      showToast('Diseño en Filas (Arriba/Abajo)', 'info');
    } else {
      preview.style.height = '';
      const savedWidth = localStorage.getItem('cs_cfg_preview_w') || '420px';
      preview.style.width = savedWidth;
      preview.style.flex = 'none';
      showToast('Diseño en Columnas (Izquierda/Derecha)', 'info');
    }
  },

  swapLayout() {
    const workspace = document.getElementById('main-workspace');
    if (!workspace) return;
    const isSwapped = workspace.classList.toggle('layout-swapped');
    localStorage.setItem('cs_cfg_layout_swapped', isSwapped);
    
    const isVertical = workspace.classList.contains('layout-vertical');
    if (isVertical) {
      showToast(isSwapped ? 'Opciones abajo' : 'Opciones arriba', 'info');
    } else {
      showToast(isSwapped ? 'Opciones a la derecha' : 'Opciones a la izquierda', 'info');
    }
  },

  toggleOptionsPanel() {
    const workspace = document.getElementById('main-workspace');
    if (!workspace) return;
    
    if (workspace.classList.contains('preview-collapsed')) {
      workspace.classList.remove('preview-collapsed');
      const btnP = document.getElementById('btn-toggle-preview');
      if (btnP) btnP.classList.remove('active');
    }
    
    const isCollapsed = workspace.classList.toggle('options-collapsed');
    localStorage.setItem('cs_cfg_options_collapsed', isCollapsed);
    
    const btn = document.getElementById('btn-toggle-options');
    if (btn) btn.classList.toggle('active', isCollapsed);
  },

  togglePreviewPanel() {
    const workspace = document.getElementById('main-workspace');
    if (!workspace) return;
    
    if (workspace.classList.contains('options-collapsed')) {
      workspace.classList.remove('options-collapsed');
      const btnO = document.getElementById('btn-toggle-options');
      if (btnO) btnO.classList.remove('active');
    }
    
    const isCollapsed = workspace.classList.toggle('preview-collapsed');
    localStorage.setItem('cs_cfg_preview_collapsed', isCollapsed);
    
    const btn = document.getElementById('btn-toggle-preview');
    if (btn) btn.classList.toggle('active', isCollapsed);
  },

  selectPlatformDropdown(game, platform) {
    this.setPlatform(platform);
    this.setGame(game);
    const dropdown = document.getElementById(`${game}-dropdown`);
    if (dropdown) dropdown.classList.remove('open');
  },

  computeOptimalSpraySize(srcW, srcH, maxPixels = 14336) {
    // Si ya es múltiplo de 16 y entra en el límite, respetar tamaño original
    if (
      srcW >= 16 && srcH >= 16 &&
      srcW <= 256 && srcH <= 256 &&
      srcW % 16 === 0 && srcH % 16 === 0 &&
      srcW * srcH <= maxPixels
    ) {
      return { w: srcW, h: srcH };
    }

    const targetRatio = srcW / srcH;
    // Preferimos aprovechar al menos ~9216 px (96x96) cuando sea posible
    const minAreaPref = Math.min(9216, maxPixels);
    let best = null;
    let bestScore = Infinity;

    for (let w = 16; w <= 256; w += 16) {
      for (let h = 16; h <= 256; h += 16) {
        const area = w * h;
        if (area > maxPixels) continue;

        const r = w / h;
        // Error relativo de proporción (simétrico entre horizontal y vertical)
        const ratioErr = Math.abs(Math.log(r / targetRatio));
        // Penalizar áreas pequeñas para maximizar nitidez/tamaño en pared
        const areaPenalty = (area < minAreaPref ? 1.5 : 0) + (1 - area / maxPixels) * 0.18;
        const score = ratioErr * 2.2 + areaPenalty;

        if (score < bestScore || (Math.abs(score - bestScore) < 1e-6 && (!best || area > best.w * best.h))) {
          bestScore = score;
          best = { w, h };
        }
      }
    }

    return best || { w: 96, h: 96 };
  },

  resizeImageLanczos3(img, dstW, dstH, usePointResample, applySharpen) {
    if (usePointResample) {
      const c = document.createElement('canvas');
      c.width = dstW;
      c.height = dstH;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, dstW, dstH);
      const data = ctx.getImageData(0, 0, dstW, dstH).data;
      // Alpha binario limpio
      for (let i = 0; i < data.length; i += 4) {
        data[i + 3] = data[i + 3] >= 128 ? 255 : 0;
      }
      return data;
    }

    // Pre-downscale rápido si la imagen es muy grande (>4x del destino) para mantenerlo instantáneo
    let srcW = img.naturalWidth || img.width;
    let srcH = img.naturalHeight || img.height;
    const maxPreW = dstW * 4;
    const maxPreH = dstH * 4;
    if (srcW > maxPreW || srcH > maxPreH) {
      const s = Math.min(maxPreW / srcW, maxPreH / srcH);
      srcW = Math.max(dstW, Math.round(srcW * s));
      srcH = Math.max(dstH, Math.round(srcH * s));
    }

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = srcW;
    srcCanvas.height = srcH;
    const srcCtx = srcCanvas.getContext('2d');
    srcCtx.imageSmoothingEnabled = true;
    srcCtx.imageSmoothingQuality = 'high';
    srcCtx.drawImage(img, 0, 0, srcW, srcH);
    const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;

    // Premultiplicar por alpha para evitar halos negros en bordes transparentes
    const srcPremul = new Float32Array(srcW * srcH * 4);
    for (let i = 0; i < srcData.length; i += 4) {
      const a = srcData[i + 3] / 255;
      srcPremul[i] = srcData[i] * a;
      srcPremul[i + 1] = srcData[i + 1] * a;
      srcPremul[i + 2] = srcData[i + 2] * a;
      srcPremul[i + 3] = srcData[i + 3];
    }

    const lanczos3 = (x) => {
      if (x === 0) return 1;
      const ax = Math.abs(x);
      if (ax >= 3) return 0;
      const px = Math.PI * ax;
      const px3 = px / 3;
      return (Math.sin(px) / px) * (Math.sin(px3) / px3);
    };

    // Pasada horizontal: srcW x srcH -> dstW x srcH
    const tmp = new Float32Array(dstW * srcH * 4);
    const scaleX = srcW / dstW;
    const supportX = Math.max(3, 3 * scaleX);
    const invScaleX = scaleX > 1 ? 1 / scaleX : 1;

    for (let x = 0; x < dstW; x++) {
      const center = (x + 0.5) * scaleX - 0.5;
      const left = Math.max(0, Math.floor(center - supportX));
      const right = Math.min(srcW - 1, Math.ceil(center + supportX));
      const weights = [];
      let wSum = 0;
      for (let i = left; i <= right; i++) {
        const w = lanczos3((i - center) * invScaleX);
        weights.push(w);
        wSum += w;
      }
      const invWSum = wSum !== 0 ? 1 / wSum : 1;

      for (let y = 0; y < srcH; y++) {
        let r = 0, g = 0, b = 0, a = 0;
        const rowOff = y * srcW * 4;
        for (let i = left, k = 0; i <= right; i++, k++) {
          const wt = weights[k] * invWSum;
          const idx = rowOff + i * 4;
          r += srcPremul[idx] * wt;
          g += srcPremul[idx + 1] * wt;
          b += srcPremul[idx + 2] * wt;
          a += srcPremul[idx + 3] * wt;
        }
        const dstIdx = (y * dstW + x) * 4;
        tmp[dstIdx] = r;
        tmp[dstIdx + 1] = g;
        tmp[dstIdx + 2] = b;
        tmp[dstIdx + 3] = a;
      }
    }

    // Pasada vertical: dstW x srcH -> dstW x dstH
    const out = new Uint8ClampedArray(dstW * dstH * 4);
    const scaleY = srcH / dstH;
    const supportY = Math.max(3, 3 * scaleY);
    const invScaleY = scaleY > 1 ? 1 / scaleY : 1;

    for (let y = 0; y < dstH; y++) {
      const center = (y + 0.5) * scaleY - 0.5;
      const top = Math.max(0, Math.floor(center - supportY));
      const bottom = Math.min(srcH - 1, Math.ceil(center + supportY));
      const weights = [];
      let wSum = 0;
      for (let j = top; j <= bottom; j++) {
        const w = lanczos3((j - center) * invScaleY);
        weights.push(w);
        wSum += w;
      }
      const invWSum = wSum !== 0 ? 1 / wSum : 1;

      for (let x = 0; x < dstW; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let j = top, k = 0; j <= bottom; j++, k++) {
          const wt = weights[k] * invWSum;
          const idx = (j * dstW + x) * 4;
          r += tmp[idx] * wt;
          g += tmp[idx + 1] * wt;
          b += tmp[idx + 2] * wt;
          a += tmp[idx + 3] * wt;
        }
        const dstIdx = (y * dstW + x) * 4;
        const clampedA = Math.max(0, Math.min(255, a));
        if (clampedA < 128) {
          out[dstIdx] = 0;
          out[dstIdx + 1] = 0;
          out[dstIdx + 2] = 255;
          out[dstIdx + 3] = 0;
        } else {
          // Des-premultiplicar para recuperar color real del borde
          const invA = 255 / clampedA;
          out[dstIdx] = Math.max(0, Math.min(255, Math.round(r * invA)));
          out[dstIdx + 1] = Math.max(0, Math.min(255, Math.round(g * invA)));
          out[dstIdx + 2] = Math.max(0, Math.min(255, Math.round(b * invA)));
          out[dstIdx + 3] = 255;
        }
      }
    }

    // Realce de nitidez suave (Unsharp Mask 3x3 solo en píxeles opacos)
    if (applySharpen) {
      const copy = new Uint8ClampedArray(out);
      const amount = 0.28;
      for (let y = 1; y < dstH - 1; y++) {
        for (let x = 1; x < dstW - 1; x++) {
          const idx = (y * dstW + x) * 4;
          if (copy[idx + 3] < 128) continue;
          let rSum = 0, gSum = 0, bSum = 0, count = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nIdx = ((y + dy) * dstW + (x + dx)) * 4;
              if (copy[nIdx + 3] < 128) continue;
              rSum += copy[nIdx];
              gSum += copy[nIdx + 1];
              bSum += copy[nIdx + 2];
              count++;
            }
          }
          if (count > 0) {
            const avgR = rSum / count;
            const avgG = gSum / count;
            const avgB = bSum / count;
            out[idx] = Math.max(0, Math.min(255, Math.round(copy[idx] + (copy[idx] - avgR) * amount)));
            out[idx + 1] = Math.max(0, Math.min(255, Math.round(copy[idx + 1] + (copy[idx + 1] - avgG) * amount)));
            out[idx + 2] = Math.max(0, Math.min(255, Math.round(copy[idx + 2] + (copy[idx + 2] - avgB) * amount)));
          }
        }
      }
    }

    return out;
  },

  buildPerceptualPalette(rgbaPixels) {
    // Recolectar píxeles opacos (hasta 255 colores; índice 255 es reservado para transparencia)
    const opaqueColors = [];
    for (let i = 0; i < rgbaPixels.length; i += 4) {
      if (rgbaPixels[i + 3] < 128) continue;
      opaqueColors.push([rgbaPixels[i], rgbaPixels[i + 1], rgbaPixels[i + 2]]);
    }

    if (opaqueColors.length === 0) {
      const emptyPal = Array.from({ length: 256 }, () => [0, 0, 0]);
      emptyPal[255] = [0, 0, 255];
      return emptyPal;
    }

    // Median Cut ponderado perceptualmente (pesos R=2, G=4, B=3) hasta 255 cajas
    const weights = [2, 4, 3];
    const computeBoxStats = (pixels) => {
      let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
      for (let i = 0; i < pixels.length; i++) {
        const c = pixels[i];
        if (c[0] < rMin) rMin = c[0]; if (c[0] > rMax) rMax = c[0];
        if (c[1] < gMin) gMin = c[1]; if (c[1] > gMax) gMax = c[1];
        if (c[2] < bMin) bMin = c[2]; if (c[2] > bMax) bMax = c[2];
      }
      const wr = (rMax - rMin) * weights[0];
      const wg = (gMax - gMin) * weights[1];
      const wb = (bMax - bMin) * weights[2];
      let axis = 0;
      let maxW = wr;
      if (wg >= maxW) { axis = 1; maxW = wg; }
      if (wb >= maxW) { axis = 2; maxW = wb; }
      // Prioridad combinada: rango perceptual * peso de población
      const priority = maxW * Math.pow(pixels.length, 0.35);
      return { pixels, axis, maxW, priority };
    };

    const boxes = [computeBoxStats(opaqueColors)];
    while (boxes.length < 255) {
      let splitIndex = -1;
      let bestPriority = 0;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.pixels.length < 2 || b.maxW === 0) continue;
        if (b.priority > bestPriority) {
          bestPriority = b.priority;
          splitIndex = i;
        }
      }
      if (splitIndex === -1) break;

      const box = boxes[splitIndex];
      const axis = box.axis;
      box.pixels.sort((a, b) => a[axis] - b[axis]);
      const mid = Math.floor(box.pixels.length / 2);
      const left = box.pixels.slice(0, mid);
      const right = box.pixels.slice(mid);
      boxes.splice(splitIndex, 1, computeBoxStats(left), computeBoxStats(right));
    }

    const palette = boxes.map(box => {
      let rSum = 0, gSum = 0, bSum = 0;
      const pts = box.pixels;
      for (let i = 0; i < pts.length; i++) {
        rSum += pts[i][0];
        gSum += pts[i][1];
        bSum += pts[i][2];
      }
      return [
        Math.round(rSum / pts.length),
        Math.round(gSum / pts.length),
        Math.round(bSum / pts.length)
      ];
    });

    const activeColors = palette.length;

    // 2 iteraciones de refinamiento K-means perceptual sobre muestra de píxeles
    const step = opaqueColors.length > 6000 ? 2 : 1;
    for (let iter = 0; iter < 2; iter++) {
      const sumsR = new Float64Array(activeColors);
      const sumsG = new Float64Array(activeColors);
      const sumsB = new Float64Array(activeColors);
      const counts = new Uint32Array(activeColors);

      for (let i = 0; i < opaqueColors.length; i += step) {
        const c = opaqueColors[i];
        const r = c[0], g = c[1], b = c[2];
        let bestIdx = 0;
        let minDist = Infinity;
        for (let p = 0; p < activeColors; p++) {
          const pc = palette[p];
          const rMean = (r + pc[0]) * 0.5;
          const dr = r - pc[0], dg = g - pc[1], db = b - pc[2];
          const d = (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
          if (d < minDist) {
            minDist = d;
            bestIdx = p;
          }
        }
        sumsR[bestIdx] += r;
        sumsG[bestIdx] += g;
        sumsB[bestIdx] += b;
        counts[bestIdx]++;
      }

      for (let p = 0; p < activeColors; p++) {
        if (counts[p] > 0) {
          palette[p][0] = Math.round(sumsR[p] / counts[p]);
          palette[p][1] = Math.round(sumsG[p] / counts[p]);
          palette[p][2] = Math.round(sumsB[p] / counts[p]);
        }
      }
    }

    while (palette.length < 255) {
      palette.push([0, 0, 0]);
    }
    // Índice 255 = azul puro (transparencia en GoldSrc WAD3)
    palette.push([0, 0, 255]);
    return palette;
  },

  mapPixelsToPalette(rgbaPixels, w, h, palette, useDithering) {
    const indices = new Uint8Array(w * h);
    const findClosest = (r, g, b) => {
      let minDist = Infinity;
      let best = 0;
      for (let i = 0; i < 255; i++) {
        const p = palette[i];
        const rMean = (r + p[0]) * 0.5;
        const dr = r - p[0], dg = g - p[1], db = b - p[2];
        const d = (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
        if (d < minDist) {
          minDist = d;
          best = i;
          if (d === 0) break;
        }
      }
      return best;
    };

    if (!useDithering) {
      for (let i = 0, px = 0; i < rgbaPixels.length; i += 4, px++) {
        if (rgbaPixels[i + 3] < 128) {
          indices[px] = 255;
        } else {
          indices[px] = findClosest(rgbaPixels[i], rgbaPixels[i + 1], rgbaPixels[i + 2]);
        }
      }
      return indices;
    }

    // Dithering Floyd-Steinberg (fuerza 0.85) respetando píxeles transparentes
    const buf = new Float32Array(w * h * 3);
    const opaque = new Uint8Array(w * h);
    for (let i = 0, px = 0; i < rgbaPixels.length; i += 4, px++) {
      if (rgbaPixels[i + 3] >= 128) {
        opaque[px] = 1;
        buf[px * 3] = rgbaPixels[i];
        buf[px * 3 + 1] = rgbaPixels[i + 1];
        buf[px * 3 + 2] = rgbaPixels[i + 2];
      }
    }

    const strength = 0.85;
    const distribute = (nx, ny, er, eg, eb, factor) => {
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) return;
      const nPx = ny * w + nx;
      if (!opaque[nPx]) return;
      const f = factor * strength;
      const off = nPx * 3;
      buf[off] = Math.max(0, Math.min(255, buf[off] + er * f));
      buf[off + 1] = Math.max(0, Math.min(255, buf[off + 1] + eg * f));
      buf[off + 2] = Math.max(0, Math.min(255, buf[off + 2] + eb * f));
    };

    for (let y = 0; y < h; y++) {
      // Escaneo serpentino (alterna dirección) para evitar artefactos diagonales
      const leftToRight = (y & 1) === 0;
      const xStart = leftToRight ? 0 : w - 1;
      const xEnd = leftToRight ? w : -1;
      const xStep = leftToRight ? 1 : -1;

      for (let x = xStart; x !== xEnd; x += xStep) {
        const px = y * w + x;
        if (!opaque[px]) {
          indices[px] = 255;
          continue;
        }
        const off = px * 3;
        const oldR = buf[off], oldG = buf[off + 1], oldB = buf[off + 2];
        const idx = findClosest(oldR, oldG, oldB);
        indices[px] = idx;

        const pal = palette[idx];
        const er = oldR - pal[0];
        const eg = oldG - pal[1];
        const eb = oldB - pal[2];

        distribute(x + xStep, y, er, eg, eb, 7 / 16);
        distribute(x - xStep, y + 1, er, eg, eb, 3 / 16);
        distribute(x, y + 1, er, eg, eb, 5 / 16);
        distribute(x + xStep, y + 1, er, eg, eb, 1 / 16);
      }
    }

    return indices;
  },

  renderIndexedSprayPreview(w, h, palette, mip0Indices) {
    const canvas = document.getElementById('spray-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = w;
    canvas.height = h;
    const imgData = ctx.createImageData(w, h);
    const out = imgData.data;

    for (let i = 0; i < mip0Indices.length; i++) {
      const idx = mip0Indices[i];
      const off = i * 4;
      if (idx === 255) {
        out[off] = 0;
        out[off + 1] = 0;
        out[off + 2] = 0;
        out[off + 3] = 0;
      } else {
        const c = palette[idx];
        out[off] = c[0];
        out[off + 1] = c[1];
        out[off + 2] = c[2];
        out[off + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  },

  drawSprayToCanvas(imgSrc) {
    const canvas = document.getElementById('spray-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    if (imgSrc) {
      const img = new Image();
      img.onload = () => {
        const maxPixels = parseInt(document.getElementById('spray-max-pixels')?.value || '14336', 10);
        const { w, h } = this.computeOptimalSpraySize(img.width, img.height, maxPixels);
        canvas.width = w;
        canvas.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
      };
      img.src = imgSrc;
    } else {
      canvas.width = 96;
      canvas.height = 96;
      ctx.clearRect(0, 0, 96, 96);
      
      ctx.strokeStyle = 'rgba(0, 255, 136, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 24, 0, Math.PI * 2);
      ctx.stroke();
      
      ctx.fillStyle = 'rgba(0, 255, 136, 0.4)';
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2 - 36, canvas.height / 2);
      ctx.lineTo(canvas.width / 2 - 12, canvas.height / 2);
      ctx.moveTo(canvas.width / 2 + 12, canvas.height / 2);
      ctx.lineTo(canvas.width / 2 + 36, canvas.height / 2);
      ctx.moveTo(canvas.width / 2, canvas.height / 2 - 36);
      ctx.lineTo(canvas.width / 2, canvas.height / 2 - 12);
      ctx.moveTo(canvas.width / 2, canvas.height / 2 + 12);
      ctx.lineTo(canvas.width / 2, canvas.height / 2 + 36);
      ctx.stroke();
    }
  },

  handleSprayFileSelect(file) {
    if (!file) return;
    
    const statusBox = document.getElementById('conversion-status');
    const statusText = document.getElementById('conversion-status-text');
    const downloadWadBtn = document.getElementById('btn-download-wad');
    const dimsVal = document.getElementById('spray-dimensions');
    const pixelsVal = document.getElementById('spray-total-pixels');
    const compatVal = document.getElementById('spray-compatibility');
    
    if (statusBox) statusBox.classList.add('hidden');
    if (downloadWadBtn) downloadWadBtn.disabled = true;
    
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxPixels = parseInt(document.getElementById('spray-max-pixels')?.value || '14336', 10);
        const { w, h } = this.computeOptimalSpraySize(img.width, img.height, maxPixels);
        
        if (dimsVal) dimsVal.textContent = `${w} x ${h} px`;
        if (pixelsVal) pixelsVal.textContent = `${(w * h).toLocaleString('es-AR')} / ${maxPixels.toLocaleString('es-AR')} px`;
        
        const isPointResample = document.getElementById('point-resample')?.checked || false;
        const useDithering = document.getElementById('spray-dither') ? document.getElementById('spray-dither').checked : true;
        const useSharpen = document.getElementById('spray-sharpen') ? document.getElementById('spray-sharpen').checked : true;
        
        try {
          if (statusBox && statusText) {
            statusBox.className = 'conversion-status-box';
            statusBox.classList.remove('hidden');
            statusText.textContent = `Procesando ${file.name} (${w}×${h})...`;
          }
          
          this.convertImageToWad(img, w, h, {
            usePointResample: isPointResample,
            useDithering: useDithering && !isPointResample,
            useSharpen: useSharpen && !isPointResample
          }, (wadArrayBuffer, previewData) => {
            this.wadBuffer = wadArrayBuffer;
            if (previewData) {
              this.renderIndexedSprayPreview(w, h, previewData.palette, previewData.mip0Indices);
            }
            if (downloadWadBtn) downloadWadBtn.disabled = false;
            
            const kb = (wadArrayBuffer.byteLength / 1024).toFixed(1);
            if (statusBox && statusText) {
              statusBox.className = 'conversion-status-box';
              statusText.textContent = `Listo: ${w}×${h} px · ${kb} KB (${file.name})`;
            }
            if (compatVal) compatVal.textContent = `✓ Válido (WAD3 · ${kb} KB)`;
            showToast(`Spray optimizado (${w}×${h} px)`, 'success');
          });
        } catch (err) {
          console.error(err);
          if (statusBox && statusText) {
            statusBox.className = 'conversion-status-box error';
            statusText.textContent = `✗ Error al convertir ${file.name}`;
          }
          if (compatVal) compatVal.textContent = '❌ Error de formato';
          showToast('Error al procesar la imagen', 'error');
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  },

  convertImageToWad(img, w, h, options, callback) {
    const opts = typeof options === 'boolean'
      ? { usePointResample: options, useDithering: !options, useSharpen: !options }
      : options;

    const sizes = [
      { w, h },
      { w: w / 2, h: h / 2 },
      { w: w / 4, h: h / 4 },
      { w: w / 8, h: h / 8 }
    ];

    // Mip 0 con Lanczos3 + Unsharp Mask opcional
    const mip0Rgba = this.resizeImageLanczos3(img, w, h, opts.usePointResample, opts.useSharpen);
    const palette = this.buildPerceptualPalette(mip0Rgba);

    const mipsIndices = [];
    mipsIndices.push(this.mapPixelsToPalette(mip0Rgba, w, h, palette, opts.useDithering));

    // Mips 1..3 generados con Lanczos3/Point y mapeados a la misma paleta
    for (let m = 1; m < 4; m++) {
      const mw = sizes[m].w;
      const mh = sizes[m].h;
      const mipRgba = this.resizeImageLanczos3(img, mw, mh, opts.usePointResample, false);
      mipsIndices.push(this.mapPixelsToPalette(mipRgba, mw, mh, palette, false));
    }

    const mip0Size = w * h;
    const mip1Size = (w / 2) * (h / 2);
    const mip2Size = (w / 4) * (h / 4);
    const mip3Size = (w / 8) * (h / 8);

    const textureDataSize = 40 + mip0Size + mip1Size + mip2Size + mip3Size + 2 + 768;
    const paddingSize = (4 - (textureDataSize % 4)) % 4;
    const alignedTextureSize = textureDataSize + paddingSize;
    const totalBufferSize = 12 + alignedTextureSize + 32;

    const buffer = new ArrayBuffer(totalBufferSize);
    const view = new DataView(buffer);
    const u8 = new Uint8Array(buffer);

    // WAD3 Header
    view.setUint8(0, 0x57); // W
    view.setUint8(1, 0x41); // A
    view.setUint8(2, 0x44); // D
    view.setUint8(3, 0x33); // 3
    view.setUint32(4, 1, true); // numlumps
    view.setUint32(8, 12 + alignedTextureSize, true); // infotableofs

    let offset = 12;
    const name = "{LOGO";
    for (let i = 0; i < 16; i++) {
      view.setUint8(offset + i, i < name.length ? name.charCodeAt(i) : 0);
    }
    offset += 16;

    view.setUint32(offset, w, true); offset += 4;
    view.setUint32(offset, h, true); offset += 4;

    const mip0Offset = 40;
    const mip1Offset = mip0Offset + mip0Size;
    const mip2Offset = mip1Offset + mip1Size;
    const mip3Offset = mip2Offset + mip2Size;
    view.setUint32(offset + 0, mip0Offset, true);
    view.setUint32(offset + 4, mip1Offset, true);
    view.setUint32(offset + 8, mip2Offset, true);
    view.setUint32(offset + 12, mip3Offset, true);
    offset += 16;

    u8.set(mipsIndices[0], offset); offset += mip0Size;
    u8.set(mipsIndices[1], offset); offset += mip1Size;
    u8.set(mipsIndices[2], offset); offset += mip2Size;
    u8.set(mipsIndices[3], offset); offset += mip3Size;

    // Cantidad de colores en paleta (256)
    view.setUint16(offset, 256, true); offset += 2;

    for (let i = 0; i < 256; i++) {
      const color = palette[i];
      u8[offset + i * 3 + 0] = color[0];
      u8[offset + i * 3 + 1] = color[1];
      u8[offset + i * 3 + 2] = color[2];
    }
    offset += 768 + paddingSize;

    // Directory Entry (32 bytes)
    view.setUint32(offset, 12, true);
    view.setUint32(offset + 4, textureDataSize, true);
    view.setUint32(offset + 8, textureDataSize, true);
    view.setUint8(offset + 12, 0x43); // MIPTEX
    view.setUint8(offset + 13, 0);    // sin compresión
    view.setUint16(offset + 14, 0, true);
    for (let i = 0; i < 16; i++) {
      view.setUint8(offset + 16 + i, i < name.length ? name.charCodeAt(i) : 0);
    }

    callback(buffer, { palette, mip0Indices: mipsIndices[0] });
  },

  downloadWadFile() {
    if (!this.wadBuffer) return;
    const blob = new Blob([this.wadBuffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = 'tempdecal.wad';
    a.href = url;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Archivo tempdecal.wad descargado', 'success');
  },

  // ── Download TrackerScheme.res ──
  downloadSchemeFile() {
    const accent = document.getElementById('gui-color-accent')?.value || '#00ff88';
    const windowColor = document.getElementById('gui-color-window')?.value || '#282020';
    const textColor = document.getElementById('gui-color-text')?.value || '#ffffff';

    const hexToRgbaStr = (hex) => {
      let r = parseInt(hex.slice(1, 3), 16);
      let g = parseInt(hex.slice(3, 5), 16);
      let b = parseInt(hex.slice(5, 7), 16);
      return `${r} ${g} ${b} 255`;
    };

    const accentRgb = hexToRgbaStr(accent);
    const windowRgb = hexToRgbaStr(windowColor);
    const textRgb = hexToRgbaStr(textColor);

    const schemeText = `Scheme
{
	Colors
	{
		"BorderBright"			"${accentRgb}"
		"BorderDark"			"40 40 40 255"
		"BorderSelection"		"${accentRgb}"
		"MenuBG"				"${windowRgb}"
		"MenuText"				"${textRgb}"
		"MenuTextSelected"		"${accentRgb}"
		"MenuTextSelectedBG"	"0 0 0 0"
		"WindowBG"				"${windowRgb}"
		"ButtonBG"				"0 0 0 128"
		"ButtonText"			"${textRgb}"
		"ButtonTextSelected"	"${accentRgb}"
	}
}`;

    const blob = new Blob([schemeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TrackerScheme.res';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('TrackerScheme.res descargado ✓', 'success');
  },

  // ── Helper to Download TGA ZIP ──
  downloadTgaZipFile() {
    if (!this.state.guiWallpaperSrc) return;
    if (typeof JSZip === 'undefined') {
      showToast('Cargando compresor ZIP...', 'info');
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
      script.onload = () => {
        this.generateAndDownloadTgaZip();
      };
      script.onerror = () => {
        showToast('Error cargando JSZip. Verifica tu conexión a internet.', 'error');
      };
      document.head.appendChild(script);
    } else {
      this.generateAndDownloadTgaZip();
    }
  },

  // ── Ad Wall and Progress Control ──
  triggerAdAndDownload(filename, description, downloadCallback, isCopy = false) {
    const modal = document.getElementById('download-ad-modal');
    const modalTitleEl = document.getElementById('download-ad-title');
    const fileNameEl = document.getElementById('download-file-name');
    const fileDescEl = document.getElementById('download-file-desc');
    const fileIconEl = document.getElementById('download-file-icon');
    const statusTextEl = document.getElementById('download-ad-status-text');
    const countdownTextEl = document.getElementById('download-ad-countdown-text');
    const progressBarEl = document.getElementById('download-ad-progress');
    const loaderSection = document.getElementById('download-ad-loader-section');
    const actionSection = document.getElementById('download-ad-action-section');
    const adContentEl = document.getElementById('simulated-ad-content');
    const confirmBtn = document.getElementById('download-ad-confirm');
    
    // Copy specific elements
    const fileCard = document.getElementById('download-file-card');
    const copyWrap = document.getElementById('copy-code-preview-wrap');
    const copyCanvas = document.getElementById('copy-preview-canvas');

    if (!modal) return;

    // Toggle copy specific views
    if (isCopy) {
      if (modalTitleEl) modalTitleEl.textContent = 'Preparando copia de archivo';
      if (fileCard) fileCard.classList.add('hidden');
      if (copyWrap) copyWrap.classList.remove('hidden');
    } else {
      if (modalTitleEl) modalTitleEl.textContent = 'Preparando descarga';
      if (fileCard) fileCard.classList.remove('hidden');
      if (copyWrap) copyWrap.classList.add('hidden');
    }

    // Set file details
    if (fileNameEl) fileNameEl.textContent = filename;
    if (fileDescEl) fileDescEl.textContent = description;

    // Determine icon
    let icon = '💾';
    if (filename.endsWith('.cfg')) icon = '📄';
    else if (filename.endsWith('.wad')) icon = '🎨';
    else if (filename.endsWith('.res')) icon = '⚙️';
    else if (filename.endsWith('.zip')) icon = '📦';
    if (fileIconEl) fileIconEl.textContent = icon;

    // Set AdSense block
    if (adContentEl) {
      adContentEl.innerHTML = `
        <ins class="adsbygoogle"
             style="display:block;width:100%;height:100%;"
             data-ad-format="fluid"
             data-ad-layout-key="-7c+eo+1+2-5"
             data-ad-client="ca-pub-3295246390356947"
             data-ad-slot="5660597739"></ins>
      `;
    }

    // Reset UI state
    if (loaderSection) loaderSection.classList.remove('hidden');
    if (actionSection) actionSection.classList.add('hidden');
    if (progressBarEl) progressBarEl.style.width = '0%';
    if (statusTextEl) statusTextEl.textContent = 'Conectando con el servidor de descargas...';
    if (countdownTextEl) countdownTextEl.textContent = '10s';

    // Show modal
    modal.classList.remove('hidden');

    // Trigger AdSense loading after container is visible
    let adsenseLoaded = false;
    if (window.adsbygoogle && typeof window.adsbygoogle.push === 'function') {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        adsenseLoaded = true;
      } catch (e) {
        console.warn("AdSense push failed:", e);
      }
    }

    if (!adsenseLoaded && adContentEl) {
      // Fallback rotating banners
      const ads = [
        `
        <div class="ad-banner-cs-server" id="ad-server-banner">
          <div class="ad-text-section">
            <h4 class="ad-main-text">🏆 SERVIDORES PREMIUM CS 1.6 🏆</h4>
            <p class="ad-sub-text">Ping bajo y anti-cheat. IP: <b>cs.luvia.gg:27015</b> (Click para copiar)</p>
          </div>
          <button class="ad-action-btn">Copiar IP</button>
        </div>
        `,
        `
        <div class="ad-banner-skins-loot" id="ad-skins-banner">
          <div class="ad-text-section">
            <h4 class="ad-main-text">🎁 ¡SORTEO DE SKINS DIARIAS! 🎁</h4>
            <p class="ad-sub-text">Reclama tu tirada gratis de skins de CS:GO/CS2 hoy.</p>
          </div>
          <button class="ad-action-btn">Reclamar</button>
        </div>
        `,
        `
        <div class="ad-banner-fps-booster" id="ad-fps-banner">
          <div class="ad-text-section">
            <h4 class="ad-main-text">🚀 CS 1.6 REGISTRY OPTIMIZER 🚀</h4>
            <p class="ad-sub-text">Optimiza los rates y estabiliza tus FPS en 100 estables.</p>
          </div>
          <button class="ad-action-btn">Optimizar</button>
        </div>
        `
      ];

      const randomAdIndex = Math.floor(Math.random() * ads.length);
      adContentEl.innerHTML = ads[randomAdIndex];

      // Setup click listeners
      const serverBanner = adContentEl.querySelector('#ad-server-banner');
      if (serverBanner) {
        serverBanner.addEventListener('click', (e) => {
          e.preventDefault();
          navigator.clipboard.writeText('cs.luvia.gg:27015').then(() => {
            showToast('✅ IP copiada: cs.luvia.gg:27015. ¡Añádela a favoritos!', 'success');
          });
        });
      }

      const skinsBanner = adContentEl.querySelector('#ad-skins-banner');
      if (skinsBanner) {
        skinsBanner.addEventListener('click', (e) => {
          e.preventDefault();
          showToast('🔗 Abriendo sorteo de skins (simulado)...', 'info');
          window.open('https://store.steampowered.com/app/10/CounterStrike/', '_blank');
        });
      }

      const fpsBanner = adContentEl.querySelector('#ad-fps-banner');
      if (fpsBanner) {
        fpsBanner.addEventListener('click', (e) => {
          e.preventDefault();
          showToast('🔗 Abriendo optimizador FPS (simulado)...', 'info');
          window.open('https://github.com/luviagg/luviagg.github.io', '_blank');
        });
      }
    }

    // Draw copy preview canvas AFTER showing modal to ensure correct clientWidth
    if (isCopy && copyCanvas) {
      const lines = this.generateCFG();
      this.drawCFGToCanvas(copyCanvas, lines);
    }

    // Start countdown and progress animation
    let elapsed = 0;
    const duration = 10000; // 10 seconds
    const intervalTime = 100; // updates every 100ms
    
    if (this.adInterval) clearInterval(this.adInterval);

    this.adInterval = setInterval(() => {
      elapsed += intervalTime;
      const pct = Math.min((elapsed / duration) * 100, 100);
      
      if (progressBarEl) progressBarEl.style.width = `${pct}%`;
      
      const secondsLeft = Math.ceil((duration - elapsed) / 1000);
      if (countdownTextEl) countdownTextEl.textContent = `${Math.max(secondsLeft, 0)}s`;

      // Update status text based on progress
      if (statusTextEl) {
        if (pct < 20) {
          statusTextEl.textContent = 'Conectando de forma segura...';
        } else if (pct < 40) {
          if (filename.endsWith('.cfg')) {
            statusTextEl.textContent = isCopy ? 'Procesando comandos de consola para copia...' : 'Procesando comandos de consola y cvars...';
          } else if (filename.endsWith('.wad')) {
            statusTextEl.textContent = 'Escalando imagen al motor gráfico GoldSrc...';
          } else {
            statusTextEl.textContent = 'Generando estructura de archivos...';
          }
        } else if (pct < 60) {
          if (filename.endsWith('.cfg')) {
            statusTextEl.textContent = isCopy ? 'Compilando binds y alias...' : 'Escribiendo binds de teclado personalizados...';
          } else if (filename.endsWith('.wad')) {
            statusTextEl.textContent = 'Creando paleta de 256 colores para WAD3...';
          } else {
            statusTextEl.textContent = 'Optimizando pesos y empaquetado...';
          }
        } else if (pct < 80) {
          statusTextEl.textContent = 'Verificando firma binaria para protección VAC...';
        } else if (pct < 100) {
          statusTextEl.textContent = '¡Finalizando procesamiento del archivo!';
        } else {
          statusTextEl.textContent = isCopy ? '¡CFG lista para copiar!' : '¡Archivo listo para descargar!';
        }
      }

      if (elapsed >= duration) {
        clearInterval(this.adInterval);
        this.adInterval = null;
        
        // Switch views to show final download button
        if (loaderSection) loaderSection.classList.add('hidden');
        if (actionSection) actionSection.classList.remove('hidden');
      }
    }, intervalTime);

    // Setup action handler
    if (confirmBtn) {
      confirmBtn.innerHTML = isCopy 
        ? '<span>📋</span> ¡COPIAR AL PORTAPAPELES!'
        : '<span>💾</span> ¡DESCARGAR AHORA!';

      const newConfirmBtn = confirmBtn.cloneNode(true);
      confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);

      newConfirmBtn.addEventListener('click', () => {
        downloadCallback();
        modal.classList.add('hidden');
      });
    }
  },

  // ── Draw CFG code directly onto Canvas ──
  drawCFGToCanvas(canvas, lines) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const lineHeight = 18;
    const paddingLeft = 12;
    const paddingTop = 12;
    
    // Font properties
    const font = "12px 'JetBrains Mono', Consolas, 'Courier New', monospace";
    ctx.font = font;
    
    // Calculate width & height
    const width = (canvas.parentElement && canvas.parentElement.clientWidth > 0) ? canvas.parentElement.clientWidth : 800;
    const height = lines.length * lineHeight + paddingTop * 2;
    
    // Scale canvas for high DPI displays (retina)
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);
    
    // Set font again after scaling
    ctx.font = font;
    ctx.textBaseline = 'top';
    
    // Draw background
    ctx.fillStyle = '#0a0f16'; // Dark background matching the editor
    ctx.fillRect(0, 0, width, height);
    
    // Color configuration
    const colors = {
      comment: '#637287',
      bind: '#00ff88',
      keyword: '#ff00ff',
      string: '#ff9d00',
      text: '#ffffff'
    };
    
    lines.forEach((line, index) => {
      const y = paddingTop + index * lineHeight;
      const trimmed = line.trim();
      
      if (trimmed.startsWith('//')) {
        // Entire comment
        ctx.fillStyle = colors.comment;
        ctx.fillText(line, paddingLeft, y);
      } else {
        // Draw syntax highlighted segments
        let x = paddingLeft;
        
        // Simple parser for quoted strings, comments, and words
        const regex = /(\/\/.*)|("([^"]*)")|([^\s"]+)|(\s+)/g;
        let match;
        
        while ((match = regex.exec(line)) !== null) {
          const text = match[0];
          if (match[1]) {
            // Comment segment
            ctx.fillStyle = colors.comment;
            ctx.fillText(text, x, y);
          } else if (match[2]) {
            // Quoted string segment
            ctx.fillStyle = colors.string;
            ctx.fillText(text, x, y);
          } else if (match[4]) {
            // Word segment
            const word = match[4];
            if (word === 'bind' || word === 'unbind' || word === 'alias') {
              ctx.fillStyle = colors.bind;
            } else if (word === 'sensitivity' || word === 'cl_crosshair_color' || word === 'cl_crosshair_size') {
              ctx.fillStyle = colors.keyword;
            } else {
              ctx.fillStyle = colors.text;
            }
            ctx.fillText(text, x, y);
          } else {
            // Whitespace segment
            ctx.fillStyle = colors.text;
            ctx.fillText(text, x, y);
          }
          x += ctx.measureText(text).width;
        }
      }
    });
  },
};

// ================================================================
// GLOBAL FUNCTIONS (called from HTML event handlers)
// ================================================================

function setCvar(modId, cvar, value) {
  APP.setCvar(modId, cvar, value);
  if (modId === 'hud') setTimeout(() => APP.refreshCrosshairPreview(), 50);
}

function setCrosshairBg(bg) {
  APP.state.crosshairBg = bg;
  const container = document.getElementById('body-hud');
  if (container && container.classList.contains('open')) {
    const hudMod = MODULES_CONFIG.find(m => m.id === 'hud');
    container.innerHTML = renderCrosshairPreview(APP.state) + renderCvarModule(hudMod, APP.state);
  }
  APP.refreshCrosshairPreview();
}

function applyPresetVal(modId, cvar, value) {
  APP.setCvar(modId, cvar, value);
  // Update the input field
  const id = `var-${modId}-${cvar.replace(/[\s.]/g,'_')}`;
  const el = document.getElementById(id);
  if (el) {
    if (el.type === 'range') {
      el.value = value;
      const valEl = document.getElementById(id + '-val');
      if (valEl) valEl.textContent = value;
    } else {
      el.value = value;
    }
  }
}

function setChColor(modId, cvar, value, swatch) {
  APP.setCvar(modId, cvar, value);
  // Update active swatch
  swatch.closest('.color-palettes').querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
  swatch.classList.add('active');
  // Update text input
  const id = `var-${modId}-${cvar.replace(/[\s.]/g,'_')}`;
  const el = document.getElementById(id);
  if (el) el.value = value;
  setTimeout(() => APP.refreshCrosshairPreview(), 50);
}

// ================================================================
// KEYBIND EDITOR
// ================================================================
let currentBindKey = null;

function openBindEditor(key) {
  currentBindKey = key;
  const current  = APP.state.keybinds[key] || '';

  // Make modal narrow
  const modalBox = document.querySelector('#modal .modal-box');
  if (modalBox) modalBox.classList.remove('wide');

  document.getElementById('modal-title').textContent = `Bind: ${key}`;

  let categoriesHtml = '';
  const searchId = 'bind-search-' + Date.now();

  for (const [catKey, cat] of Object.entries(BIND_ACTIONS)) {
    const btns = cat.actions.map(action => {
      const isSelected = current === action.cmd;
      return `<button class="action-btn ${isSelected ? 'selected' : ''}"
        onclick="selectAction('${escJs(action.cmd)}',this)"
        title="${escJs(action.desc)}">${action.label}</button>`;
    }).join('');
    categoriesHtml += `
      <div class="action-category" data-category="${catKey}">
        <div class="action-category-title">${cat.label}</div>
        <div class="action-btns">${btns}</div>
      </div>`;
  }

  document.getElementById('modal-body').innerHTML = `
    <div class="bind-editor">
      <div class="bind-editor-key">
        <span class="bind-editor-key-label">Tecla:</span>
        <span class="bind-editor-key-val">${key}</span>
        <span style="color:var(--text-2);font-size:12px;flex:1;">Bind actual:</span>
        <code class="bind-current" id="bind-current-display">${escHtml(current || '— sin bind —')}</code>
      </div>

      <div id="key-listener" class="key-listener-box" onclick="startKeyListener('editor')">
        <span class="pulse-dot"></span>
        <span id="key-listener-text">¿Cambiar tecla? Hace clic acá y presiona cualquier tecla física o mouse</span>
      </div>

      <div class="bind-search-wrap">
        <span class="bind-search-icon">🔍</span>
        <input class="bind-search" id="${searchId}" type="text"
          placeholder="Buscar acción... (ej: jump, shoot, ak47)"
          oninput="filterBindActions(this.value)">
      </div>

      <div class="action-categories" id="bind-action-cats">
        ${categoriesHtml}
      </div>

      <div class="bind-custom-wrap">
        <label class="bind-custom-label">📝 Comando personalizado (podés encadenar con <b style="color:var(--accent)">;</b>)</label>
        <input class="bind-custom-input" id="bind-custom-val" type="text"
          value="${escHtml(current)}"
          placeholder='Ej: ak47; primammo; vesthelm; hegren'
          oninput="updateBindPreview(this.value)"
          onchange="updateBindPreview(this.value)">
        <div class="info-box" style="margin-top:8px;">
          <span class="info-box-icon">💡</span>
          <span>Podés combinar varios comandos separados por <b>;</b> en un solo bind. Por ejemplo: <code style="color:var(--accent)">ak47; primammo; secammo; vesthelm; hegren</code> compra todo de una vez.</span>
        </div>
      </div>

      <div class="bind-editor-actions">
        <button class="btn-unbind" onclick="unbindKey()">🗑️ Quitar Bind</button>
        <button class="btn-save-bind" onclick="saveBind()">✅ Guardar Bind</button>
      </div>
    </div>`;

  document.getElementById('modal').classList.remove('hidden');
}

function filterBindActions(query) {
  const q = query.toLowerCase();
  document.querySelectorAll('.action-category').forEach(cat => {
    let visible = 0;
    cat.querySelectorAll('.action-btn').forEach(btn => {
      const match = btn.textContent.toLowerCase().includes(q) || btn.title.toLowerCase().includes(q);
      btn.style.display = match || !q ? '' : 'none';
      if (match || !q) visible++;
    });
    cat.style.display = visible > 0 ? '' : 'none';
  });
}

function selectAction(cmd, btn) {
  // Deselect all
  document.querySelectorAll('.action-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  const customInput = document.getElementById('bind-custom-val');
  if (customInput) customInput.value = cmd;
  updateBindPreview(cmd);
}

function updateBindPreview(val) {
  const disp = document.getElementById('bind-current-display');
  if (disp) disp.textContent = val || '— sin bind —';
}

function saveBind() {
  const val = document.getElementById('bind-custom-val')?.value?.trim();
  if (!val) { unbindKey(); return; }
  APP.state.keybinds[currentBindKey] = val;
  closeModal();
  // Refresh keyboard panel
  refreshKeyboardPanel();
  APP.generateAndPreview();
  showToast(`Bind guardado: ${currentBindKey} → ${val}`, 'success');
}

function unbindKey() {
  delete APP.state.keybinds[currentBindKey];
  closeModal();
  refreshKeyboardPanel();
  APP.generateAndPreview();
  showToast(`Bind removido: ${currentBindKey}`, 'info');
}

function refreshKeyboardPanel() {
  const body = document.getElementById('body-keybinds');
  if (body && body.classList.contains('open')) {
    body.innerHTML = renderKeyboardModule(APP.state);
  }
}

function resetDefaultBinds() {
  APP.state.keybinds = { ...DEFAULT_KEYBINDS };
  refreshKeyboardPanel();
  APP.generateAndPreview();
  showToast('Binds reseteados a defaults de CS 1.6', 'info');
}

function clearAllBinds() {
  if (!confirm('¿Limpiar todos los binds?')) return;
  APP.state.keybinds = {};
  refreshKeyboardPanel();
  APP.generateAndPreview();
  showToast('Todos los binds eliminados', 'info');
}

// ================================================================
// BUY MENU FUNCTIONS
// ================================================================

function toggleBuyItem(slotIdx, itemCmd, btn) {
  const slot = APP.state.buyBinds[slotIdx];
  if (!slot) return;
  const idx = slot.items.indexOf(itemCmd);
  if (idx === -1) { slot.items.push(itemCmd); }
  else            { slot.items.splice(idx, 1); }
  btn.classList.toggle('selected', slot.items.indexOf(itemCmd) !== -1);
  // Update preview
  const previewEl = document.getElementById(`buy-preview-${slotIdx}`);
  if (previewEl) {
    const itemsCmd = slot.items.join('; ');
    const extraCmd = slot.extra ? `; ${slot.extra}` : '';
    const cmd = (itemsCmd + extraCmd).replace(/^;\s*/, '');
    previewEl.textContent = cmd || '— vacío —';
    previewEl.classList.toggle('has-items', slot.items.length > 0 || !!slot.extra);
    
    // Sync into the unified keyboard mapping registry
    if (slot.key) {
      APP.state.keybinds[slot.key.toUpperCase()] = cmd;
    }
  }
  APP.generateAndPreview();
}

function addBuySlot() {
  const idx = APP.state.buyBinds.length;
  APP.state.buyBinds.push({
    id: `buy_slot_${idx}`,
    key: 'KP_5',
    label: `Slot ${idx + 1}`,
    items: [],
    extra: ""
  });
  // Re-render buy panel
  const body = document.getElementById('body-buymenu');
  if (body) body.innerHTML = renderBuyMenuModule(APP.state);
  APP.generateAndPreview();
}

function removeBuySlot(idx) {
  const slot = APP.state.buyBinds[idx];
  if (slot && slot.key) {
    delete APP.state.keybinds[slot.key.toUpperCase()];
  }
  APP.state.buyBinds.splice(idx, 1);
  const body = document.getElementById('body-buymenu');
  if (body) body.innerHTML = renderBuyMenuModule(APP.state);
  APP.generateAndPreview();
  showToast('Slot de compra eliminado', 'info');
}

function renameBuySlot(idx, name) {
  if (APP.state.buyBinds[idx]) {
    APP.state.buyBinds[idx].label = name;
    APP.generateAndPreview();
  }
}

function pickBuySlotKey(idx) {
  openKeyPicker((key) => {
    const slot = APP.state.buyBinds[idx];
    if (slot) {
      // Remove old key from keybinds registry
      if (slot.key) {
        delete APP.state.keybinds[slot.key.toUpperCase()];
      }
      
      slot.key = key.toUpperCase();
      
      // Save new key mapping in keybinds registry
      const itemsCmd = slot.items.join('; ');
      const extraCmd = slot.extra ? `; ${slot.extra}` : '';
      const cmd = (itemsCmd + extraCmd).replace(/^;\s*/, '');
      APP.state.keybinds[slot.key] = cmd;
    }
    const body = document.getElementById('body-buymenu');
    if (body) body.innerHTML = renderBuyMenuModule(APP.state);
    APP.generateAndPreview();
  });
}

// ================================================================
// ALIAS FUNCTIONS
// ================================================================

function toggleAlias(aliasId, enabled) {
  if (!APP.state.aliases[aliasId]) APP.state.aliases[aliasId] = {};
  APP.state.aliases[aliasId].enabled = enabled;
  // Re-render aliases panel
  const body = document.getElementById('body-aliases');
  if (body) body.innerHTML = renderAliasesModule(APP.state);
  APP.generateAndPreview();
}

function setAliasVal(aliasId, field, value) {
  if (!APP.state.aliases[aliasId]) APP.state.aliases[aliasId] = {};
  APP.state.aliases[aliasId][field] = value;
  // Refresh preview for this alias
  const previewEl = document.getElementById(`alias-preview-${aliasId}`);
  if (previewEl) {
    const aliasDef = PREDEFINED_ALIASES.find(a => a.id === aliasId);
    if (aliasDef) {
      const merged = { ...aliasDef, ...APP.state.aliases[aliasId] };
      previewEl.textContent = aliasDef.generate(merged).join('\n');
    }
  }
  APP.generateAndPreview();
}

function pickAliasKey(aliasId, field) {
  openKeyPicker((key) => {
    setAliasVal(aliasId, field, key);
    const body = document.getElementById('body-aliases');
    if (body) body.innerHTML = renderAliasesModule(APP.state);
    APP.generateAndPreview();
  });
}

// ================================================================
// KEY CAPTURE AND LISTENERS
// ================================================================
let isListeningForKey = false;
let keyListenerTarget = null; // 'picker' or 'editor'

function startKeyListener(targetType) {
  isListeningForKey = true;
  keyListenerTarget = targetType;
  const box = document.getElementById('key-listener');
  if (box) {
    box.classList.add('active');
    document.getElementById('key-listener-text').textContent = '🎯 ESCUCHANDO... Presioná cualquier tecla física de tu teclado, mouse o rueda';
  }
}

function stopKeyListener() {
  isListeningForKey = false;
  const box = document.getElementById('key-listener');
  if (box) {
    box.classList.remove('active');
    if (keyListenerTarget === 'editor') {
      document.getElementById('key-listener-text').textContent = '¿Cambiar tecla? Hace clic acá y presiona cualquier tecla física o mouse';
    } else {
      document.getElementById('key-listener-text').textContent = 'Capturar tecla física: haz clic acá y presiona tu teclado/mouse/rueda';
    }
  }
}

function handleCapturedKey(key) {
  stopKeyListener();
  if (keyListenerTarget === 'picker') {
    selectPickedKey(key);
  } else if (keyListenerTarget === 'editor') {
    closeModal();
    openBindEditor(key);
    showToast(`Tecla capturada: ${key}`, 'success');
  }
}

function mapBrowserKeyToCS(e) {
  const code = e.code;
  const key = e.key;

  // F1-F12
  if (/^F[1-9]$/.test(code) || /^F1[0-2]$/.test(code)) {
    return code;
  }

  // Numpad key mapping
  const numpadMap = {
    Numpad0: 'KP_INS',
    Numpad1: 'KP_END',
    Numpad2: 'KP_DOWNARROW',
    Numpad3: 'KP_PGDN',
    Numpad4: 'KP_LEFTARROW',
    Numpad5: 'KP_5',
    Numpad6: 'KP_RIGHTARROW',
    Numpad7: 'KP_HOME',
    Numpad8: 'KP_UPARROW',
    Numpad9: 'KP_PGUP',
    NumpadDecimal: 'KP_DEL',
    NumpadDivide: 'KP_SLASH',
    NumpadMultiply: 'KP_MULTIPLY',
    NumpadSubtract: 'KP_MINUS',
    NumpadAdd: 'KP_PLUS',
    NumpadEnter: 'KP_ENTER',
  };
  if (numpadMap[code]) return numpadMap[code];

  // Arrow keys
  if (code === 'ArrowUp') return 'UPARROW';
  if (code === 'ArrowDown') return 'DOWNARROW';
  if (code === 'ArrowLeft') return 'LEFTARROW';
  if (code === 'ArrowRight') return 'RIGHTARROW';

  // Modifier/Special keys
  const specMap = {
    Space: 'SPACE',
    Escape: 'ESCAPE',
    Tab: 'TAB',
    ControlLeft: 'CTRL',
    ControlRight: 'RCTRL',
    ShiftLeft: 'SHIFT',
    ShiftRight: 'RSHIFT',
    AltLeft: 'ALT',
    AltRight: 'RALT',
    Enter: 'ENTER',
    Backspace: 'BACKSPACE',
    Insert: 'INS',
    Delete: 'DEL',
    Home: 'HOME',
    End: 'END',
    PageUp: 'PGUP',
    PageDown: 'PGDN',
    ScrollLock: 'SCROLLLOCK',
    Pause: 'PAUSE',
    Backquote: 'GRAVE',
    Minus: 'MINUS',
    Equal: 'EQUALS',
    BracketLeft: 'LEFTBRACKET',
    BracketRight: 'RIGHTBRACKET',
    Semicolon: 'SEMICOLON',
    Quote: 'APOSTROPHE',
    Comma: 'COMMA',
    Period: 'PERIOD',
    Slash: 'SLASH',
    Backslash: 'BACKSLASH',
    CapsLock: 'CAPSLOCK',
  };
  if (specMap[code]) return specMap[code];

  // Letter keys
  if (code.startsWith('Key')) {
    return code.substring(3).toLowerCase();
  }
  // Digit row keys
  if (code.startsWith('Digit')) {
    return code.substring(5);
  }

  // Fallback single characters (e.g. ñ, ç, etc.)
  if (key.length === 1) {
    return key.toLowerCase();
  }

  return null;
}

// ================================================================
// KEY PICKER (generic)
// ================================================================
let keyPickerCallback = null;

function openKeyPicker(callback) {
  keyPickerCallback = callback;

  // Make modal wide to fit the keyboard
  const modalBox = document.querySelector('#modal .modal-box');
  if (modalBox) modalBox.classList.add('wide');

  document.getElementById('modal-title').textContent = 'Elegir Tecla';

  const mouseHtml = MOUSE_KEYS.map(mk => {
    return `<div class="mouse-key" onclick="selectPickedKey('${mk.key}')">
      <span>${mk.icon}</span>
      <span>${mk.label}</span>
    </div>`;
  }).join('');

  document.getElementById('modal-body').innerHTML = `
    <div class="flex flex-col gap-12">
      <div id="key-listener" class="key-listener-box" onclick="startKeyListener('picker')">
        <span class="pulse-dot"></span>
        <span id="key-listener-text">Capturar tecla física: haz clic acá y presiona tu teclado/mouse/rueda</span>
      </div>

      <div class="kb-section-title">⌨️ O selecciona de la distribución visual:</div>
      ${renderFullDesktopKeyboardHTML('selectPickedKey', APP.state.keybinds, false)}

      <div class="kb-section-title" style="margin-top:8px;">🖱️ O selecciona un botón del Mouse:</div>
      <div class="mouse-keys">${mouseHtml}</div>
    </div>`;

  document.getElementById('modal').classList.remove('hidden');
}

function selectPickedKey(key) {
  closeModal();
  if (keyPickerCallback) { keyPickerCallback(key); keyPickerCallback = null; }
}

// ================================================================
// MODAL CLOSE
// ================================================================
function closeModal() {
  stopKeyListener();
  document.getElementById('modal').classList.add('hidden');
  
  // Reset modal width
  const modalBox = document.querySelector('#modal .modal-box');
  if (modalBox) modalBox.classList.remove('wide');
  
  currentBindKey = null;
}

// ================================================================
// CFG SYNTAX HIGHLIGHTING
// ================================================================
function syntaxHighlight(text) {
  const esc = (s) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  return text.split('\n').map(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith('// ===') || trimmed.startsWith('// ───')) {
      return `<span class="cfg-section-hdr">${esc(line)}</span>`;
    }
    if (trimmed.startsWith('//')) {
      return `<span class="cfg-comment">${esc(line)}</span>`;
    }
    if (trimmed.startsWith('bind ')) {
      // bind "KEY" "cmd"
      return line.replace(/^(bind)\s+"([^"]+)"\s+"([^"]*)"(.*)$/, (_, b, key, cmd, rest) =>
        `<span class="cfg-bind">${esc(b)}</span> <span class="cfg-string">"${esc(key)}"</span> <span class="cfg-value">"${esc(cmd)}"</span>${esc(rest)}`
      );
    }
    if (trimmed.startsWith('alias ')) {
      return `<span class="cfg-cmd">${esc(line)}</span>`;
    }
    if (trimmed.startsWith('unbind ')) {
      return `<span class="cfg-bind">${esc(line)}</span>`;
    }
    // cvar "value"
    const m = line.match(/^(\s*\S+)\s+"([^"]*)"(.*)$/);
    if (m) {
      return `<span class="cfg-key">${esc(m[1])}</span> <span class="cfg-string">"</span><span class="cfg-value">${esc(m[2])}</span><span class="cfg-string">"</span>${esc(m[3])}`;
    }
    return esc(line);
  }).join('\n');
}

// ================================================================
// TOAST NOTIFICATIONS
// ================================================================
function showToast(msg, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warn: '⚠️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span class="toast-msg">${escHtml(msg)}</span>`;
  document.getElementById('toasts').appendChild(toast);
  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ================================================================
// HELPERS
// ================================================================
function escJs(str) {
  return String(str || '').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'\\"');
}
function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function scanForTandemConfigs(cfgText) {
  const regex = /exec\s+["']?([^"\s;]+)(?:\.cfg)?["']?/i;
  const match = cfgText.match(regex);
  if (match) {
    return match[1] + '.cfg';
  }
  if (cfgText.includes('load_awp_settings') || cfgText.includes('load_normal_settings')) {
    return 'Luvia-awp.cfg / Luvia.cfg';
  }
  return null;
}

// Expose globally for HTML event handlers
window.setCvar         = setCvar;
window.applyPresetVal  = applyPresetVal;
window.setChColor      = setChColor;
window.openBindEditor  = openBindEditor;
window.selectAction    = selectAction;
window.filterBindActions = filterBindActions;
window.updateBindPreview= updateBindPreview;
window.saveBind        = saveBind;
window.unbindKey       = unbindKey;
window.resetDefaultBinds = resetDefaultBinds;
window.clearAllBinds   = clearAllBinds;
window.toggleBuyItem   = toggleBuyItem;
window.addBuySlot      = addBuySlot;
window.removeBuySlot   = removeBuySlot;
window.renameBuySlot   = renameBuySlot;
window.pickBuySlotKey  = pickBuySlotKey;
window.toggleAlias     = toggleAlias;
window.setAliasVal     = setAliasVal;
window.pickAliasKey    = pickAliasKey;
window.selectPickedKey = selectPickedKey;
window.closeModal      = closeModal;
window.formatRangeVal  = formatRangeVal;
window.startKeyListener = startKeyListener;
window.setCrosshairBg  = setCrosshairBg;
window.APP             = APP;

// ================================================================
// BOOT
// ================================================================
document.addEventListener('DOMContentLoaded', () => APP.init());
