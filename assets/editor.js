(function () {
  const OWNER = 'Trotsky1922';
  const REPO = 'sta-katalog';
  const BRANCH = 'main';
  const ROOT_ID = '52844905';
  const TOKEN_KEY = 'sta_katalog_gh_token';

  const params = new URLSearchParams(window.location.search);
  const isNewMode = params.get('new') === '1';
  const parentId = params.get('parent') || '';
  let pageId = isNewMode ? '' : (params.get('id') || ROOT_ID);

  // DOM refs
  const statusEl = document.getElementById('edStatus');
  const userInfoEl = document.getElementById('edUserInfo');
  const loginBox = document.getElementById('edLoginBox');
  const tokenInput = document.getElementById('edTokenInput');
  const loginBtn = document.getElementById('edLoginBtn');
  const logoutBtn = document.getElementById('edLogoutBtn');
  const historyLink = document.getElementById('edHistoryLink');
  const titleInput = document.getElementById('edTitleInput');
  const viewPageBtn = document.getElementById('edViewPageBtn');
  const parentOpt = document.getElementById('edParentOpt');
  const addToParentChk = document.getElementById('edAddToParent');
  const parentLabel = document.getElementById('edParentLabel');
  const visualEl = document.getElementById('edVisual');
  const htmlEl = document.getElementById('edHtml');
  const commitMsgInput = document.getElementById('edCommitMsg');
  const saveBtn = document.getElementById('edSaveBtn');
  const deleteBtn = document.getElementById('edDeleteBtn');
  const imageFileInput = document.getElementById('edImageFile');

  // State
  let token = localStorage.getItem(TOKEN_KEY) || '';
  let currentUser = null;
  let hasWriteAccess = false;
  let currentMode = 'visual';
  let currentContentSha = null;
  let pagesManifest = [];
  let pagesManifestSha = null;
  let originalTitle = '';
  let savedSelectionRange = null;

  // Helpers: UTF-8 <-> Base64
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function arrayBufferToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  function showStatus(type, html) {
    statusEl.className = 'ed-status show ' + type;
    statusEl.innerHTML = html;
    statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideStatus() {
    statusEl.className = 'ed-status';
  }

  async function ghFetch(apiPath, opts = {}) {
    const headers = Object.assign(
      {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      opts.headers || {}
    );
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch('https://api.github.com' + apiPath, Object.assign({}, opts, { headers }));
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch {}
    if (!res.ok) {
      const msg = (json && json.message) ? json.message : `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return json;
  }

  async function getRepoFile(filePath) {
    const data = await ghFetch(`/repos/${OWNER}/${REPO}/contents/${filePath}?ref=${BRANCH}&t=${Date.now()}`);
    return {
      sha: data.sha,
      text: base64ToUtf8(data.content || '')
    };
  }

  async function putRepoFile(filePath, contentBase64, message, sha) {
    const body = {
      message,
      content: contentBase64,
      branch: BRANCH
    };
    if (sha) body.sha = sha;
    return ghFetch(`/repos/${OWNER}/${REPO}/contents/${filePath}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  async function deleteRepoFile(filePath, message, sha) {
    return ghFetch(`/repos/${OWNER}/${REPO}/contents/${filePath}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, sha, branch: BRANCH })
    });
  }

  // Auth flow
  async function verifyToken(tk) {
    token = tk.trim();
    if (!token) return false;
    try {
      const [user, repo] = await Promise.all([
        ghFetch('/user'),
        ghFetch(`/repos/${OWNER}/${REPO}`)
      ]);
      currentUser = user;
      hasWriteAccess = Boolean(repo.permissions && (repo.permissions.push || repo.permissions.admin));
      localStorage.setItem(TOKEN_KEY, token);

      userInfoEl.innerHTML =
        `<img class="ed-avatar" src="${escapeHtml(user.avatar_url)}" alt="">` +
        `<b>@${escapeHtml(user.login)}</b> ` +
        (hasWriteAccess
          ? '<span class="ed-badge-ok">Права редактора подтверждены</span>'
          : '<span class="ed-badge-warn">Только чтение (нет прав Collaborator)</span>');
      loginBox.style.display = 'none';
      logoutBtn.style.display = 'inline-flex';
      return true;
    } catch (e) {
      token = '';
      localStorage.removeItem(TOKEN_KEY);
      showStatus('err', 'Ошибка входа GitHub: ' + escapeHtml(e.message));
      return false;
    }
  }

  loginBtn.addEventListener('click', async () => {
    const val = tokenInput.value.trim();
    if (!val) {
      showStatus('err', 'Вставьте GitHub-токен.');
      return;
    }
    loginBtn.disabled = true;
    hideStatus();
    const ok = await verifyToken(val);
    loginBtn.disabled = false;
    if (ok) {
      tokenInput.value = '';
      await loadManifestAndPage();
    }
  });

  logoutBtn.addEventListener('click', () => {
    token = '';
    currentUser = null;
    hasWriteAccess = false;
    localStorage.removeItem(TOKEN_KEY);
    userInfoEl.innerHTML = '<span>Для сохранения правок войдите с токеном GitHub</span>';
    loginBox.style.display = 'block';
    logoutBtn.style.display = 'none';
    hideStatus();
  });

  // Load pages.json + page HTML
  async function loadManifestAndPage() {
    try {
      if (token) {
        const mf = await getRepoFile('data/pages.json');
        pagesManifest = JSON.parse(mf.text);
        pagesManifestSha = mf.sha;
      } else {
        const res = await fetch('assets/search-index.json');
        if (res.ok) {
          const idx = await res.json();
          pagesManifest = idx.map((x) => ({ id: x.id, title: x.t }));
        }
      }
    } catch (e) {
      console.warn('Manifest load error:', e);
    }

    if (isNewMode) {
      document.title = 'Новая страница — Редактор СТА';
      titleInput.value = '';
      originalTitle = '';
      const starter =
        '<blockquote><b>Тип дома:</b> ...<br><b>Этажность:</b> ...<br><b>Годы строительства:</b> ...<br><b>Разработчик:</b> ...</blockquote>\n' +
        '<div class="wk_sub_header">Типовые проекты</div>\n' +
        '<ul class="listing"><li><span class="l">Описание проекта</span></li></ul>';
      setEditorHtml(starter);
      deleteBtn.style.display = 'none';
      viewPageBtn.style.display = 'none';

      if (parentId) {
        const parentEntry = pagesManifest.find((p) => p.id === parentId);
        parentLabel.textContent = `Добавить ссылку на новую страницу в раздел «${parentEntry ? parentEntry.title : parentId}»`;
        parentOpt.style.display = 'flex';
      }
      return;
    }

    // Existing page mode
    const entry = pagesManifest.find((p) => p.id === pageId);
    originalTitle = entry ? entry.title : pageId;
    titleInput.value = originalTitle;
    document.title = `Редактирование: ${originalTitle} — СТА`;

    const viewHref = pageId === ROOT_ID ? 'index.html' : `pages/${pageId}.html`;
    viewPageBtn.href = viewHref;
    viewPageBtn.style.display = 'inline-flex';
    historyLink.href = `https://github.com/${OWNER}/${REPO}/commits/${BRANCH}/data/content/${pageId}.html`;
    deleteBtn.style.display = pageId === ROOT_ID ? 'none' : 'inline-flex';

    try {
      if (token) {
        const f = await getRepoFile(`data/content/${pageId}.html`);
        currentContentSha = f.sha;
        setEditorHtml(f.text);
      } else {
        // Preview content from rendered page if not yet logged in
        const res = await fetch(viewHref);
        if (res.ok) {
          const fullHtml = await res.text();
          const m = fullHtml.match(/<article class="vk-wiki-body">([\s\S]*?)<\/article>/i);
          if (m) {
            let body = m[1].trim();
            if (pageId !== ROOT_ID) {
              body = body.replace(/(src|href)="\.\.\//gi, '$1="');
            }
            setEditorHtml(body);
          }
        }
      }
    } catch (e) {
      showStatus('err', 'Не удалось загрузить страницу: ' + escapeHtml(e.message));
    }
  }

  function setEditorHtml(html) {
    visualEl.innerHTML = html;
    htmlEl.value = html;
  }

  function getEditorHtml() {
    return currentMode === 'visual' ? visualEl.innerHTML : htmlEl.value;
  }

  // Mode switching (Visual <-> HTML)
  document.querySelectorAll('.ed-mode-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.mode;
      if (target === currentMode) return;
      document.querySelectorAll('.ed-mode-tab').forEach((b) => b.classList.toggle('active', b === btn));
      if (target === 'html') {
        htmlEl.value = visualEl.innerHTML;
        visualEl.style.display = 'none';
        htmlEl.style.display = 'block';
      } else {
        visualEl.innerHTML = htmlEl.value;
        htmlEl.style.display = 'none';
        visualEl.style.display = 'block';
      }
      currentMode = target;
    });
  });

  // Selection helpers for visual editor
  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && visualEl.contains(sel.anchorNode)) {
      savedSelectionRange = sel.getRangeAt(0).cloneRange();
    }
  }

  function restoreSelection() {
    visualEl.focus();
    if (savedSelectionRange) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedSelectionRange);
    }
  }

  function insertHtmlAtCursor(htmlSnippet) {
    if (currentMode === 'html') {
      const start = htmlEl.selectionStart || 0;
      const end = htmlEl.selectionEnd || 0;
      htmlEl.value = htmlEl.value.slice(0, start) + htmlSnippet + htmlEl.value.slice(end);
      htmlEl.focus();
      return;
    }
    restoreSelection();
    document.execCommand('insertHTML', false, htmlSnippet);
    saveSelection();
  }

  visualEl.addEventListener('mouseup', saveSelection);
  visualEl.addEventListener('keyup', saveSelection);

  // Toolbar commands
  document.querySelectorAll('.ed-tb-btn[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (currentMode !== 'visual') return;
      visualEl.focus();
      document.execCommand(btn.dataset.cmd, false, null);
    });
  });

  document.querySelectorAll('.ed-tb-btn[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      saveSelection();
      const action = btn.dataset.action;
      if (action === 'h1') {
        insertHtmlAtCursor('<div class="wk_header">Новый заголовок</div><p><br></p>');
      } else if (action === 'h2') {
        insertHtmlAtCursor('<div class="wk_sub_header">Подзаголовок</div><p><br></p>');
      } else if (action === 'quote') {
        insertHtmlAtCursor(
          '<blockquote><b>Тип дома:</b> ...<br><b>Этажность:</b> ...<br><b>Годы строительства:</b> ...<br><b>Разработчик:</b> ...</blockquote><p><br></p>'
        );
      } else if (action === 'photoRow') {
        insertHtmlAtCursor(
          '<table cellpadding="0" cellspacing="0" class="wk_table wk_table_no_border"><tr><td style="width:150px;"><center>Фото</center></td><td><b>Название проекта</b> — описание проекта.</td></tr></table><p><br></p>'
        );
      } else if (action === 'internalLink') {
        openInternalModal();
      } else if (action === 'externalLink') {
        openExternalModal();
      } else if (action === 'uploadImage') {
        if (!token || !hasWriteAccess) {
          showStatus('err', 'Для загрузки фото сначала войдите с токеном GitHub.');
          return;
        }
        imageFileInput.click();
      }
    });
  });

  // Modals
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.remove('open');
    });
  });

  const internalModal = document.getElementById('edInternalModal');
  const internalText = document.getElementById('edInternalText');
  const internalSearch = document.getElementById('edInternalSearch');
  const internalList = document.getElementById('edInternalList');

  function renderInternalPicker(q) {
    const low = (q || '').toLowerCase().trim();
    const matches = pagesManifest
      .filter((p) => !low || p.title.toLowerCase().includes(low) || p.id.includes(low))
      .slice(0, 40);
    internalList.innerHTML = matches
      .map(
        (p) =>
          `<div class="ed-picker-item" data-id="${escapeHtml(p.id)}" data-title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</div>`
      )
      .join('') || '<div style="padding:12px;color:#777;">Ничего не найдено</div>';
  }

  function openInternalModal() {
    const sel = window.getSelection();
    internalText.value = sel ? sel.toString().trim() : '';
    internalSearch.value = '';
    renderInternalPicker('');
    internalModal.classList.add('open');
    internalSearch.focus();
  }

  internalSearch.addEventListener('input', () => renderInternalPicker(internalSearch.value));

  internalList.addEventListener('click', (e) => {
    const item = e.target.closest('.ed-picker-item');
    if (!item) return;
    const pid = item.dataset.id;
    const label = internalText.value.trim() || item.dataset.title;
    const href = pid === ROOT_ID ? 'index.html' : `pages/${pid}.html`;
    internalModal.classList.remove('open');
    insertHtmlAtCursor(`<a href="${href}">${escapeHtml(label)}</a>`);
  });

  const externalModal = document.getElementById('edExternalModal');
  const externalUrl = document.getElementById('edExternalUrl');
  const externalText = document.getElementById('edExternalText');
  const externalInsertBtn = document.getElementById('edExternalInsertBtn');

  function openExternalModal() {
    const sel = window.getSelection();
    externalText.value = sel ? sel.toString().trim() : '';
    externalUrl.value = '';
    externalModal.classList.add('open');
    externalUrl.focus();
  }

  externalInsertBtn.addEventListener('click', () => {
    const url = externalUrl.value.trim();
    if (!url) return;
    const label = externalText.value.trim() || url;
    externalModal.classList.remove('open');
    insertHtmlAtCursor(`<a class="ext-vk" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`);
  });

  // Image upload directly to GitHub images/ folder
  imageFileInput.addEventListener('change', async () => {
    const file = imageFileInput.files && imageFileInput.files[0];
    imageFileInput.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showStatus('err', 'Фото слишком большое (максимум 5 МБ).');
      return;
    }
    showStatus('info', `⏳ Загрузка фото «${escapeHtml(file.name)}» в репозиторий...`);
    try {
      const buf = await file.arrayBuffer();
      const b64 = arrayBufferToBase64(buf);
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const fileName = `upload_${Date.now()}.${ext || 'jpg'}`;
      const repoPath = `images/${fileName}`;
      await putRepoFile(repoPath, b64, `Загрузка фото: ${fileName}`, null);

      // Insert clean root-relative path
      insertHtmlAtCursor(`<img src="${repoPath}" alt="${escapeHtml(file.name)}" loading="lazy" style="max-width:100%;">`);
      showStatus('ok', `✅ Фото загружено как <code>${repoPath}</code> и вставлено в текст. Не забудьте нажать «Сохранить»!`);
    } catch (e) {
      showStatus('err', 'Ошибка загрузки фото: ' + escapeHtml(e.message));
    }
  });

  // Poll GitHub Actions deployment after save
  async function pollDeployStatus(targetHref) {
    const startedAt = Date.now();
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      try {
        const runs = await ghFetch(`/repos/${OWNER}/${REPO}/actions/runs?per_page=1&t=${Date.now()}`);
        const run = runs.workflow_runs && runs.workflow_runs[0];
        if (!run) continue;
        const created = new Date(run.created_at).getTime();
        if (created < startedAt - 15000) continue;
        if (run.status === 'completed') {
          if (run.conclusion === 'success') {
            showStatus(
              'ok',
              `✅ Изменения опубликованы на сайте! <a href="${targetHref}" style="font-weight:700;text-decoration:underline;">Открыть страницу →</a>`
            );
          } else {
            showStatus(
              'err',
              `⚠️ Правка сохранена в GitHub, но сборка завершилась со статусом <b>${escapeHtml(run.conclusion)}</b>. <a href="${escapeHtml(run.html_url)}" target="_blank" rel="noopener">Смотреть лог ↗</a>`
            );
          }
          return;
        }
      } catch {
        // Token might not have Actions read permission; stop polling silently
        return;
      }
    }
  }

  // Save handler (Edit or Create)
  saveBtn.addEventListener('click', async () => {
    if (!token || !hasWriteAccess) {
      showStatus('err', 'Войдите с GitHub-токеном администратора, чтобы сохранять изменения.');
      return;
    }
    const newTitle = titleInput.value.trim();
    if (!newTitle) {
      showStatus('err', 'Введите название страницы.');
      titleInput.focus();
      return;
    }

    const html = getEditorHtml().trim();
    const note = commitMsgInput.value.trim();
    saveBtn.disabled = true;
    showStatus('info', '⏳ Сохраняем изменения в GitHub...');

    try {
      // Refresh manifest right before writing to avoid stale SHA
      const mf = await getRepoFile('data/pages.json');
      pagesManifest = JSON.parse(mf.text);
      pagesManifestSha = mf.sha;

      if (isNewMode) {
        const newId = String(Math.floor(60000000 + Math.random() * 39000000));
        const commitMsg = note || `Новая страница: ${newTitle}`;

        await putRepoFile(`data/content/${newId}.html`, utf8ToBase64(html), commitMsg, null);

        pagesManifest.push({ id: newId, title: newTitle });
        pagesManifest.sort((a, b) => a.title.localeCompare(b.title, 'ru', { numeric: true }));
        await putRepoFile(
          'data/pages.json',
          utf8ToBase64(JSON.stringify(pagesManifest, null, 2)),
          `Добавлена страница в каталог: ${newTitle}`,
          pagesManifestSha
        );

        // Optionally add link to parent page
        if (parentId && addToParentChk.checked) {
          try {
            const pf = await getRepoFile(`data/content/${parentId}.html`);
            const linkLi = `<li><span class="l"><a href="pages/${newId}.html">${escapeHtml(newTitle)}</a></span></li>`;
            let updatedParent = pf.text;
            const lastUl = updatedParent.lastIndexOf('</ul>');
            if (lastUl !== -1) {
              updatedParent = updatedParent.slice(0, lastUl) + '\n' + linkLi + '\n' + updatedParent.slice(lastUl);
            } else {
              updatedParent += `\n<ul class="listing">\n${linkLi}\n</ul>`;
            }
            await putRepoFile(
              `data/content/${parentId}.html`,
              utf8ToBase64(updatedParent),
              `Ссылка на новый раздел: ${newTitle}`,
              pf.sha
            );
          } catch (pe) {
            console.warn('Could not append link to parent:', pe);
          }
        }

        const targetHref = `pages/${newId}.html`;
        showStatus(
          'info',
          `✅ Страница «${escapeHtml(newTitle)}» создана! Идёт автосборка GitHub Pages (~30 сек)... <a href="${targetHref}">Открыть страницу</a>`
        );
        pollDeployStatus(targetHref);
      } else {
        // Existing page update
        const commitMsg = note || `Редактирование: ${newTitle}`;
        const res = await putRepoFile(
          `data/content/${pageId}.html`,
          utf8ToBase64(html),
          commitMsg,
          currentContentSha
        );
        currentContentSha = res.content.sha;

        if (newTitle !== originalTitle) {
          const entry = pagesManifest.find((p) => p.id === pageId);
          if (entry) entry.title = newTitle;
          else pagesManifest.push({ id: pageId, title: newTitle });
          pagesManifest.sort((a, b) => a.title.localeCompare(b.title, 'ru', { numeric: true }));
          const mRes = await putRepoFile(
            'data/pages.json',
            utf8ToBase64(JSON.stringify(pagesManifest, null, 2)),
            `Переименование страницы: ${originalTitle} → ${newTitle}`,
            pagesManifestSha
          );
          pagesManifestSha = mRes.content.sha;
          originalTitle = newTitle;
        }

        const targetHref = pageId === ROOT_ID ? 'index.html' : `pages/${pageId}.html`;
        commitMsgInput.value = '';
        showStatus(
          'info',
          `✅ Сохранено! Идёт автосборка и публикация GitHub Pages (~30 сек)... <a href="${targetHref}">Открыть страницу</a>`
        );
        pollDeployStatus(targetHref);
      }
    } catch (e) {
      showStatus('err', 'Ошибка сохранения: ' + escapeHtml(e.message));
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Delete page handler
  deleteBtn.addEventListener('click', async () => {
    if (!token || !hasWriteAccess) {
      showStatus('err', 'Войдите с GitHub-токеном администратора.');
      return;
    }
    if (pageId === ROOT_ID) return;
    if (!confirm(`Удалить страницу «${originalTitle}» из каталога? Её всегда можно будет восстановить через историю GitHub.`)) {
      return;
    }
    deleteBtn.disabled = true;
    showStatus('info', '⏳ Удаляем страницу...');
    try {
      const mf = await getRepoFile('data/pages.json');
      pagesManifest = JSON.parse(mf.text).filter((p) => p.id !== pageId);
      await deleteRepoFile(`data/content/${pageId}.html`, `Удаление страницы: ${originalTitle}`, currentContentSha);
      await putRepoFile(
        'data/pages.json',
        utf8ToBase64(JSON.stringify(pagesManifest, null, 2)),
        `Удалена страница из каталога: ${originalTitle}`,
        mf.sha
      );
      showStatus('ok', `✅ Страница «${escapeHtml(originalTitle)}» удалена. Сайт обновится через ~30 сек. <a href="index.html">Вернуться в каталог →</a>`);
      pollDeployStatus('index.html');
    } catch (e) {
      showStatus('err', 'Ошибка удаления: ' + escapeHtml(e.message));
      deleteBtn.disabled = false;
    }
  });

  // Init
  (async function init() {
    if (token) {
      await verifyToken(token);
    }
    await loadManifestAndPage();
  })();
})();
