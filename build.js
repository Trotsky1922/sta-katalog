const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC_DIR = path.join(ROOT, '_source', 'vk_wiki_1618109');
const PAGES_DIR = path.join(ROOT, 'pages');
const IMAGES_DIR = path.join(ROOT, 'images');
const ASSETS_DIR = path.join(ROOT, 'assets');
const ROOT_CATALOG_ID = '52844905';

// Sidebar navigation sections (main catalog structure)
const SIDEBAR_MAIN = [
  { id: '52844905', label: 'КАТАЛОГ (Главная)' },
  { id: '50840244', label: 'Жилые здания' },
  { id: '55603056', label: 'Общественные здания' },
  { id: '50822910', label: 'Промышленность и энергетика' },
  { id: '50822970', label: 'Транспорт' },
  { id: '50834553', label: 'Связь' },
  { id: '51625546', label: 'Складские здания' },
  { id: '51625551', label: 'Сельское хозяйство' },
  { id: '50822972', label: 'Сантехника и сети' },
  { id: '51875884', label: 'Малые формы и благоустройство' },
  { id: '55603053', label: 'Материалы общие' },
];

const SIDEBAR_LIVING = [
  { id: '51513932', label: 'Серии 1-10…1-801' },
  { id: '55346887', label: 'Серии после 1965 г.' },
  { id: '3215553', label: 'Московские серии' },
  { id: '6681740', label: 'Ленинградские серии' },
  { id: '55675800', label: 'Проекты 1917–1941 гг.' },
  { id: '44643668', label: 'Серии 1941–1957 гг.' },
  { id: '3215594', label: 'Серии после 1957 г.' },
];

const SIDEBAR_EXTRA = [
  { id: '54602171', label: 'Конструкции зданий (СК-3)' },
  { id: '54602178', label: 'Узлы зданий' },
  { id: '54603852', label: 'Гражданская оборона (СК-11)' },
  { id: '52711664', label: 'Войсковые здания' },
  { id: '55649642', label: 'Строительные машины (СК-5)' },
];

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function copyDir(src, dest) {
  ensureDir(dest);
  let count = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isFile()) {
      fs.copyFileSync(s, d);
      count++;
    }
  }
  return count;
}

function renderSidebar(rootPrefix, activeId) {
  const linkHref = (id) =>
    id === ROOT_CATALOG_ID ? `${rootPrefix}index.html` : `${rootPrefix}pages/${id}.html`;
  const renderList = (items) =>
    items
      .map(
        (it) =>
          `<li><a href="${linkHref(it.id)}" data-pid="${it.id}"${
            activeId === it.id ? ' class="active"' : ''
          }>${escapeHtml(it.label)}</a></li>`
      )
      .join('\n');

  return `<aside class="vk-sidebar" id="vkSidebar" aria-label="Разделы каталога">
  <div class="vk-sidebar-title">Каталог (СК-2)</div>
  <ul class="vk-sidebar-nav">
${renderList(SIDEBAR_MAIN)}
  </ul>
  <div class="vk-sidebar-divider"></div>
  <div class="vk-sidebar-title">Жилые серии</div>
  <ul class="vk-sidebar-nav">
${renderList(SIDEBAR_LIVING)}
  </ul>
  <div class="vk-sidebar-divider"></div>
  <div class="vk-sidebar-title">Прочие части</div>
  <ul class="vk-sidebar-nav">
${renderList(SIDEBAR_EXTRA)}
  </ul>
  <div class="vk-sidebar-divider"></div>
  <ul class="vk-sidebar-nav">
    <li><a href="${rootPrefix}all.html"${activeId === 'ALL' ? ' class="active"' : ''}>Все страницы (1041)</a></li>
  </ul>
</aside>`;
}

function renderPage({ title, bodyHtml, rootPrefix, pageId, vkPageId }) {
  const vkLink = vkPageId
    ? `<a class="vk-pill" href="https://vk.com/page-1618109_${vkPageId}" target="_blank" rel="noopener">Открыть в ВК ↗</a>`
    : '';
  return `<!DOCTYPE html>
<html lang="ru" data-root="${rootPrefix}" data-page-id="${pageId}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} — Каталог СТА</title>
<link rel="stylesheet" href="${rootPrefix}assets/style.css">
</head>
<body>
<header class="vk-topbar">
  <div class="vk-topbar-inner">
    <button type="button" class="vk-mobile-menu-btn" id="vkMobileMenuBtn" aria-label="Меню">☰</button>
    <a class="vk-brand" href="${rootPrefix}index.html">
      <span class="vk-brand-badge">СТА</span>
      <span class="vk-brand-text">Советская типовая архитектура</span>
    </a>
    <div class="vk-search-wrap">
      <input type="search" id="vkSearchInput" class="vk-search-input" placeholder="Поиск серии или раздела (например, 1-464, 90)..." autocomplete="off" aria-label="Поиск по каталогу">
      <svg class="vk-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <button type="button" id="vkSearchClear" class="vk-search-clear" aria-label="Очистить">×</button>
      <div id="vkSearchResults" class="vk-search-results" role="listbox"></div>
    </div>
    <nav class="vk-topnav">
      <a href="${rootPrefix}index.html"${pageId === ROOT_CATALOG_ID ? ' class="active"' : ''}>Каталог</a>
      <a href="${rootPrefix}pages/50840244.html"${pageId === '50840244' ? ' class="active"' : ''}>Жилые</a>
      <a href="${rootPrefix}all.html"${pageId === 'ALL' ? ' class="active"' : ''}>Все (1041)</a>
    </nav>
  </div>
</header>

<div class="vk-layout">
${renderSidebar(rootPrefix, pageId)}
  <main class="vk-card">
    <div class="vk-page-header">
      <h1>${escapeHtml(title)}</h1>
      <div class="vk-page-meta">
        ${vkLink}
      </div>
    </div>
    <article class="vk-wiki-body">
${bodyHtml}
    </article>
  </main>
</div>

<footer class="vk-footer">
  Архив вики-каталога сообщества <a href="https://vk.com/club1618109" target="_blank" rel="noopener">«Советская типовая архитектура» (vk.com/club1618109)</a> · <a href="${rootPrefix}all.html">Полный список страниц</a>
</footer>
<script src="${rootPrefix}assets/app.js"></script>
</body>
</html>
`;
}

// 1. Read all source pages
const srcFiles = fs
  .readdirSync(SRC_DIR)
  .filter((f) => f.endsWith('.html') && f !== 'index.html');

const pages = new Map();
const normTitleToId = new Map();

for (const file of srcFiles) {
  const m = file.match(/^(\d+)_(.+)\.html$/);
  if (!m) continue;
  const id = m[1];
  const fallbackTitle = m[2];
  const raw = fs.readFileSync(path.join(SRC_DIR, file), 'utf8');

  const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : fallbackTitle;

  let body = '';
  const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    body = bodyMatch[1].replace(/^\s*<h1>[\s\S]*?<\/h1>\s*/i, '').trim();
  }

  pages.set(id, { id, title, file, body });
  normTitleToId.set(title.toLowerCase().replace(/[_\s]+/g, ' ').trim(), id);
  normTitleToId.set(fallbackTitle.toLowerCase().replace(/[_\s]+/g, ' ').trim(), id);
}

console.log(`Loaded ${pages.size} wiki pages.`);

// 2. Copy images
const imgCount = copyDir(path.join(SRC_DIR, 'images'), IMAGES_DIR);
console.log(`Copied ${imgCount} images.`);

// 3. Link & HTML rewriter
const stats = {
  internalLinks: 0,
  pagesQueryResolved: 0,
  vkLinks: 0,
  awayUnwrapped: 0,
  externalLinks: 0,
  missingInternalFallback: 0,
  unhandledRelative: 0
};

function makePageHref(targetId, rootPrefix) {
  return targetId === ROOT_CATALOG_ID
    ? `${rootPrefix}index.html`
    : `${rootPrefix}pages/${targetId}.html`;
}

function rewriteHtml(html, rootPrefix) {
  // Remove broken VK inline JS handlers (goAway, showPhotosBox)
  let out = html.replace(/\s+onclick="[^"]*"/gi, '');

  // Rewrite <img src="images/..."> and add lazy loading
  out = out.replace(/<img([^>]*?)\ssrc="([^"]+)"([^>]*)>/gi, (full, pre, src, post) => {
    let newSrc = src;
    if (src.startsWith('images/')) {
      newSrc = rootPrefix + src;
    }
    const hasLoading = /loading=/i.test(pre + post);
    return `<img${pre} src="${newSrc}"${hasLoading ? '' : ' loading="lazy"'}${post}>`;
  });

  // Rewrite all <a ... href="..."> tags
  out = out.replace(/<a\b([^>]*?)\shref="([^"]+)"([^>]*)>/gi, (full, pre, rawHref, post) => {
    const href = rawHref.replace(/&amp;/g, '&').trim();
    const attrs = pre + post;
    let newHref = href;
    let isExternal = false;

    // Case 1: Internal wiki page by ID (/page-1618109_ID or https://vk.(com|ru)/page-1618109_ID)
    const internalIdMatch = href.match(/^(?:https?:\/\/(?:m\.)?vk\.(?:com|ru))?\/page-1618109_(\d+)(#.*)?$/i);
    if (internalIdMatch) {
      const pid = internalIdMatch[1];
      const hash = internalIdMatch[2] || '';
      if (pages.has(pid)) {
        newHref = makePageHref(pid, rootPrefix) + hash;
        stats.internalLinks++;
      } else {
        newHref = `https://vk.com/page-1618109_${pid}${hash}`;
        isExternal = true;
        stats.missingInternalFallback++;
      }
    }
    // Case 2: /pages?oid=-1618109&p=...
    else if (/^(?:https?:\/\/(?:m\.)?vk\.(?:com|ru))?\/pages\?/i.test(href)) {
      const pm = href.match(/[?&]p=([^&]+)/i);
      let resolved = false;
      if (pm) {
        let decoded = pm[1];
        try {
          decoded = decodeURIComponent(decoded);
        } catch {}
        const norm = decoded.replace(/_/g, ' ').toLowerCase().trim();
        if (normTitleToId.has(norm)) {
          newHref = makePageHref(normTitleToId.get(norm), rootPrefix);
          stats.pagesQueryResolved++;
          resolved = true;
        } else if (/^_(\d+)$/.test(decoded) && pages.has(decoded.slice(1))) {
          newHref = makePageHref(decoded.slice(1), rootPrefix);
          stats.pagesQueryResolved++;
          resolved = true;
        } else if (/^\/?p?hoto-?\d+_\d+/i.test(decoded)) {
          const ph = decoded.match(/(\d+_\d+)/);
          const neg = decoded.includes('-') ? '-' : '';
          newHref = `https://vk.com/photo${neg}${ph[1]}`;
          isExternal = true;
          stats.vkLinks++;
          resolved = true;
        } else if (/^https?:\/\//i.test(decoded)) {
          newHref = decoded;
          isExternal = true;
          stats.externalLinks++;
          resolved = true;
        }
      }
      if (!resolved) {
        newHref = href.startsWith('http') ? href : 'https://vk.com' + href;
        isExternal = true;
        stats.vkLinks++;
      }
    }
    // Case 3: Typo /page1618109_457355489
    else if (href === '/page1618109_457355489') {
      newHref = 'https://vk.com/photo-1618109_457355489';
      isExternal = true;
      stats.vkLinks++;
    }
    // Case 4: /away.php?to=...
    else if (href.startsWith('/away.php?')) {
      const tm = href.match(/[?&]to=([^&]+)/i);
      if (tm) {
        try {
          newHref = decodeURIComponent(tm[1]);
        } catch {
          newHref = 'https://vk.com' + href;
        }
      } else {
        newHref = 'https://vk.com' + href;
      }
      isExternal = true;
      stats.awayUnwrapped++;
    }
    // Case 5: Relative VK paths (/photo..., /album..., /id..., /page-OTHER..., etc.)
    else if (href.startsWith('/')) {
      newHref = 'https://vk.com' + href;
      isExternal = true;
      stats.vkLinks++;
    }
    // Case 6: External HTTP(S) links
    else if (/^https?:\/\//i.test(href)) {
      newHref = href;
      isExternal = true;
      stats.externalLinks++;
    }
    // Case 7: Anchor link (#...)
    else if (href.startsWith('#')) {
      newHref = href;
    } else {
      stats.unhandledRelative++;
    }

    let finalAttrs = attrs;
    if (isExternal) {
      if (!/target=/i.test(finalAttrs)) finalAttrs += ' target="_blank"';
      if (!/rel=/i.test(finalAttrs)) finalAttrs += ' rel="noopener"';
      if (!/wk_photo/i.test(finalAttrs)) {
        if (/class="([^"]*)"/i.test(finalAttrs)) {
          finalAttrs = finalAttrs.replace(/class="([^"]*)"/i, 'class="$1 ext-vk"');
        } else {
          finalAttrs += ' class="ext-vk"';
        }
      }
    }

    return `<a${finalAttrs} href="${escapeHtml(newHref)}">`;
  });

  return out;
}

// 4. Generate all pages
ensureDir(PAGES_DIR);
ensureDir(ASSETS_DIR);

const searchIndex = [];

for (const page of pages.values()) {
  const rewrittenForSubpage = rewriteHtml(page.body, '../');
  const html = renderPage({
    title: page.title,
    bodyHtml: rewrittenForSubpage,
    rootPrefix: '../',
    pageId: page.id,
    vkPageId: page.id
  });
  fs.writeFileSync(path.join(PAGES_DIR, `${page.id}.html`), html, 'utf8');

  // If this is the root КАТАЛОГ page, also write root index.html
  if (page.id === ROOT_CATALOG_ID) {
    const rewrittenForRoot = rewriteHtml(page.body, '');
    const indexHtml = renderPage({
      title: 'КАТАЛОГ — Советская типовая архитектура',
      bodyHtml: rewrittenForRoot,
      rootPrefix: '',
      pageId: page.id,
      vkPageId: page.id
    });
    fs.writeFileSync(path.join(ROOT, 'index.html'), indexHtml, 'utf8');
  }

  // Build search index entry (title + clean text excerpt up to 240 chars)
  const plain = stripHtml(page.body).replace(/\|\s*НАЗАД\s*\|/g, '').trim();
  searchIndex.push({
    id: page.id,
    t: page.title,
    s: plain.slice(0, 240)
  });
}

// Sort search index alphabetically by Russian locale
searchIndex.sort((a, b) => a.t.localeCompare(b.t, 'ru', { numeric: true }));
fs.writeFileSync(path.join(ASSETS_DIR, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');

// 5. Generate all.html (complete directory of all 1041 pages)
const allItemsHtml = searchIndex
  .map((item) => {
    const href = item.id === ROOT_CATALOG_ID ? 'index.html' : `pages/${item.id}.html`;
    return `<li data-title="${escapeHtml(item.t.toLowerCase())}"><a href="${href}">${escapeHtml(item.t)}</a></li>`;
  })
  .join('\n');

const allBody = `<input type="search" id="vkAllFilter" class="vk-all-filter" placeholder="Фильтр по названию страницы (например, 1-447, общежития, Украина)..." autocomplete="off">
<div id="vkAllCount" class="vk-all-count">Показано страниц: ${searchIndex.length} из ${searchIndex.length}</div>
<ul id="vkAllList" class="vk-all-grid">
${allItemsHtml}
</ul>`;

const allPageHtml = renderPage({
  title: `Все страницы каталога (${searchIndex.length})`,
  bodyHtml: allBody,
  rootPrefix: '',
  pageId: 'ALL',
  vkPageId: null
});
fs.writeFileSync(path.join(ROOT, 'all.html'), allPageHtml, 'utf8');

// 6. Write .nojekyll for GitHub Pages
fs.writeFileSync(path.join(ROOT, '.nojekyll'), '', 'utf8');

console.log('Build complete!');
console.log('Stats:', stats);
console.log(`search-index.json size: ${(fs.statSync(path.join(ASSETS_DIR, 'search-index.json')).size / 1024).toFixed(1)} KB`);
