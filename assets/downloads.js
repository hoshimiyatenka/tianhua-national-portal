(function () {
  'use strict';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function registry() {
    return window.PORTAL_DOWNLOADS_DATA || { categories: [], documents: [] };
  }

  function num(value) {
    return Number(value || 0).toLocaleString('zh-CN');
  }

  function fileSize(bytes) {
    var value = Number(bytes) || 0;
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return (value / 1024).toFixed(value < 10240 ? 1 : 0) + ' KB';
    return (value / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function fileHref(path) {
    return 'downloads/' + String(path || '').split('/').map(encodeURIComponent).join('/');
  }

  function icon(kind) {
    var paths = {
      template: '<path d="M6 2.5h7l4 4V21H6Z"/><path d="M13 2.5V7h4M9 12h6M9 16h6"/>',
      law: '<path d="M12 3v17M5 7h14M7 7l-4 7h8ZM17 7l-4 7h8Z"/>',
      form: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 10h16M10 10v10"/>',
      file: '<path d="M6 2.5h7l4 4V21H6Z"/><path d="M13 2.5V7h4M9 12h6M9 16h4"/>',
      search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
      download: '<path d="M12 3v12m-5-5 5 5 5-5M5 20h14"/>',
      arrow: '<path d="M4 12h15m-5-5 5 5-5 5"/>'
    };
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (paths[kind] || paths.file) + '</svg>';
  }

  function categoryIcon(id) {
    if (id === 'official-templates') return 'template';
    if (id === 'legal-documents') return 'law';
    return 'form';
  }

  function categoryHtml(category, index, count) {
    return '<button class="dl-category" type="button" data-download-category="' + esc(category.id) + '" aria-pressed="false">' +
      '<span class="dl-category-top"><span class="dl-category-icon">' + icon(categoryIcon(category.id)) + '</span><span class="dl-category-index">' + String(index + 1).padStart(2, '0') + '</span></span>' +
      '<strong>' + esc(category.name) + '</strong>' +
      '<span class="dl-category-desc">' + esc(category.description || '') + '</span>' +
      '<span class="dl-category-foot"><span><b>' + num(count) + '</b> 份文件</span><span class="dl-category-arrow" aria-hidden="true">→</span></span>' +
    '</button>';
  }

  function fileHtml(document, index, categoryName) {
    var meta = [
      categoryName,
      document.version ? '版本 ' + document.version : '',
      document.issuer || '',
      document.updatedAt ? '更新于 ' + document.updatedAt : ''
    ].filter(Boolean);
    return '<article class="dl-file">' +
      '<div class="dl-file-format" aria-hidden="true">' + esc(document.format || 'FILE') + '</div>' +
      '<div class="dl-file-main">' +
        '<h3>' + esc(document.title) + '</h3>' +
        (document.description ? '<p>' + esc(document.description) + '</p>' : '') +
        '<div class="dl-file-meta">' + meta.map(function (item) { return '<span>' + esc(item) + '</span>'; }).join('') + '</div>' +
        (document.source ? '<small class="dl-file-source">来源：' + esc(document.source) + '</small>' : '') +
      '</div>' +
      '<div class="dl-file-action">' +
        '<span>' + fileSize(document.sizeBytes) + '</span>' +
        '<a href="' + esc(fileHref(document.file)) + '" download aria-label="下载 ' + esc(document.title) + '">' + icon('download') + '<span>下载文件</span></a>' +
      '</div>' +
    '</article>';
  }

  function html() {
    var data = registry();
    var categories = Array.isArray(data.categories) ? data.categories : [];
    var documents = Array.isArray(data.documents) ? data.documents : [];
    var counts = {};
    documents.forEach(function (document) { counts[document.categoryId] = (counts[document.categoryId] || 0) + 1; });

    return '<div class="download-page" id="main">' +
      '<header class="dl-hero">' +
        '<div class="wrap dl-hero-grid">' +
          '<div>' +
            '<div class="dl-eyebrow"><span>PUBLIC DOCUMENTS · 公共文件</span></div>' +
            '<h1>下载中心</h1>' +
            '<p class="dl-lead">集中获取公文模板、法律法规与办事表格。所有文件经审核后统一发布，提供版本、来源与更新日期，便于查找和复用。</p>' +
            '<div class="dl-hero-meta">' +
              '<span><b>' + String(categories.length).padStart(2, '0') + '</b>文件分类</span>' +
              '<span><b>' + num(documents.length) + '</b>可下载文件</span>' +
              '<span><b class="is-date">' + esc(data.updatedAt || '待发布') + '</b>清单更新</span>' +
            '</div>' +
          '</div>' +
          '<aside class="dl-hero-note">' +
            '<span class="dl-note-label">发布说明</span>' +
            '<p>模板用于办理对应事务，法律法规以公布文本为准。下载后可离线填写；文件更新时将在本页同步版本信息。</p>' +
            '<span class="dl-status"><i aria-hidden="true"></i>' + (documents.length ? '文件已开放下载' : '文件整理中') + '</span>' +
          '</aside>' +
        '</div>' +
      '</header>' +

      '<section class="dl-categories wrap" aria-labelledby="download-category-title">' +
        '<div class="dl-section-head">' +
          '<div><span class="dl-section-kicker">DOCUMENT CATEGORIES</span><h2 id="download-category-title">文件分类</h2></div>' +
          '<p>选择分类，查看该类别的可下载文件。</p>' +
        '</div>' +
        '<div class="dl-category-grid">' + categories.map(function (category, index) { return categoryHtml(category, index, counts[category.id] || 0); }).join('') + '</div>' +
      '</section>' +

      '<section class="dl-library wrap" aria-labelledby="download-list-title">' +
        '<form class="dl-search" role="search" data-download-search>' +
          '<label class="dl-sr-only" for="download-query">搜索文件</label>' +
          '<span class="dl-search-icon">' + icon('search') + '</span>' +
          '<input id="download-query" type="search" data-download-query autocomplete="off" placeholder="输入文件名称、发布机构或关键词">' +
          '<button type="submit">查找文件</button>' +
          '<label class="dl-sr-only" for="download-format">文件格式</label>' +
          '<select id="download-format" data-download-format>' +
            '<option value="all">全部格式</option><option value="PDF">PDF</option><option value="DOC">DOC</option><option value="DOCX">DOCX</option><option value="XLS">XLS</option><option value="XLSX">XLSX</option><option value="ZIP">ZIP</option>' +
          '</select>' +
        '</form>' +
        '<div class="dl-list-head">' +
          '<div><span class="dl-section-kicker">DOWNLOAD REGISTRY</span><h2 id="download-list-title" data-download-result-title>全部文件</h2></div>' +
          '<div class="dl-list-tools"><span data-download-count role="status" aria-live="polite">0 份文件</span><button type="button" data-download-reset hidden>清除筛选</button></div>' +
        '</div>' +
        '<div class="dl-file-list" data-download-list></div>' +
      '</section>' +

      '<section class="dl-notice wrap" aria-label="下载使用提示">' +
        '<strong>使用提示</strong>' +
        '<p>请从本页面提供的入口获取文件，避免使用来源不明的修改版本。若文件内容与正式公布文本不一致，以正式公布文本及发布机构说明为准。</p>' +
      '</section>' +
    '</div>';
  }

  function mount(root) {
    var data = registry();
    var categories = Array.isArray(data.categories) ? data.categories : [];
    var documents = Array.isArray(data.documents) ? data.documents : [];
    var category = 'all';
    var query = '';
    var format = 'all';
    var form = root.querySelector('[data-download-search]');
    var input = root.querySelector('[data-download-query]');
    var select = root.querySelector('[data-download-format]');
    var list = root.querySelector('[data-download-list]');
    var title = root.querySelector('[data-download-result-title]');
    var count = root.querySelector('[data-download-count]');
    var reset = root.querySelector('[data-download-reset]');
    if (!form || !input || !select || !list || !title || !count || !reset) return;

    function categoryName(id) {
      var found = categories.find(function (item) { return item.id === id; });
      return found ? found.name : '未分类';
    }

    function render() {
      var tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
      var filtered = documents.filter(function (document) {
        if (category !== 'all' && document.categoryId !== category) return false;
        if (format !== 'all' && String(document.format || '').toUpperCase() !== format) return false;
        var haystack = [document.title, document.description, document.issuer, document.source, document.file, categoryName(document.categoryId)].filter(Boolean).join(' ').toLowerCase();
        return tokens.every(function (token) { return haystack.indexOf(token) >= 0; });
      });
      filtered.sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });

      root.querySelectorAll('[data-download-category]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.dataset.downloadCategory === category));
      });
      title.textContent = category === 'all' ? '全部文件' : categoryName(category);
      count.textContent = num(filtered.length) + ' 份文件';
      reset.hidden = category === 'all' && !query && format === 'all';

      if (filtered.length) {
        list.innerHTML = filtered.map(function (document, index) { return fileHtml(document, index, categoryName(document.categoryId)); }).join('');
        return;
      }
      var hasFilters = category !== 'all' || Boolean(query) || format !== 'all';
      list.innerHTML = '<div class="dl-empty">' +
        '<span class="dl-empty-icon">' + icon(hasFilters ? 'search' : 'file') + '</span>' +
        '<h3>' + esc(hasFilters ? '未找到匹配文件' : '文件正在整理中') + '</h3>' +
        '<p>' + esc(hasFilters ? '请尝试其他关键词、文件格式或分类。' : '公文模板、法律法规和办事表格将在审核后统一发布。') + '</p>' +
        (hasFilters ? '<button type="button" data-download-empty-reset>清除筛选</button>' : '') +
      '</div>';
    }

    root.querySelectorAll('[data-download-category]').forEach(function (button) {
      button.addEventListener('click', function () {
        category = button.dataset.downloadCategory || 'all';
        render();
      });
    });
    input.addEventListener('input', function () { query = input.value.trim(); render(); });
    select.addEventListener('change', function () { format = select.value; render(); });
    form.addEventListener('submit', function (event) { event.preventDefault(); query = input.value.trim(); render(); });
    function clearFilters() {
      category = 'all'; query = ''; format = 'all'; input.value = ''; select.value = 'all'; render();
    }
    reset.addEventListener('click', clearFilters);
    list.addEventListener('click', function (event) {
      if (event.target.closest('[data-download-empty-reset]')) clearFilters();
    });
    render();
  }

  window.PORTAL_DOWNLOADS = { html: html, mount: mount };
})();
