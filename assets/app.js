(function () {
  const rootPrefix = document.documentElement.dataset.root || '';
  const currentPageId = document.documentElement.dataset.pageId || '';

  // Highlight active sidebar item
  if (currentPageId) {
    document.querySelectorAll('.vk-sidebar-nav a[data-pid]').forEach((a) => {
      if (a.dataset.pid === currentPageId) a.classList.add('active');
    });
  }

  // Mobile sidebar toggle
  const menuBtn = document.getElementById('vkMobileMenuBtn');
  const sidebar = document.getElementById('vkSidebar');
  if (menuBtn && sidebar) {
    menuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }

  // Instant search across all 1041 pages
  const input = document.getElementById('vkSearchInput');
  const resultsEl = document.getElementById('vkSearchResults');
  const clearBtn = document.getElementById('vkSearchClear');

  if (!input || !resultsEl) return;

  let indexData = null;
  let loading = false;
  let activeIdx = -1;

  function loadIndex() {
    if (indexData || loading) return;
    loading = true;
    fetch(rootPrefix + 'assets/search-index.json')
      .then((r) => r.json())
      .then((data) => {
        indexData = data;
        if (input.value.trim()) renderResults(input.value.trim());
      })
      .catch(() => {
        loading = false;
      });
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  function renderResults(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
      resultsEl.classList.remove('open');
      resultsEl.innerHTML = '';
      activeIdx = -1;
      return;
    }
    if (!indexData) {
      resultsEl.innerHTML = '<div class="vk-search-empty">Загрузка индекса...</div>';
      resultsEl.classList.add('open');
      return;
    }

    const terms = q.split(/\s+/).filter(Boolean);
    const scored = [];
    for (const item of indexData) {
      const titleLow = item.t.toLowerCase();
      const bodyLow = (item.s || '').toLowerCase();
      let score = 0;
      let ok = true;
      for (const term of terms) {
        if (titleLow === term) score += 100;
        else if (titleLow.startsWith(term)) score += 60;
        else if (titleLow.includes(term)) score += 30;
        else if (bodyLow.includes(term)) score += 8;
        else {
          ok = false;
          break;
        }
      }
      if (ok) scored.push({ item, score });
    }

    scored.sort((a, b) => b.score - a.score || a.item.t.length - b.item.t.length);
    const top = scored.slice(0, 25);

    if (top.length === 0) {
      resultsEl.innerHTML = '<div class="vk-search-empty">Ничего не найдено</div>';
    } else {
      resultsEl.innerHTML = top
        .map(({ item }) => {
          const href =
            item.id === '52844905'
              ? rootPrefix + 'index.html'
              : rootPrefix + 'pages/' + item.id + '.html';
          const snippet = item.s
            ? '<div class="vk-search-item-snippet">' + escapeHtml(item.s.slice(0, 120)) + '</div>'
            : '';
          return (
            '<a class="vk-search-item" href="' +
            href +
            '">' +
            '<div class="vk-search-item-title">' +
            escapeHtml(item.t) +
            '</div>' +
            snippet +
            '</a>'
          );
        })
        .join('');
    }
    activeIdx = -1;
    resultsEl.classList.add('open');
  }

  input.addEventListener('focus', () => {
    loadIndex();
    if (input.value.trim()) renderResults(input.value.trim());
  });

  input.addEventListener('input', () => {
    loadIndex();
    const val = input.value;
    if (clearBtn) clearBtn.classList.toggle('visible', val.length > 0);
    renderResults(val);
  });

  input.addEventListener('keydown', (e) => {
    const items = resultsEl.querySelectorAll('.vk-search-item');
    if (e.key === 'Escape') {
      resultsEl.classList.remove('open');
      input.blur();
      return;
    }
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % items.length;
      items.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
      items[activeIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + items.length) % items.length;
      items.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
      items[activeIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      window.location.href = items[activeIdx].getAttribute('href');
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      clearBtn.classList.remove('visible');
      resultsEl.classList.remove('open');
      input.focus();
    });
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.vk-search-wrap')) {
      resultsEl.classList.remove('open');
    }
  });

  // Keyboard shortcut "/" or Ctrl+K to focus search
  document.addEventListener('keydown', (e) => {
    if ((e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) && document.activeElement !== input && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      input.focus();
    }
  });

  // All-pages filter on all.html
  const allFilter = document.getElementById('vkAllFilter');
  const allList = document.getElementById('vkAllList');
  const allCount = document.getElementById('vkAllCount');
  if (allFilter && allList) {
    const lis = Array.from(allList.querySelectorAll('li'));
    allFilter.addEventListener('input', () => {
      const q = allFilter.value.toLowerCase().trim();
      let shown = 0;
      for (const li of lis) {
        const match = !q || li.dataset.title.includes(q);
        li.style.display = match ? '' : 'none';
        if (match) shown++;
      }
      if (allCount) allCount.textContent = 'Показано страниц: ' + shown + ' из ' + lis.length;
    });
  }
})();
