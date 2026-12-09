/* 天华帝国 · 代号数据库（DB-04）
   数据源：assets/standards-codes.js（TH/GB 004—2026 补全版）
   页面：地区代码 229 条 / 全部机关 4,137 条 / 核心机关 175 条
   该数据文件由 app.js 按需加载：本模块在页面加载时只记下引用，挂载时现读一次，
   免得数据晚到导致读到 null。 */
(function () {
  'use strict';

  var DATA = null;
  var SYSTEMS = { P: '党务系统', L: '议会系统', G: '政务系统', J: '司法系统', M: '军务系统', S: '独立监督与特设机构' };
  var SYSTEM_SHORT = { P: '党务', L: '议会', G: '政务', J: '司法', M: '军务', S: '监督' };
  var TABS = ['regions', 'orgs', 'core'];
  var state = { tab: 'regions', q: '', sys: 'all', cat: 'all', page: 1, size: 50, selected: '' };
  var root = null;
  var els = {};
  var cache = {};
  var filterTimer = 0;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmt(n) { return Number(n || 0).toLocaleString('zh-CN'); }
  function bindData() { DATA = window.PORTAL_CODE_DATA || null; return hasData(); }
  function hasData() {
    return !!(DATA && Array.isArray(DATA.regions) && Array.isArray(DATA.orgs) && Array.isArray(DATA.coreOrgs));
  }
  function regionCategory(r) {
    if (r.code === '000000000') return '特别行政区';
    if (String(r.code).slice(0, 3) === '291' || String(r.code).slice(0, 3) === '292') return '空天特区';
    return '州';
  }
  function regionProvinces(r) {
    if (r.code === '000000000') return '特别行政区直辖片区';
    if (regionCategory(r) === '空天特区') return '—';
    return (r.provinces || []).join('、') || '—';
  }
  function regionSplit(code) {
    code = String(code || '');
    return code.length === 9 ? code.slice(0, 3) + '-' + code.slice(3, 5) + '-' + code.slice(5, 7) + '-' + code.slice(7, 9) : code;
  }
  function systemBadge(o) {
    // system 来自数据文件，直接拼进 class 属性会把引号带出属性边界；
    // 先收敛成 P/L/G/J/M/S 之外的已知值，再参与拼接。
    var s = String(o.system || 'G').toUpperCase();
    if (!/^[PLGJMS]$/.test(s)) s = 'G';
    return '<span class="codes-sys is-' + s.toLowerCase() + '"><i>' + esc(s) + '</i>' + esc(SYSTEM_SHORT[s] || o.systemName || '') + '</span>';
  }
  function rowsFor(tab) {
    if (cache[tab]) return cache[tab];
    var rows = [];
    if (tab === 'regions') {
      rows = (DATA.regions || []).map(function (r) {
        return { kind: 'region', key: r.code, data: r, hay: [r.code, r.name, r.short, r.plate, regionCategory(r), regionProvinces(r)].join(' ').toLowerCase() };
      });
    } else if (tab === 'core') {
      rows = (DATA.coreOrgs || []).map(function (o) {
        return { kind: 'org', key: o.code, data: o, hay: [o.code, o.name, o.system, o.systemName, o.level, o.parent, o.type].join(' ').toLowerCase() };
      });
    } else {
      rows = (DATA.orgs || []).map(function (o) {
        return { kind: 'org', key: o.code, data: o, hay: [o.code, o.name, o.system, o.systemName, o.level, o.parent, o.type].join(' ').toLowerCase() };
      });
    }
    cache[tab] = rows;
    return rows;
  }
  function filteredRows() {
    var rows = rowsFor(state.tab);
    var q = String(state.q || '').trim().toLowerCase();
    if (q) {
      var toks = q.split(/\s+/).filter(Boolean);
      rows = rows.filter(function (r) {
        return toks.every(function (t) { return r.hay.indexOf(t) >= 0; });
      });
    }
    if (state.tab === 'regions') {
      if (state.cat !== 'all') rows = rows.filter(function (r) { return regionCategory(r.data) === state.cat; });
    } else if (state.sys !== 'all') {
      rows = rows.filter(function (r) { return r.data.system === state.sys; });
    }
    return rows;
  }
  function findRow(key) {
    if (!key) return null;
    var rows = rowsFor(state.tab);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].key === key || rows[i].data.id === key || rows[i].data.name === key) return rows[i];
    }
    return null;
  }
  function defaultKey(tab) {
    var rows = rowsFor(tab);
    return rows.length ? rows[0].key : '';
  }
  function jumpToSelected() {
    var row = findRow(state.selected);
    if (!row) return false;
    var rows = currentRows();
    var idx = rows.findIndex(function (r) { return r.key === row.key; });
    if (idx < 0) return false;
    state.page = Math.floor(idx / state.size) + 1;
    return true;
  }
  function currentRows() { return filteredRows(); }

  function tableHead(tab) {
    if (tab === 'regions') {
      return '<colgroup><col style="width:15%"><col style="width:20%"><col style="width:12%"><col style="width:33%"><col style="width:20%"></colgroup>' +
        '<thead><tr><th>九位代码</th><th>一级行政区</th><th>类别</th><th>下辖省/片区</th><th>号牌基准</th></tr></thead>';
    }
    return '<colgroup><col style="width:15%"><col style="width:34%"><col style="width:15%"><col style="width:10%"><col style="width:26%"></colgroup>' +
      '<thead><tr><th>代号</th><th>机关名称</th><th>系统</th><th>层级</th><th>上级机关</th></tr></thead>';
  }

  function regionRow(r, selected) {
    var d = r.data;
    return '<tr class="codes-row' + (selected ? ' is-selected' : '') + '" data-code="' + esc(d.code) + '" tabindex="0" aria-selected="' + selected + '">' +
      '<td data-label="九位代码"><span class="codes-code">' + esc(regionSplit(d.code)) + '</span></td>' +
      '<td data-label="一级行政区"><b>' + esc(d.name) + '</b></td>' +
      '<td data-label="类别"><span class="codes-cat">' + esc(regionCategory(d)) + '</span></td>' +
      '<td data-label="下辖省/片区">' + esc(regionProvinces(d)) + '</td>' +
      '<td data-label="号牌基准"><span class="codes-plate">' + esc(d.plate || '—') + '</span></td>' +
      '</tr>';
  }

  function orgRow(r, selected) {
    var o = r.data;
    return '<tr class="codes-row' + (selected ? ' is-selected' : '') + '" data-code="' + esc(o.code) + '" tabindex="0" aria-selected="' + selected + '">' +
      '<td data-label="代号"><span class="codes-code">' + esc(o.code) + '</span></td>' +
      '<td data-label="机关名称"><b>' + esc(o.name) + '</b></td>' +
      '<td data-label="系统">' + systemBadge(o) + '</td>' +
      '<td data-label="层级"><span class="codes-level">' + esc(o.level || '—') + '</span></td>' +
      '<td data-label="上级机关">' + esc(o.parent || '—') + '</td>' +
      '</tr>';
  }

  function renderTable(rows, selectedKey) {
    var pageRows = rows.slice((state.page - 1) * state.size, state.page * state.size);
    var body = pageRows.length
      ? pageRows.map(function (r) { return r.kind === 'region' ? regionRow(r, r.key === selectedKey) : orgRow(r, r.key === selectedKey); }).join('')
      : '<tr class="codes-empty-row"><td colspan="5"><div class="codes-empty"><b>没有匹配的记录</b><span>试试代号、机关名、上级机关或更短的关键词。</span></div></td></tr>';
    els.table.innerHTML = tableHead(state.tab) + '<tbody>' + body + '</tbody>';
  }

  function renderDetail(row) {
    if (!row) {
      els.detail.innerHTML = '<div class="codes-detail-empty"><b>选择一条记录</b><span>在左侧表格点选地区或机关，查看完整代号信息。</span></div>';
      return;
    }
    if (row.kind === 'region') {
      var d = row.data;
      els.detail.innerHTML =
        '<div class="codes-detail-kicker">地区代码 / REGION</div>' +
        '<div class="codes-detail-code">' + esc(regionSplit(d.code)) + '</div>' +
        '<h2>' + esc(d.name) + '</h2>' +
        '<div class="codes-detail-sub"><span class="codes-cat">' + esc(regionCategory(d)) + '</span><span>' + esc(d.short || d.name) + '</span></div>' +
        '<dl class="codes-detail-meta">' +
          '<div><dt>九位连写</dt><dd>' + esc(d.code) + '</dd></div>' +
          '<div><dt>下辖省 / 片区</dt><dd>' + esc(regionProvinces(d)) + '</dd></div>' +
          '<div><dt>民用号牌基准</dt><dd>' + esc(d.plate || '—') + '</dd></div>' +
          '<div><dt>代码段位</dt><dd>AAA ' + esc(String(d.code).slice(0, 3)) + ' · BB ' + esc(String(d.code).slice(3, 5)) + ' · CC ' + esc(String(d.code).slice(5, 7)) + ' · DD ' + esc(String(d.code).slice(7, 9)) + '</dd></div>' +
        '</dl>' +
        '<button type="button" class="codes-copy" data-copy-code="' + esc(d.code) + '">复制地区代码</button>' +
        '<div class="codes-detail-source">依据 TH/GB 004—2026 补全版 · 地区代码总表</div>';
    } else {
      var o = row.data;
      els.detail.innerHTML =
        '<div class="codes-detail-kicker">机关代号 / ORGAN</div>' +
        '<div class="codes-detail-code">' + esc(o.code) + '</div>' +
        '<h2>' + esc(o.name) + '</h2>' +
        '<div class="codes-detail-sub">' + systemBadge(o) + '<span>' + esc(o.level || '—') + '</span></div>' +
        '<dl class="codes-detail-meta">' +
          '<div><dt>所属系统</dt><dd>' + esc(o.systemName || SYSTEMS[o.system] || '—') + '</dd></div>' +
          '<div><dt>层级</dt><dd>' + esc(o.level || '—') + '</dd></div>' +
          '<div><dt>上级机关</dt><dd>' + esc(o.parent || '—') + '</dd></div>' +
          '<div><dt>机关类型</dt><dd>' + esc(o.type || '—') + '</dd></div>' +
          '<div><dt>核心表</dt><dd>' + (o.core ? '已收录 · 附录 A' : '全部表 · 附录 B') + '</dd></div>' +
        '</dl>' +
        '<button type="button" class="codes-copy" data-copy-code="' + esc(o.code) + '">复制机关代号</button>' +
        '<div class="codes-detail-source">依据 TH/GB 004—2026 补全版 · 机关代号总表</div>';
    }
  }

  function pagerHtml(totalPages) {
    if (totalPages <= 1) return '';
    var cur = state.page;    var nums = [];
    var push = function (n) { if (nums.indexOf(n) < 0) nums.push(n); };
    push(1);
    for (var i = Math.max(2, cur - 2); i <= Math.min(totalPages - 1, cur + 2); i++) push(i);
    if (totalPages > 1) push(totalPages);
    nums.sort(function (a, b) { return a - b; });
    var out = '<button type="button" class="codes-page-btn" data-page="' + (cur - 1) + '"' + (cur <= 1 ? ' disabled' : '') + '>上一页</button>';
    var prev = 0;
    nums.forEach(function (n) {
      if (prev && n - prev > 1) out += '<span class="codes-page-gap">…</span>';
      out += '<button type="button" class="codes-page-btn' + (n === cur ? ' is-current' : '') + '" data-page="' + n + '"' + (n === cur ? ' aria-current="page"' : '') + '>' + n + '</button>';
      prev = n;
    });
    out += '<button type="button" class="codes-page-btn" data-page="' + (cur + 1) + '"' + (cur >= totalPages ? ' disabled' : '') + '>下一页</button>';
    return '<div class="codes-page-info">第 <b>' + cur + '</b> / ' + totalPages + ' 页</div><div class="codes-page-buttons">' + out + '</div>';
  }

  function renderCount(rows, totalPages) {
    var start = rows.length ? (state.page - 1) * state.size + 1 : 0;
    var end = Math.min(rows.length, state.page * state.size);
    els.count.innerHTML = '共 <b>' + fmt(rows.length) + '</b> 条' +
      (rows.length ? ' · 当前 ' + fmt(start) + '–' + fmt(end) : '') +
      ' · 第 ' + state.page + ' / ' + totalPages + ' 页';
  }

  function render(resetSelection) {
    if (!hasData()) return;
    var rows = currentRows();
    var totalPages = Math.max(1, Math.ceil(rows.length / state.size));
    state.page = Math.min(Math.max(1, state.page), totalPages);
    var pageStart = (state.page - 1) * state.size;
    if (!rows.length) {
      state.selected = '';
    } else if (resetSelection || !rows.some(function (r) { return r.key === state.selected; })) {
      state.selected = (rows[pageStart] || rows[0]).key;
    }
    renderTable(rows, state.selected);
    renderDetail(findRow(state.selected));
    els.pager.innerHTML = pagerHtml(totalPages);
    renderCount(rows, totalPages);
    els.clear.disabled = !state.q && state.sys === 'all' && state.cat === 'all';
  }

  function syncHash() {
    var h = '#/database/codes';
    if (state.tab !== 'regions') h += '/' + state.tab;
    if (state.selected) h += '/' + encodeURIComponent(state.selected);
    try { history.replaceState(history.state, '', location.pathname + location.search + h); } catch (e) { /* file:// */ }
  }

  function setTab(tab, key) {
    if (TABS.indexOf(tab) < 0) tab = 'regions';
    state.tab = tab;
    state.q = '';
    state.sys = 'all';
    state.cat = 'all';
    state.page = 1;
    state.selected = key || defaultKey(tab);
    els.q.value = '';
    root.querySelectorAll('[data-code-tab]').forEach(function (b) {
      var on = b.dataset.codeTab === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    });
    setFilterOptions();
    jumpToSelected();
    render(false);
    syncHash();
    if (window.scrollY > 260) window.scrollTo({ top: 180, behavior: 'smooth' });
  }

  function setFilterOptions() {
    var defs;
    if (state.tab === 'regions') {
      defs = [['all', '全部类别'], ['特别行政区', '特别行政区'], ['州', '州'], ['空天特区', '空天特区']];
      els.filterLabel.textContent = '类别';
    } else {
      defs = [['all', '全部系统']].concat(['P', 'L', 'G', 'J', 'M', 'S'].map(function (s) { return [s, s + '　' + SYSTEMS[s]]; }));
      els.filterLabel.textContent = '系统';
    }
    els.filter.innerHTML = defs.map(function (d) {
      return '<option value="' + esc(d[0]) + '">' + esc(d[1]) + '</option>';
    }).join('');
    els.filter.value = 'all';
  }

  function applySearch() {
    state.q = els.q.value.trim();
    state.page = 1;
    state.selected = '';
    render(true);
    syncHash();
  }

  function selectRow(code) {
    state.selected = code;
    render(false);
    syncHash();
    if (window.matchMedia('(max-width:1180px)').matches && els.detail) {
      setTimeout(function () { els.detail.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
    }
  }

  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = '已复制';
      btn.classList.add('is-done');
      setTimeout(function () { btn.textContent = old; btn.classList.remove('is-done'); }, 1200);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(text, done); });
    } else {
      fallback(text, done);
    }
  }
  function fallback(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    done();
  }

  function html(tab, id) {
    tab = TABS.indexOf(tab) >= 0 ? tab : 'regions';
    bindData();
    var regionCount = hasData() ? DATA.regions.length : 0;
    var orgCount = hasData() ? DATA.orgs.length : 0;
    var coreCount = hasData() ? DATA.coreOrgs.length : 0;
    var active = function (t) { return t === tab ? ' is-on' : ''; };
    return '<div class="codes-page" id="main"><div class="wrap">' +
      '<div class="db-crumb"><a href="#/database">国家数据库</a><i>/</i><b>代号数据库</b></div>' +
      '<header class="codes-hero">' +
        '<div class="codes-hero-main">' +
          '<div class="db-eyebrow"><span>DB-04 · NATIONAL CODE REGISTRY</span></div>' +
          '<h1>代号数据库</h1>' +
          '<p class="codes-lead">全国地区代码与机关代号的统一登记库。地区按九位分层代码编列，机关按 P / L / G / J / M / S 六系统编列；可按代号、机关名、上级机关或州名检索。</p>' +
        '</div>' +
        '<div class="codes-hero-stats">' +
          '<div><b>' + fmt(regionCount) + '</b><span>地区代码</span></div>' +
          '<div><b>' + fmt(orgCount) + '</b><span>机关代号</span></div>' +
          '<div><b>' + fmt(coreCount) + '</b><span>核心机关</span></div>' +
          '<div><b>06</b><span>权力系统</span></div>' +
        '</div>' +
      '</header>' +
      '<div class="codes-tabs" role="tablist" aria-label="代号库分类">' +
        '<button type="button" data-code-tab="regions" class="codes-tab' + active('regions') + '" role="tab" aria-selected="' + (tab === 'regions') + '"><span>地区代码</span><b>' + fmt(regionCount) + '</b></button>' +
        '<button type="button" data-code-tab="orgs" class="codes-tab' + active('orgs') + '" role="tab" aria-selected="' + (tab === 'orgs') + '"><span>机关代号</span><b>' + fmt(orgCount) + '</b></button>' +
        '<button type="button" data-code-tab="core" class="codes-tab' + active('core') + '" role="tab" aria-selected="' + (tab === 'core') + '"><span>核心机关</span><b>' + fmt(coreCount) + '</b></button>' +
        '<span class="codes-tab-note">数据源：TH/GB 004—2026 补全版 · 2026.11</span>' +
      '</div>' +
      '<div class="codes-body">' +
        '<aside class="codes-side">' +
          '<label class="codes-search"><span>检索</span><input type="search" data-code-q autocomplete="off" placeholder="代号、机关名、上级机关"></label>' +
          '<label class="codes-filter"><span data-code-filter-label>类别</span><select data-code-filter></select></label>' +
          '<div class="codes-side-note"><b>检索提示</b><p>可输入完整代号（如 M04-05）、代号前缀（如 P0）、机关名（如 空间门）或州名（如 雍州）。</p></div>' +
          '<div class="codes-side-note"><b>收录口径</b><p>地区 229 条：227 个一级行政区 + 291/292 两个空天特区。机关 4,137 条：中央与地方机关、内设处室全量登记。</p></div>' +
        '</aside>' +
        '<section class="codes-main" aria-live="polite">' +
          '<div class="codes-toolbar"><div class="codes-result" data-code-count></div><div class="codes-tools">' +
            '<label class="codes-size">每页 <select data-code-size><option value="25">25</option><option value="50" selected>50</option><option value="100">100</option></select></label>' +
            '<button type="button" class="codes-clear" data-code-clear>清除筛选</button>' +
          '</div></div>' +
          '<div class="std-table-wrap codes-table-wrap"><table class="std-table codes-table" data-code-table></table></div>' +
          '<div class="codes-pager" data-code-pager></div>' +
        '</section>' +
        '<aside class="codes-detail" data-code-detail></aside>' +
      '</div>' +
    '</div></div>';
  }

  function mount(rootEl, initialTab, initialId) {
    root = rootEl;
    bindData();
    els.q = root.querySelector('[data-code-q]');
    els.filter = root.querySelector('[data-code-filter]');
    els.filterLabel = root.querySelector('[data-code-filter-label]');
    els.table = root.querySelector('[data-code-table]');
    els.count = root.querySelector('[data-code-count]');
    els.clear = root.querySelector('[data-code-clear]');
    els.pager = root.querySelector('[data-code-pager]');
    els.detail = root.querySelector('[data-code-detail]');
    if (!hasData()) {
      if (els.table) els.table.innerHTML = '<tbody><tr><td><div class="codes-empty"><b>代号数据未载入</b><span>请确认 assets/standards-codes.js 已随页面加载。</span></div></td></tr></tbody>';
      return;
    }
    if (!els.q || !els.table || !els.detail) return;

    state.tab = TABS.indexOf(initialTab) >= 0 ? initialTab : 'regions';
    state.q = '';
    state.sys = 'all';
    state.cat = 'all';
    state.page = 1;
    state.size = 50;
    state.selected = initialId || '';
    root.querySelectorAll('[data-code-tab]').forEach(function (b) {
      var on = b.dataset.codeTab === state.tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    });
    setFilterOptions();

    if (state.selected && !findRow(state.selected)) state.selected = '';
    if (!state.selected) state.selected = defaultKey(state.tab);
    jumpToSelected();
    render(false);

    root.querySelectorAll('[data-code-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () { setTab(btn.dataset.codeTab); });
    });
    els.q.addEventListener('input', function () {
      clearTimeout(filterTimer);
      filterTimer = setTimeout(applySearch, 140);
    });
    els.q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); clearTimeout(filterTimer); applySearch(); }
    });
    els.filter.addEventListener('change', function () {
      if (state.tab === 'regions') state.cat = els.filter.value; else state.sys = els.filter.value;
      state.page = 1;
      state.selected = '';
      render(true);
      syncHash();
    });
    root.querySelector('[data-code-size]').addEventListener('change', function (e) {
      state.size = Number(e.target.value) || 50;
      state.page = 1;
      state.selected = '';
      render(true);
      syncHash();
    });
    els.clear.addEventListener('click', function () {
      state.q = '';
      state.sys = 'all';
      state.cat = 'all';
      state.page = 1;
      state.selected = '';
      els.q.value = '';
      els.filter.value = 'all';
      render(true);
      syncHash();
      els.q.focus();
    });
    root.addEventListener('click', function (e) {
      var copy = e.target.closest('[data-copy-code]');
      if (copy) { copyText(copy.dataset.copyCode, copy); return; }
      var page = e.target.closest('[data-page]');
      if (page && !page.disabled) {
        state.page = Math.max(1, Number(page.dataset.page) || 1);
        state.selected = '';
        render(true);
        syncHash();
        return;
      }
      var tr = e.target.closest('tr[data-code]');
      if (tr) { selectRow(tr.dataset.code); }
    });
    root.addEventListener('keydown', function (e) {
      var tr = e.target.closest && e.target.closest('tr[data-code]');
      if (tr && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        selectRow(tr.dataset.code);
      }
    });
  }

  window.PORTAL_CODES = {
    html: html,
    mount: mount,
    stats: function () {
      bindData();
      return hasData() ? { regions: DATA.regions.length, orgs: DATA.orgs.length, core: DATA.coreOrgs.length } : { regions: 0, orgs: 0, core: 0 };
    }
  };
})();
