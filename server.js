const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const { execFile } = require('child_process');

const PORT = Number(process.env.PORT) || 3333;
const ROOT_DIR = path.resolve(__dirname);
const INDEX_PATH = path.join(ROOT_DIR, 'app', 'cscfgbuilder', 'index.html');
const HOME_PATH = path.join(ROOT_DIR, 'index.html');
const CLASICA_PATH = path.join(ROOT_DIR, 'clasica.html');
const PROFILE_CONFIG_PATH = path.join(ROOT_DIR, 'js', 'perfil', 'config.js');
const TOOL_PATHS = {
  audio: path.join(ROOT_DIR, 'tools', 'audio-trimmer', 'index.html'),
  gif: path.join(ROOT_DIR, 'tools', 'gif-generator', 'index.html')
};
const MAX_BODY_BYTES = 1024 * 1024;

const START_MARKER = '<div id="social-networks-dynamic-section">';
const END_MARKER = '<div class="sidebar-footer">';

const CLASICA_SOCIALS_START = '<!-- CLASICA_SOCIALS_START -->';
const CLASICA_SOCIALS_END = '<!-- CLASICA_SOCIALS_END -->';
const CLASICA_APPS_START = '<!-- CLASICA_APPS_START -->';
const CLASICA_APPS_END = '<!-- CLASICA_APPS_END -->';

const PUBLISH_PATHS = [
  'index.html',
  'clasica.html',
  'js/perfil/config.js',
  'app/cscfgbuilder/index.html',
  'tools/audio-trimmer/index.html',
  'tools/gif-generator/index.html'
];

const FULL_PUBLISH_PATHS = [
  'index.html',
  'sobre-mi.html',
  'clasica.html',
  'admin.html',
  'style.css',
  '404.html',
  'robots.txt',
  'sitemap.xml',
  'ads.txt',
  'css',
  'js',
  'chat',
  'img',
  'app/cscfgbuilder',
  'app/cuantofalta',
  'app/miniapps',
  'app/pixel',
  'tools/audio-trimmer',
  'tools/gif-generator',
  'server.js',
  'package.json',
  'AGENTS.md',
  'NOTAS.md',
  'NOTA-ANTIGRAVITY.md',
  'PERFIL.md'
];

const SOCIAL_ICONS = new Set(['tiktok', 'instagram', 'facebook', 'x', 'discord', 'onlyfans']);
const PROJECT_ICONS = new Set(['crosshair', 'spray', 'scissors', 'film', 'calendar', 'sparkles', 'grid']);
const CTA_VARIANTS = new Set(['primary', 'ghost']);

const FA_SOCIAL_ICONS = {
  tiktok: 'fa-brands fa-tiktok',
  instagram: 'fa-brands fa-instagram',
  facebook: 'fa-brands fa-facebook',
  x: 'fa-brands fa-x-twitter',
  discord: 'fa-brands fa-discord',
  onlyfans: 'fa-solid fa-fire'
};

const FA_PROJECT_ICONS = {
  crosshair: 'fa-solid fa-crosshair',
  spray: 'fa-solid fa-spray-can-sparkles',
  scissors: 'fa-solid fa-scissors',
  film: 'fa-solid fa-film',
  calendar: 'fa-solid fa-calendar-days',
  sparkles: 'fa-solid fa-wand-magic-sparkles',
  grid: 'fa-solid fa-border-all'
};

const DEFAULT_ACCENTS = [
  { id: 'pink', label: 'Rosa neón', bg: '#07090f' },
  { id: 'cyan', label: 'Cian', bg: '#040b12' },
  { id: 'lime', label: 'Verde', bg: '#06100b' }
];

const ALLOWED_STYLES = new Set([
  'neon-pink-text',
  'neon-cyan-text',
  'neon-green-text',
  'neon-yellow-text'
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, res, callback) {
  let body = '';
  let size = 0;
  let aborted = false;

  req.on('data', chunk => {
    if (aborted) return;
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      aborted = true;
      sendJson(res, 413, { success: false, error: 'Cuerpo de la petición demasiado grande.' });
      req.destroy();
      return;
    }
    body += chunk.toString('utf8');
  });

  req.on('end', () => {
    if (aborted) return;
    if (!body.trim()) return callback(null, {});
    try {
      callback(null, JSON.parse(body));
    } catch (e) {
      sendJson(res, 400, { success: false, error: 'JSON inválido.' });
    }
  });

  req.on('error', () => {
    if (!aborted) sendJson(res, 400, { success: false, error: 'Error leyendo la petición.' });
  });
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeEntities(value) {
  return String(value == null ? '' : value)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripTags(value) {
  return decodeEntities(String(value == null ? '' : value).replace(/<[^>]*>/g, '')).trim();
}

function cleanText(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function sanitizeUrl(raw) {
  const url = String(raw == null ? '' : raw).trim();
  if (!url || url === '#') return '#';
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
  return null;
}

function sanitizeLink(raw) {
  const value = String(raw == null ? '' : raw).trim();
  if (!value || value === '#') return '#';
  if (/^https?:\/\/[^\s]+$/i.test(value)) return value;
  if (/^#[a-zA-Z0-9_-]+$/.test(value)) return value;
  if (/^[a-zA-Z0-9][a-zA-Z0-9/_.?=&%#-]*$/.test(value) && !value.includes('..')) return value;
  return null;
}

function sanitizeAssetPath(raw) {
  const value = String(raw == null ? '' : raw).trim();
  if (!value) return '';
  if (/^https?:\/\/[^\s]+$/i.test(value)) return value;
  if (/^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/.test(value) && !value.includes('..')) return value;
  return null;
}

function hexToRgbTriplet(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!match) return '255 255 255';
  const int = parseInt(match[1], 16);
  return `${(int >> 16) & 255} ${(int >> 8) & 255} ${int & 255}`;
}

function readText(filePath, label) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    throw new Error(`No se pudo leer ${label}: ${err.message}`);
  }
}

function parseProfileConfig(source) {
  const code = String(source)
    .replace(/export\s+const\s+/g, 'const ')
    + '\n;({ profile, socials, projects, accents });';

  const sandbox = Object.create(null);
  const context = vm.createContext(sandbox, {
    codeGeneration: { strings: false, wasm: false }
  });
  const result = vm.runInContext(code, context, { timeout: 1000 });
  return JSON.parse(JSON.stringify(result));
}

function readMetaContent(html, name) {
  const match = html.match(new RegExp(`<meta\\s+name="${name}"\\s+content="([^"]*)"`, 'i'));
  return match ? decodeEntities(match[1]) : '';
}

function readPropertyContent(html, property) {
  const match = html.match(new RegExp(`<meta\\s+property="${property}"\\s+content="([^"]*)"`, 'i'));
  return match ? decodeEntities(match[1]) : '';
}

function getSeo(html) {
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i);
  return {
    title: titleMatch ? stripTags(titleMatch[1]) : '',
    description: readMetaContent(html, 'description'),
    canonical: canonicalMatch ? decodeEntities(canonicalMatch[1]) : '',
    ogImage: readPropertyContent(html, 'og:image')
  };
}

function applySeo(html, seo) {
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(seo.title)}</title>`);

  const attrs = [
    [/(<meta\s+name="description"\s+content=")[^"]*(")/i, seo.description],
    [/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, seo.canonical],
    [/(<meta\s+property="og:title"\s+content=")[^"]*(")/i, seo.title],
    [/(<meta\s+property="og:description"\s+content=")[^"]*(")/i, seo.description],
    [/(<meta\s+property="og:url"\s+content=")[^"]*(")/i, seo.canonical],
    [/(<meta\s+property="og:image"\s+content=")[^"]*(")/i, seo.ogImage],
    [/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/i, seo.title],
    [/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/i, seo.description],
    [/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/i, seo.ogImage]
  ];

  attrs.forEach(([re, value]) => {
    out = out.replace(re, (match, prefix, suffix) => prefix + escapeHtml(value) + suffix);
  });

  return out;
}

function getBuilderTexts(html) {
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const subMatch = html.match(/<span class="logo-sub" id="logo-sub">([\s\S]*?)<\/span>/i);
  return {
    title: titleMatch ? stripTags(titleMatch[1]) : '',
    description: readMetaContent(html, 'description'),
    logoSub: subMatch ? stripTags(subMatch[1]) : ''
  };
}

function applyBuilderTexts(html, texts) {
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(texts.title)}</title>`);

  out = out.replace(
    /(<meta\s+name="description"\s+content=")[^"]*(")/i,
    (match, prefix, suffix) => prefix + escapeHtml(texts.description) + suffix
  );

  out = out.replace(
    /(<span class="logo-sub" id="logo-sub">)[\s\S]*?(<\/span>)/i,
    (match, prefix, suffix) => prefix + escapeHtml(texts.logoSub) + suffix
  );

  return out;
}

function getClasica(html) {
  const badgeMatch = html.match(/<span id="clasica-badge">([\s\S]*?)<\/span>/i);
  return {
    badge: badgeMatch ? stripTags(badgeMatch[1]) : '',
    seo: getSeo(html)
  };
}

function buildClasicaSocials(socials) {
  return socials.map(social => {
    const icon = FA_SOCIAL_ICONS[social.icon] || FA_SOCIAL_ICONS.tiktok;
    return `        <a href="${escapeHtml(social.url)}"${social.url === '#' ? '' : ' target="_blank" rel="noopener noreferrer"'} class="cyber-card ${escapeHtml(social.icon)}-card">
          <div class="card-icon-wrap">
            <i class="${icon}"></i>
          </div>
          <div class="card-content">
            <span class="card-title">${escapeHtml(social.name)}</span>
            <span class="card-handle">${escapeHtml(social.handle)}</span>
          </div>
          <div class="card-arrow"><i class="fa-solid fa-arrow-up-right-from-square"></i></div>
        </a>`;
  }).join('\n\n');
}

function buildClasicaApps(projects) {
  return projects.map(project => {
    const icon = FA_PROJECT_ICONS[project.icon] || FA_PROJECT_ICONS.crosshair;
    const href = project.href === '#' ? '#' : project.href;
    const external = /^https?:\/\//i.test(href);
    return `        <a href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''} class="app-card">
          <div class="app-icon-wrap">
            <i class="${icon}"></i>
          </div>
          <div class="app-info">
            <div class="app-title-row">
              <h3 class="app-name">${escapeHtml(project.name)}</h3>
              <span class="app-chip">ONLINE</span>
            </div>
            <p class="app-desc">${escapeHtml(project.desc)}</p>
          </div>
          <div class="app-arrow-indicator">
            <i class="fa-solid fa-arrow-right"></i>
          </div>
        </a>`;
  }).join('\n\n');
}

function replaceBetween(html, startMarker, endMarker, content, label) {
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(`No se encontraron los marcadores de ${label} en clasica.html.`);
  }
  return html.substring(0, startIdx + startMarker.length) +
    '\n' + content + '\n\n        ' +
    html.substring(endIdx);
}

function applyClasica(html, site, clasica) {
  let out = applySeo(html, clasica.seo);

  out = out.replace(
    /(<span class="neon-text-pink" id="clasica-first">)[\s\S]*?(<\/span>)/i,
    (match, prefix, suffix) => prefix + escapeHtml(site.profile.first) + suffix
  );
  out = out.replace(
    /(<span class="neon-text-blue" id="clasica-last">)[\s\S]*?(<\/span>)/i,
    (match, prefix, suffix) => prefix + escapeHtml(site.profile.last) + suffix
  );
  out = out.replace(
    /(<p class="hero-subtitle" id="clasica-role">)[\s\S]*?(<\/p>)/i,
    (match, prefix, suffix) => prefix + escapeHtml(site.profile.role) + suffix
  );
  out = out.replace(
    /(<p class="profile-bio-text" id="clasica-bio">)[\s\S]*?(<\/p>)/i,
    (match, prefix, suffix) => prefix + '\n          ' + escapeHtml(site.profile.bio) + '\n        ' + suffix
  );
  out = out.replace(
    /(<span id="clasica-badge">)[\s\S]*?(<\/span>)/i,
    (match, prefix, suffix) => prefix + escapeHtml(clasica.badge) + suffix
  );

  out = replaceBetween(
    out, CLASICA_SOCIALS_START, CLASICA_SOCIALS_END,
    buildClasicaSocials(site.socials), 'redes'
  );
  out = replaceBetween(
    out, CLASICA_APPS_START, CLASICA_APPS_END,
    buildClasicaApps(site.projects), 'proyectos'
  );

  return out;
}

function getTool(html) {
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const panelTitleMatch = html.match(/<h2 class="panel-title">([\s\S]*?)<\/h2>/i);
  const panelSubMatch = html.match(/<p class="panel-subtitle">([\s\S]*?)<\/p>/i);
  return {
    title: titleMatch ? stripTags(titleMatch[1]) : '',
    description: readMetaContent(html, 'description'),
    panelTitle: panelTitleMatch ? stripTags(panelTitleMatch[1]) : '',
    panelSubtitle: panelSubMatch ? stripTags(panelSubMatch[1]) : ''
  };
}

function applyTool(html, tool) {
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(tool.title)}</title>`);

  if (tool.description) {
    if (/<meta\s+name="description"/i.test(out)) {
      out = out.replace(
        /(<meta\s+name="description"\s+content=")[^"]*(")/i,
        (match, prefix, suffix) => prefix + escapeHtml(tool.description) + suffix
      );
    } else {
      out = out.replace(
        /(<title>[\s\S]*?<\/title>)/i,
        (match) => match + `\n  <meta name="description" content="${escapeHtml(tool.description)}">`
      );
    }
  }

  out = out.replace(
    /(<h2 class="panel-title">)[\s\S]*?(<\/h2>)/i,
    (match, prefix, suffix) => prefix + escapeHtml(tool.panelTitle) + suffix
  );

  out = out.replace(
    /(<p class="panel-subtitle">)[\s\S]*?(<\/p>)/i,
    (match, prefix, suffix) => prefix + escapeHtml(tool.panelSubtitle) + suffix
  );

  return out;
}

function getSite() {
  const parsed = parseProfileConfig(readText(PROFILE_CONFIG_PATH, 'js/perfil/config.js'));
  const homeHtml = readText(HOME_PATH, 'index.html');
  const clasicaHtml = readText(CLASICA_PATH, 'clasica.html');
  const builderHtml = readText(INDEX_PATH, 'app/cscfgbuilder/index.html');

  return {
    profile: parsed.profile,
    socials: parsed.socials,
    projects: parsed.projects,
    seo: getSeo(homeHtml),
    clasica: getClasica(clasicaHtml),
    builder: getBuilderTexts(builderHtml),
    tools: {
      audio: getTool(readText(TOOL_PATHS.audio, 'tools/audio-trimmer/index.html')),
      gif: getTool(readText(TOOL_PATHS.gif, 'tools/gif-generator/index.html'))
    }
  };
}

function validateSite(data) {
  const errors = [];
  const source = data && typeof data === 'object' ? data : {};
  const profileSource = source.profile && typeof source.profile === 'object' ? source.profile : {};

  const first = cleanText(profileSource.first, 30);
  const last = cleanText(profileSource.last, 30);
  const role = cleanText(profileSource.role, 90);
  const bio = cleanText(profileSource.bio, 500);
  const status = cleanText(profileSource.status, 70);
  const about = cleanText(profileSource.about, 1500);
  const avatar = sanitizeAssetPath(profileSource.avatar);

  if (!first) errors.push('Portada: el nombre es obligatorio.');
  if (!last) errors.push('Portada: el apellido o marca es obligatorio.');
  if (avatar === null) errors.push('Portada: la ruta del avatar es inválida.');

  const badges = (Array.isArray(profileSource.badges) ? profileSource.badges : [])
    .map(badge => cleanText(badge, 30))
    .filter(Boolean)
    .slice(0, 12);

  const ctas = [];
  const rawCtas = Array.isArray(profileSource.ctas) ? profileSource.ctas : [];
  if (rawCtas.length > 6) errors.push('Portada: máximo 6 botones CTA.');
  rawCtas.slice(0, 6).forEach((cta, i) => {
    const item = cta && typeof cta === 'object' ? cta : {};
    const label = cleanText(item.label, 40);
    const href = sanitizeLink(item.href);
    const variant = CTA_VARIANTS.has(item.variant) ? item.variant : 'primary';
    if (!label) errors.push(`Portada: el botón ${i + 1} no tiene texto.`);
    if (href === null) errors.push(`Portada: el botón ${i + 1} tiene una URL inválida.`);
    ctas.push({ label, href: href === null ? '#' : href, variant });
  });

  const facts = [];
  const rawFacts = Array.isArray(profileSource.facts) ? profileSource.facts : [];
  if (rawFacts.length > 10) errors.push('Portada: máximo 10 datos rápidos.');
  rawFacts.slice(0, 10).forEach((fact, i) => {
    const item = fact && typeof fact === 'object' ? fact : {};
    const label = cleanText(item.label, 30);
    const value = cleanText(item.value, 60);
    if (!label && !value) return;
    if (!label) errors.push(`Portada: el dato ${i + 1} no tiene etiqueta.`);
    facts.push({ label, value });
  });

  const socials = [];
  const rawSocials = Array.isArray(source.socials) ? source.socials : [];
  if (rawSocials.length > 12) errors.push('Redes: máximo 12 redes.');
  rawSocials.slice(0, 12).forEach((social, i) => {
    const item = social && typeof social === 'object' ? social : {};
    const name = cleanText(item.name, 40);
    const handle = cleanText(item.handle, 60);
    const url = sanitizeLink(item.url);
    const icon = SOCIAL_ICONS.has(item.icon) ? item.icon : '';
    const color = /^#[0-9a-f]{6}$/i.test(String(item.color || ''))
      ? String(item.color).toLowerCase()
      : '#ffffff';
    const rgbParts = String(item.rgb || '').trim().split(/\s+/).map(Number);
    const rgb = rgbParts.length === 3 && rgbParts.every(n => Number.isInteger(n) && n >= 0 && n <= 255)
      ? rgbParts.join(' ')
      : hexToRgbTriplet(color);
    if (!name) errors.push(`Redes ${i + 1}: falta el nombre.`);
    if (url === null) errors.push(`Redes ${i + 1}: URL inválida (usá http(s):// o #).`);
    if (!icon) errors.push(`Redes ${i + 1}: el ícono no es válido.`);
    socials.push({
      name,
      handle,
      url: url === null ? '#' : url,
      icon: icon || 'tiktok',
      color,
      rgb
    });
  });

  const projects = [];
  const rawProjects = Array.isArray(source.projects) ? source.projects : [];
  if (rawProjects.length > 20) errors.push('Proyectos: máximo 20.');
  rawProjects.slice(0, 20).forEach((project, i) => {
    const item = project && typeof project === 'object' ? project : {};
    const name = cleanText(item.name, 80);
    const desc = cleanText(item.desc, 220);
    const href = sanitizeLink(item.href);
    const icon = PROJECT_ICONS.has(item.icon) ? item.icon : '';
    if (!name) errors.push(`Proyectos ${i + 1}: falta el nombre.`);
    if (href === null) errors.push(`Proyectos ${i + 1}: enlace inválido.`);
    if (!icon) errors.push(`Proyectos ${i + 1}: el ícono no es válido.`);
    projects.push({
      name,
      desc,
      href: href === null ? '#' : href,
      icon: icon || 'crosshair'
    });
  });

  const seoSource = source.seo && typeof source.seo === 'object' ? source.seo : {};
  const seoTitle = cleanText(seoSource.title, 70);
  const seoDescription = cleanText(seoSource.description, 200);
  const canonicalRaw = String(seoSource.canonical == null ? '' : seoSource.canonical).trim();
  const canonical = /^https?:\/\/[^\s]+$/i.test(canonicalRaw) ? canonicalRaw : null;
  const ogImage = sanitizeAssetPath(seoSource.ogImage);

  if (!seoTitle) errors.push('SEO: el título es obligatorio.');
  if (canonical === null) errors.push('SEO: la URL canónica debe empezar con http(s)://.');
  if (!ogImage) errors.push('SEO: la imagen social es obligatoria.');

  const clasicaSource = source.clasica && typeof source.clasica === 'object' ? source.clasica : {};
  const clasicaBadge = cleanText(clasicaSource.badge, 40);
  const clasicaSeoSource = clasicaSource.seo && typeof clasicaSource.seo === 'object' ? clasicaSource.seo : {};
  const clasicaTitle = cleanText(clasicaSeoSource.title, 70);
  const clasicaDescription = cleanText(clasicaSeoSource.description, 200);
  const clasicaCanonicalRaw = String(clasicaSeoSource.canonical == null ? '' : clasicaSeoSource.canonical).trim();
  const clasicaCanonical = /^https?:\/\/[^\s]+$/i.test(clasicaCanonicalRaw) ? clasicaCanonicalRaw : null;
  const clasicaImage = sanitizeAssetPath(clasicaSeoSource.ogImage);

  if (!clasicaTitle) errors.push('Portada clásica: el título SEO es obligatorio.');
  if (clasicaCanonical === null) errors.push('Portada clásica: la URL canónica debe empezar con http(s)://.');
  if (!clasicaImage) errors.push('Portada clásica: la imagen social es obligatoria.');

  const builderSource = source.builder && typeof source.builder === 'object' ? source.builder : {};
  const builderTitle = cleanText(builderSource.title, 100);
  const builderDescription = cleanText(builderSource.description, 250);
  const builderLogoSub = cleanText(builderSource.logoSub, 50);

  if (!builderTitle) errors.push('Builder: el título de la página es obligatorio.');

  const toolsSource = source.tools && typeof source.tools === 'object' ? source.tools : {};
  const tools = {};
  [['audio', 'Audio Trimmer'], ['gif', 'GIF Maker']].forEach(([key, label]) => {
    const raw = toolsSource[key] && typeof toolsSource[key] === 'object' ? toolsSource[key] : {};
    const title = cleanText(raw.title, 100);
    const description = cleanText(raw.description, 250);
    const panelTitle = cleanText(raw.panelTitle, 80);
    const panelSubtitle = cleanText(raw.panelSubtitle, 160);
    if (!title) errors.push(`Herramientas (${label}): el título de la página es obligatorio.`);
    tools[key] = { title, description, panelTitle, panelSubtitle };
  });

  if (errors.length) return { errors, site: null };

  return {
    errors: [],
    site: {
      profile: {
        first,
        last,
        role,
        bio,
        avatar: avatar || 'img/1.webp',
        status,
        badges,
        ctas,
        about,
        facts
      },
      socials,
      projects,
      seo: {
        title: seoTitle,
        description: seoDescription,
        canonical: canonical || '',
        ogImage: ogImage || ''
      },
      clasica: {
        badge: clasicaBadge,
        seo: {
          title: clasicaTitle,
          description: clasicaDescription,
          canonical: clasicaCanonical || '',
          ogImage: clasicaImage || ''
        }
      },
      builder: {
        title: builderTitle,
        description: builderDescription,
        logoSub: builderLogoSub
      },
      tools
    }
  };
}

function buildConfigJs(site, accents) {
  const q = value => JSON.stringify(String(value == null ? '' : value));
  const lines = [];

  lines.push('/* =========================================================');
  lines.push('   CONFIG — única fuente de verdad de los datos del perfil.');
  lines.push('   Generado por admin.html; los cambios manuales se sobrescriben.');
  lines.push('   ========================================================= */');
  lines.push('');
  lines.push('export const profile = {');
  lines.push(`  first: ${q(site.profile.first)},`);
  lines.push(`  last: ${q(site.profile.last)},`);
  lines.push(`  role: ${q(site.profile.role)},`);
  lines.push(`  bio: ${q(site.profile.bio)},`);
  lines.push(`  avatar: ${q(site.profile.avatar)},`);
  lines.push(`  status: ${q(site.profile.status)},`);
  lines.push('  badges: [');
  site.profile.badges.forEach((badge, i, arr) => {
    lines.push(`    ${q(badge)}${i < arr.length - 1 ? ',' : ''}`);
  });
  lines.push('  ],');
  lines.push('  ctas: [');
  site.profile.ctas.forEach((cta, i, arr) => {
    const comma = i < arr.length - 1 ? ',' : '';
    lines.push(`    { label: ${q(cta.label)}, href: ${q(cta.href)}, variant: ${q(cta.variant)} }${comma}`);
  });
  lines.push('  ],');
  lines.push(`  about: ${q(site.profile.about)},`);
  lines.push('  facts: [');
  site.profile.facts.forEach((fact, i, arr) => {
    const comma = i < arr.length - 1 ? ',' : '';
    lines.push(`    { label: ${q(fact.label)}, value: ${q(fact.value)} }${comma}`);
  });
  lines.push('  ]');
  lines.push('};');
  lines.push('');
  lines.push('export const socials = [');
  site.socials.forEach((social, i, arr) => {
    lines.push('  {');
    lines.push(`    name: ${q(social.name)},`);
    lines.push(`    handle: ${q(social.handle)},`);
    lines.push(`    url: ${q(social.url)},`);
    lines.push(`    icon: ${q(social.icon)},`);
    lines.push(`    color: ${q(social.color)},`);
    lines.push(`    rgb: ${q(social.rgb)}`);
    lines.push(`  }${i < arr.length - 1 ? ',' : ''}`);
  });
  lines.push('];');
  lines.push('');
  lines.push('export const projects = [');
  site.projects.forEach((project, i, arr) => {
    lines.push('  {');
    lines.push(`    name: ${q(project.name)},`);
    lines.push(`    desc: ${q(project.desc)},`);
    lines.push(`    href: ${q(project.href)},`);
    lines.push(`    icon: ${q(project.icon)}`);
    lines.push(`  }${i < arr.length - 1 ? ',' : ''}`);
  });
  lines.push('];');
  lines.push('');
  lines.push('export const accents = [');
  const safeAccents = Array.isArray(accents) && accents.length ? accents : DEFAULT_ACCENTS;
  safeAccents.forEach((accent, i, arr) => {
    const item = accent && typeof accent === 'object' ? accent : {};
    const comma = i < arr.length - 1 ? ',' : '';
    lines.push(`  { id: ${q(item.id || 'pink')}, label: ${q(item.label || 'Rosa neón')}, bg: ${q(item.bg || '#07090f')} }${comma}`);
  });
  lines.push('];');
  lines.push('');

  return lines.join('\n');
}

function applyNetworkConfig(html, config) {
  const startIdx = html.indexOf(START_MARKER);
  const endIdx = html.indexOf(END_MARKER);

  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error('No se encontraron los marcadores del sidebar en index.html.');
  }

  let out = html.substring(0, startIdx) +
    buildDynamicBlock(config.sections) + '\n        </div>\n\n        ' +
    html.substring(endIdx);

  if (config.adsenseClient) {
    out = out.replace(/client=ca-pub-\d+/, 'client=' + config.adsenseClient);
  }

  if (config.adblockTitle) {
    out = out.replace(
      /(<div id="adblock-modal"[\s\S]*?<h2[^>]*>)([\s\S]*?)(<\/h2>)/,
      (match, prefix, _old, suffix) => prefix + '\n        ' + escapeHtml(config.adblockTitle) + '\n      ' + suffix
    );
  }

  if (config.adblockMsg) {
    out = out.replace(
      /(<div id="adblock-modal"[\s\S]*?<\/h2>\s*<p[^>]*>)([\s\S]*?)(<\/p>)/,
      (match, prefix, _old, suffix) => prefix + '\n        ' + escapeHtml(config.adblockMsg) + '\n      ' + suffix
    );
  }

  return out;
}

function saveAllFiles(networksConfig, site) {
  let builderHtml = applyNetworkConfig(
    readText(INDEX_PATH, 'app/cscfgbuilder/index.html'),
    networksConfig
  );
  builderHtml = applyBuilderTexts(builderHtml, site.builder);

  const homeHtml = applySeo(readText(HOME_PATH, 'index.html'), site.seo);
  const clasicaHtml = applyClasica(readText(CLASICA_PATH, 'clasica.html'), site, site.clasica);
  const audioHtml = applyTool(readText(TOOL_PATHS.audio, 'tools/audio-trimmer/index.html'), site.tools.audio);
  const gifHtml = applyTool(readText(TOOL_PATHS.gif, 'tools/gif-generator/index.html'), site.tools.gif);

  const configSource = readText(PROFILE_CONFIG_PATH, 'js/perfil/config.js');
  let accents = DEFAULT_ACCENTS;
  try {
    accents = parseProfileConfig(configSource).accents || DEFAULT_ACCENTS;
  } catch (err) {
    accents = DEFAULT_ACCENTS;
  }

  const configJs = buildConfigJs(site, accents);
  parseProfileConfig(configJs);

  fs.writeFileSync(INDEX_PATH + '.bak', fs.readFileSync(INDEX_PATH));
  fs.writeFileSync(HOME_PATH + '.bak', fs.readFileSync(HOME_PATH));
  fs.writeFileSync(CLASICA_PATH + '.bak', fs.readFileSync(CLASICA_PATH));
  fs.writeFileSync(PROFILE_CONFIG_PATH + '.bak', fs.readFileSync(PROFILE_CONFIG_PATH));
  fs.writeFileSync(TOOL_PATHS.audio + '.bak', fs.readFileSync(TOOL_PATHS.audio));
  fs.writeFileSync(TOOL_PATHS.gif + '.bak', fs.readFileSync(TOOL_PATHS.gif));

  fs.writeFileSync(INDEX_PATH, builderHtml, 'utf8');
  fs.writeFileSync(HOME_PATH, homeHtml, 'utf8');
  fs.writeFileSync(CLASICA_PATH, clasicaHtml, 'utf8');
  fs.writeFileSync(PROFILE_CONFIG_PATH, configJs, 'utf8');
  fs.writeFileSync(TOOL_PATHS.audio, audioHtml, 'utf8');
  fs.writeFileSync(TOOL_PATHS.gif, gifHtml, 'utf8');

  return {
    networks: getConfig(builderHtml),
    site: getSite()
  };
}

/* ------------------------------------------------------------------ */
/* Lectura / escritura de la configuración del sidebar                 */
/* ------------------------------------------------------------------ */

function getAdblockRegion(html) {
  const start = html.indexOf('<div id="adblock-modal"');
  if (start === -1) return '';
  const end = html.indexOf('</body>', start);
  return html.slice(start, end === -1 ? html.length : end);
}

function getConfig(html) {
  const config = {
    sections: [],
    adsenseClient: '',
    adblockTitle: '',
    adblockMsg: ''
  };

  const startIdx = html.indexOf(START_MARKER);
  const endIdx = html.indexOf(END_MARKER);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const block = html.slice(startIdx, endIdx);
    const sectionRegex = /<div class="sidebar-section-label\s+([\w-]+)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<ul[^>]*>([\s\S]*?)<\/ul>/g;
    let sectionMatch;

    while ((sectionMatch = sectionRegex.exec(block)) !== null) {
      const styleColor = ALLOWED_STYLES.has(sectionMatch[1]) ? sectionMatch[1] : 'neon-pink-text';
      const title = stripTags(sectionMatch[2]);
      const links = [];
      const linkRegex = /<a\s+([^>]*)>([\s\S]*?)<\/a>/g;
      let linkMatch;

      while ((linkMatch = linkRegex.exec(sectionMatch[3])) !== null) {
        const attrs = linkMatch[1];
        const inner = linkMatch[2];
        const hrefMatch = attrs.match(/href="([^"]*)"/i);
        let url = hrefMatch ? hrefMatch[1] : '#';
        if (url === '#' || /onclick=/i.test(attrs)) url = '#';

        const spanMatch = inner.match(/<span>([\s\S]*?)<\/span>/);
        const icon = spanMatch ? stripTags(spanMatch[1]) : '';
        const label = stripTags(inner.replace(/<span>[\s\S]*?<\/span>/, ''));

        links.push({ icon, label, url });
      }

      config.sections.push({ title, styleColor, links });
    }
  }

  const clientMatch = html.match(/client=(ca-pub-\d+)/);
  if (clientMatch) config.adsenseClient = clientMatch[1];

  const adblockRegion = getAdblockRegion(html);
  if (adblockRegion) {
    const titleMatch = adblockRegion.match(/<h2[^>]*>([\s\S]*?)<\/h2>/);
    if (titleMatch) config.adblockTitle = stripTags(titleMatch[1]);

    const msgMatch = adblockRegion.match(/<\/h2>\s*<p[^>]*>([\s\S]*?)<\/p>/);
    if (msgMatch) config.adblockMsg = stripTags(msgMatch[1]);
  }

  return config;
}

function buildDynamicBlock(sections) {
  const sectionsHtml = sections.map(sec => {
    const linksHtml = sec.links.map(link => {
      const isSelfToggle = link.url === '#';
      const actionAttr = isSelfToggle
        ? 'href="#" onclick="event.preventDefault(); APP.toggleSidebarView(\'default\')"'
        : `href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer"`;
      return `              <li><a ${actionAttr}><span>${escapeHtml(link.icon)}</span> ${escapeHtml(link.label)}</a></li>`;
    }).join('\n');

    return `            <div class="sidebar-section-label ${escapeHtml(sec.styleColor)}">${escapeHtml(sec.title)}</div>
            <ul class="neon-list" style="margin-bottom: 20px;">
${linksHtml}
            </ul>`;
  }).join('\n\n');

  return `<div id="social-networks-dynamic-section">
${sectionsHtml}
            <ul class="neon-list" style="margin-bottom: 20px;">
              <li><a href="#" id="btn-show-disclaimer" onclick="event.preventDefault();"><span>⚖️</span> Términos</a></li>
            </ul>
          </div>`;
}

function validateConfig(data) {
  const errors = [];

  if (!data || typeof data !== 'object' || !Array.isArray(data.sections)) {
    return { errors: ['Los datos de secciones son inválidos.'], config: null };
  }

  if (data.sections.length > 30) {
    errors.push('Demasiadas secciones (máximo 30).');
  }

  const sections = [];

  data.sections.forEach((sec, i) => {
    const source = sec && typeof sec === 'object' ? sec : {};
    const title = cleanText(source.title, 80);
    if (!title) errors.push(`Sección ${i + 1}: el título está vacío.`);

    const styleColor = ALLOWED_STYLES.has(source.styleColor) ? source.styleColor : 'neon-pink-text';
    const rawLinks = Array.isArray(source.links) ? source.links : [];

    if (!Array.isArray(source.links)) {
      errors.push(`Sección ${i + 1}: los enlaces son inválidos.`);
    }
    if (rawLinks.length > 50) {
      errors.push(`Sección ${i + 1}: demasiados enlaces (máximo 50).`);
    }

    const links = rawLinks.map((link, j) => {
      const sourceLink = link && typeof link === 'object' ? link : {};
      const label = cleanText(sourceLink.label, 80);
      const icon = cleanText(sourceLink.icon, 8) || '🔗';
      const url = sanitizeUrl(sourceLink.url);

      if (!label) errors.push(`Sección ${i + 1}, enlace ${j + 1}: el nombre está vacío.`);
      if (url === null) errors.push(`Sección ${i + 1}, enlace ${j + 1}: URL inválida (usá http(s):// o #).`);

      return { icon, label, url: url === null ? '#' : url };
    });

    sections.push({ title, styleColor, links });
  });

  let adsenseClient = cleanText(data.adsenseClient, 40);
  if (adsenseClient && !/^ca-pub-\d{6,30}$/.test(adsenseClient)) {
    errors.push('El ID de AdSense debe tener el formato ca-pub-XXXXXXXXXXXXXXXX.');
    adsenseClient = '';
  }

  const adblockTitle = cleanText(data.adblockTitle, 120);
  const adblockMsg = cleanText(data.adblockMsg, 600);

  if (errors.length) return { errors, config: null };

  return {
    errors: [],
    config: { sections, adsenseClient, adblockTitle, adblockMsg }
  };
}

/* ------------------------------------------------------------------ */
/* Publicación en GitHub                                               */
/* ------------------------------------------------------------------ */

function publishToGitHub(rawMessage, res, scope) {
  const commitMsg = cleanText(rawMessage, 200) ||
    `update: publicar cambios del sitio (${new Date().toLocaleString('es-AR')})`;

  const useMinimal = scope === 'minimal';
  const candidatePaths = (useMinimal ? PUBLISH_PATHS : FULL_PUBLISH_PATHS)
    .filter(p => fs.existsSync(path.join(ROOT_DIR, p)));

  execFile('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT_DIR }, (branchErr, branchOut) => {
    const branch = (branchErr || !String(branchOut).trim()) ? 'main' : String(branchOut).trim();

    execFile('git', ['status', '--porcelain', '-uall', '--', ...candidatePaths], { cwd: ROOT_DIR }, (statusErr, statusOut) => {
      if (statusErr) {
        return sendJson(res, 500, {
          success: false,
          message: 'No se pudo leer el estado de git.',
          details: statusErr.message
        });
      }

      const changedFiles = String(statusOut)
        .split(/\r?\n/)
        .filter(line => line.length > 3)
        .map(line => {
          const raw = line.slice(3).trim();
          const arrowIdx = raw.indexOf(' -> ');
          const file = arrowIdx >= 0 ? raw.slice(arrowIdx + 4) : raw;
          return file.replace(/^"|"$/g, '');
        })
        .filter(file => file && !/\.bak$/i.test(file) && !file.startsWith('node_modules/') && !file.startsWith('app/grafiti/'));

      const doPush = (successMsg) => {
        execFile('git', ['push', 'origin', branch], { cwd: ROOT_DIR }, (pushErr, stdout, stderr) => {
          if (pushErr) {
            console.error('Error en git push:', stderr || pushErr.message);
            return sendJson(res, 500, {
              success: false,
              message: 'Error al subir los cambios a GitHub. Verificá las credenciales de Windows.',
              details: stderr || pushErr.message
            });
          }

          console.log('Publicación a GitHub completada.');
          sendJson(res, 200, {
            success: true,
            message: successMsg,
            details: stdout
          });
        });
      };

      if (!changedFiles.length) {
        return execFile('git', ['rev-list', '--count', `origin/${branch}..HEAD`], { cwd: ROOT_DIR }, (aheadErr, aheadOut) => {
          const aheadCount = aheadErr ? 0 : parseInt(String(aheadOut).trim(), 10) || 0;
          if (aheadCount > 0) {
            return doPush(`¡${aheadCount} commit(s) pendiente(s) publicados en GitHub! (rama: ${branch})`);
          }
          return sendJson(res, 200, {
            success: true,
            message: 'No hay cambios para publicar.',
            details: ''
          });
        });
      }

      const pathsToStage = useMinimal ? candidatePaths : changedFiles;

      execFile('git', ['add', '--', ...pathsToStage], { cwd: ROOT_DIR }, (addErr) => {
        if (addErr) {
          return sendJson(res, 500, {
            success: false,
            message: 'Error al preparar los cambios.',
            details: addErr.message
          });
        }

        execFile('git', ['commit', '-m', commitMsg, '--', ...pathsToStage], { cwd: ROOT_DIR }, (commitErr, commitOut, commitErrOut) => {
          if (commitErr) {
            return sendJson(res, 500, {
              success: false,
              message: 'No se pudo crear el commit.',
              details: commitErrOut || commitErr.message
            });
          }

          doPush(`¡${changedFiles.length} archivo(s) publicados en GitHub! (rama: ${branch})`);
        });
      });
    });
  });
}

/* ------------------------------------------------------------------ */
/* Servidor HTTP                                                       */
/* ------------------------------------------------------------------ */

function notFound(res) {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end('404 Not Found');
}

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (ext === '.html' || ext === '.js') {
    // Evita que el navegador muestre una versión vieja del panel o de la config tras editarlos.
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const rawPath = req.url.split('?')[0];

  /* ----- API: leer configuración actual ----- */
  if (req.method === 'GET' && rawPath === '/api/get-config') {
    try {
      const html = fs.readFileSync(INDEX_PATH, 'utf8');
      return sendJson(res, 200, { success: true, config: getConfig(html) });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: 'No se pudo leer index.html: ' + err.message });
    }
  }

  /* ----- API: leer contenido del sitio (portada, SEO, textos del builder) ----- */
  if (req.method === 'GET' && rawPath === '/api/get-site') {
    try {
      return sendJson(res, 200, { success: true, site: getSite() });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: 'No se pudo leer el contenido del sitio: ' + err.message });
    }
  }

  /* ----- API: guardar configuración del sidebar ----- */
  if (req.method === 'POST' && rawPath === '/api/save-networks') {
    return readJsonBody(req, res, (err, data) => {
      if (err) return;

      const { errors, config } = validateConfig(data);
      if (errors.length) {
        return sendJson(res, 400, { success: false, error: errors.join(' ') });
      }

      try {
        const htmlContent = applyNetworkConfig(readText(INDEX_PATH, 'app/cscfgbuilder/index.html'), config);
        fs.writeFileSync(INDEX_PATH + '.bak', fs.readFileSync(INDEX_PATH));
        fs.writeFileSync(INDEX_PATH, htmlContent, 'utf8');

        return sendJson(res, 200, { success: true, config: getConfig(htmlContent) });
      } catch (err) {
        console.error('Error guardando configuración:', err);
        return sendJson(res, 500, { success: false, error: err.message });
      }
    });
  }

  /* ----- API: guardar todo (sidebar + portada + SEO + textos del builder) ----- */
  if (req.method === 'POST' && rawPath === '/api/save-all') {
    return readJsonBody(req, res, (err, data) => {
      if (err) return;

      const { errors: networkErrors, config: networksConfig } = validateConfig(data && data.networks);
      const { errors: siteErrors, site } = validateSite(data && data.site);

      if (networkErrors.length || siteErrors.length) {
        return sendJson(res, 400, { success: false, error: networkErrors.concat(siteErrors).join(' ') });
      }

      try {
        const saved = saveAllFiles(networksConfig, site);
        return sendJson(res, 200, { success: true, ...saved });
      } catch (err) {
        console.error('Error guardando el contenido del sitio:', err);
        return sendJson(res, 500, { success: false, error: err.message });
      }
    });
  }

  /* ----- API: publicar en GitHub ----- */
  if (req.method === 'POST' && rawPath === '/api/publish-github') {
    return readJsonBody(req, res, (err, data) => {
      if (err) return;
      publishToGitHub(data && data.message, res, data && data.scope);
    });
  }

  /* ----- Archivos estáticos con contención de rutas ----- */
  let urlPath;
  try {
    urlPath = decodeURIComponent(rawPath);
  } catch (e) {
    return notFound(res);
  }

  if (urlPath === '/') urlPath = '/index.html';
  else if (urlPath === '/admin') urlPath = '/admin.html';

  const resolved = path.resolve(ROOT_DIR, '.' + urlPath);
  const rootPrefix = ROOT_DIR + path.sep;

  if (resolved !== ROOT_DIR && !resolved.startsWith(rootPrefix)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('403 Forbidden');
  }

  const relative = path.relative(ROOT_DIR, resolved).replace(/\\/g, '/');
  if (
    relative.startsWith('.git') ||
    relative.startsWith('node_modules/') ||
    relative === 'server.js' ||
    /(^|\/)\./.test(relative) ||
    /\.bak$/i.test(relative)
  ) {
    return notFound(res);
  }

  fs.stat(resolved, (err, stats) => {
    if (!err && stats.isDirectory()) {
      const dirIndex = path.join(resolved, 'index.html');
      return fs.stat(dirIndex, (subErr, subStats) => {
        if (subErr || !subStats.isFile()) return notFound(res);
        serveFile(res, dirIndex);
      });
    }

    if (err || !stats.isFile()) {
      const htmlTry = resolved + '.html';
      if (fs.existsSync(htmlTry) && path.resolve(htmlTry).startsWith(rootPrefix)) {
        return serveFile(res, htmlTry);
      }
      return notFound(res);
    }

    serveFile(res, resolved);
  });
});

server.listen(PORT, () => {
  console.log(`
=============================================
 Servidor Local de CS CFG Builder listo
=============================================
 Accedé en: http://localhost:${PORT}
 Admin en:  http://localhost:${PORT}/admin.html
=============================================
  `);
});
