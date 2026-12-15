const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const CONTENT_DIR = path.join(DATA_DIR, 'content');
const SRC_IMAGES_DIR = path.join(ROOT, 'images');
const SRC_ASSETS_DIR = path.join(ROOT, 'assets');
const DIST_DIR = path.join(ROOT, 'dist');
const DIST_PAGES_DIR = path.join(DIST_DIR, 'pages');
const DIST_IMAGES_DIR = path.join(DIST_DIR, 'images');
const DIST_ASSETS_DIR = path.join(DIST_DIR, 'assets');

const ROOT_CATALOG_ID = '52844905';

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
  if (!fs.existsSync(src)) return 0;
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

// Convert root-relative links/images in data/content/<id>.html for subpages (pages/<id>.html)
function adjustRelativePaths(html, rootPrefix) {
  if (!rootPrefix) return html;
  let out = html.replace(/(<img\b[^>]*?\ssrc=")(images\/[^"]+")/gi, `$1${rootPrefix}$2`);
  out = out.replace(/(<a\b[^>]*?\shref=")(pages\/[^"]+"|index\.html(?:#[^"]*)?"|all\.html")/gi, `$1${rootPrefix}$2`);
  return out;
}

function renderSidebar(rootPrefix, activeId, totalCount) {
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
    <li><a href="${rootPrefix}all.html"${activeId === 'ALL' ? ' class="active"' : ''}>Все страницы (${totalCount})</a></li>
    <li><a href="${rootPrefix}edit.html?new=1">＋ Новая страница</a></li>
  </ul>
</aside>`;
}

function renderPage({ title, bodyHtml, rootPrefix, pageId, vkPageId, totalCount, editable = true }) {
  const editLink = editable
    ? `<a class="vk-pill vk-pill-edit" href="${rootPrefix}edit.html?id=${encodeURIComponent(pageId)}">✎ Редактировать</a>`
    : '';
  const newSubLink = editable
    ? `<a class="vk-pill" href="${rootPrefix}edit.html?new=1&amp;parent=${encodeURIComponent(pageId)}" title="Создать новую страницу и добавить ссылку на неё в этот раздел">＋ Подраздел</a>`
    : '';
  const vkLink = vkPageId && /^\d+$/.test(vkPageId)
    ? `<a class="vk-pill" href="https://vk.com/page-1618109_${vkPageId}" target="_blank" rel="noopener">ВК ↗</a>`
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
      <a href="${rootPrefix}all.html"${pageId === 'ALL' ? ' class="active"' : ''}>Все (${totalCount})</a>
      <a href="${rootPrefix}edit.html?new=1" class="vk-topnav-cta">＋ Добавить</a>
    </nav>
  </div>
</header>

<div class="vk-layout">
${renderSidebar(rootPrefix, pageId, totalCount)}
  <main class="vk-card">
    <div class="vk-page-header">
      <h1>${escapeHtml(title)}</h1>
      <div class="vk-page-meta">
        ${editLink}
        ${newSubLink}
        ${vkLink}
      </div>
    </div>
    <article class="vk-wiki-body">
${bodyHtml}
    </article>
  </main>
</div>

<footer class="vk-footer">
  Каталог сообщества <a href="https://vk.com/club1618109" target="_blank" rel="noopener">«Советская типовая архитектура»</a> · <a href="${rootPrefix}all.html">Все страницы (${totalCount})</a> · <a href="${rootPrefix}edit.html">Редактор для админов</a>
</footer>
<script src="${rootPrefix}assets/app.js"></script>
</body>
</html>
`;
}

// Clean & prepare dist/
fs.rmSync(DIST_DIR, { recursive: true, force: true });
ensureDir(DIST_PAGES_DIR);
ensureDir(DIST_IMAGES_DIR);
ensureDir(DIST_ASSETS_DIR);

// Load manifest
const pagesList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'pages.json'), 'utf8'));
const totalCount = pagesList.length;

// Copy static assets, images, edit.html
const imgCount = copyDir(SRC_IMAGES_DIR, DIST_IMAGES_DIR);
copyDir(SRC_ASSETS_DIR, DIST_ASSETS_DIR);
if (fs.existsSync(path.join(ROOT, 'edit.html'))) {
  fs.copyFileSync(path.join(ROOT, 'edit.html'), path.join(DIST_DIR, 'edit.html'));
}

// Build all pages & search index
const searchIndex = [];
for (const entry of pagesList) {
  const contentPath = path.join(CONTENT_DIR, `${entry.id}.html`);
  const bodyRoot = fs.existsSync(contentPath)
    ? fs.readFileSync(contentPath, 'utf8')
    : '<p>Страница пуста.</p>';

  const bodySub = adjustRelativePaths(bodyRoot, '../');
  const subHtml = renderPage({
    title: entry.title,
    bodyHtml: bodySub,
    rootPrefix: '../',
    pageId: entry.id,
    vkPageId: entry.id,
    totalCount,
    editable: true
  });
  fs.writeFileSync(path.join(DIST_PAGES_DIR, `${entry.id}.html`), subHtml, 'utf8');

  if (entry.id === ROOT_CATALOG_ID) {
    const indexHtml = renderPage({
      title: entry.title === 'КАТАЛОГ' ? 'КАТАЛОГ — Советская типовая архитектура' : entry.title,
      bodyHtml: bodyRoot,
      rootPrefix: '',
      pageId: entry.id,
      vkPageId: entry.id,
      totalCount,
      editable: true
    });
    fs.writeFileSync(path.join(DIST_DIR, 'index.html'), indexHtml, 'utf8');
  }

  const plain = stripHtml(bodyRoot).replace(/\|\s*НАЗАД\s*\|/g, '').trim();
  searchIndex.push({
    id: entry.id,
    t: entry.title,
    s: plain.slice(0, 240)
  });
}

searchIndex.sort((a, b) => a.t.localeCompare(b.t, 'ru', { numeric: true }));
fs.writeFileSync(path.join(DIST_ASSETS_DIR, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');

// Build all.html
const allItemsHtml = searchIndex
  .map((item) => {
    const href = item.id === ROOT_CATALOG_ID ? 'index.html' : `pages/${item.id}.html`;
    return `<li data-title="${escapeHtml(item.t.toLowerCase())}"><a href="${href}">${escapeHtml(item.t)}</a></li>`;
  })
  .join('\n');

const allBody = `<input type="search" id="vkAllFilter" class="vk-all-filter" placeholder="Фильтр по названию страницы (например, 1-447, общежития, Украина)..." autocomplete="off">
<div id="vkAllCount" class="vk-all-count">Показано страниц: ${totalCount} из ${totalCount}</div>
<ul id="vkAllList" class="vk-all-grid">
${allItemsHtml}
</ul>`;

const allPageHtml = renderPage({
  title: `Все страницы каталога (${totalCount})`,
  bodyHtml: allBody,
  rootPrefix: '',
  pageId: 'ALL',
  vkPageId: null,
  totalCount,
  editable: false
});
fs.writeFileSync(path.join(DIST_DIR, 'all.html'), allPageHtml, 'utf8');

// Write .nojekyll
fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '', 'utf8');

console.log(`Built ${totalCount} pages + ${imgCount} images into dist/`);
