/* 天华帝国 · 战舰档案：站内检索、编制筛选与完整参数查阅 */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[char]));
  const arrow = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-5-5 5 5-5 5"/></svg>';
  const searchIcon = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
  const STATUS = { done:'已落地', wip:'设定中', concept:'概念' };
  const SORTS = [['official','设定集顺序'],['name','舰名'],['type','舰种']];
  let DATA = null;
  let promise = null;
  let shipById = new Map();
  let unitById = new Map();
  let typeCounts = new Map();
  let unitCounts = new Map();
  const runtime = new Map();
  let returnShip = '';
  let onChange = () => {};
  let renderContext = { command:false, org:null };

  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (promise) return promise;
    promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/warships.js';
      script.async = true;
      script.onload = () => {
        const data = window.PORTAL_WARSHIPS;
        if (!data || !Array.isArray(data.ships) || !Array.isArray(data.units)) {
          promise = null;
          reject(new Error('战舰档案数据为空'));
          return;
        }
        DATA = data;
        shipById = new Map(data.ships.map(ship => [ship.id, ship]));
        unitById = new Map(data.units.map(unit => [unit.id, unit]));
        typeCounts = new Map();
        unitCounts = new Map();
        runtime.clear();
        for (const [order, ship] of data.ships.entries()) {
          const type = shipType(ship) || '未分类';
          const unitName = unitById.get(ship.parent)?.name || '';
          typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
          unitCounts.set(ship.parent, (unitCounts.get(ship.parent) || 0) + 1);
          runtime.set(ship.id, {
            order,
            type,
            unitName,
            search: [
              ship.name, type, specValue(ship, '舰级'), specValue(ship, '舷号'),
              unitName, ship.summary, ...(ship.tags || []), JSON.stringify(ship)
            ].filter(Boolean).join(' ').toLowerCase(),
          });
        }
        resolve(data);
      };
      script.onerror = () => { promise = null; reject(new Error('无法载入 assets/warships.js')); };
      document.head.appendChild(script);
    });
    return promise;
  }

  function specValue(ship, key) {
    for (const group of ship.spec || []) {
      for (const [name, value] of group.rows || []) if (name === key) return value;
    }
    return '';
  }

  function shipType(ship) {
    return specValue(ship, '舰种');
  }

  function parseRoute(seg, params) {
    const page = Math.max(1, Number(params.get('page')) || 1);
    const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25;
    let ship = '';
    if (seg[1]) {
      try { ship = decodeURIComponent(seg[1]); } catch { ship = seg[1]; }
    }
    return {
      q: params.get('q') || '',
      unit: params.get('unit') || 'all',
      type: params.get('type') || 'all',
      ship,
      sort: SORTS.some(([value]) => value === params.get('sort')) ? params.get('sort') : 'official',
      page,
      size,
    };
  }

  function buildHash(state, route = '/warships') {
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.unit !== 'all') params.set('unit', state.unit);
    if (state.type !== 'all') params.set('type', state.type);
    if (state.sort !== 'official') params.set('sort', state.sort);
    if (state.page > 1) params.set('page', String(state.page));
    if (state.size !== 25) params.set('size', String(state.size));
    const query = params.size ? '?' + params.toString() : '';
    return '#' + route + (state.ship ? '/' + encodeURIComponent(state.ship) : '') + query;
  }

  function normalize(state) {
    if (state.unit !== 'all' && !unitById.has(state.unit)) state.unit = 'all';
    if (state.type !== 'all' && !typeCounts.has(state.type)) state.type = 'all';
    if (!SORTS.some(([value]) => value === state.sort)) state.sort = 'official';
    if (![25, 50, 100].includes(state.size)) state.size = 25;
    if (state.ship && !shipById.has(state.ship)) state.ship = '';
    state.page = Math.max(1, Math.floor(state.page) || 1);
  }

  function matched(state) {
    const tokens = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const rows = DATA.ships.filter(ship => {
      const meta = runtime.get(ship.id);
      if (state.unit !== 'all' && ship.parent !== state.unit) return false;
      if (state.type !== 'all' && meta.type !== state.type) return false;
      return tokens.every(token => meta.search.includes(token));
    });
    rows.sort((a, b) => {
      const aMeta = runtime.get(a.id);
      const bMeta = runtime.get(b.id);
      if (state.q) {
        const query = state.q.toLowerCase();
        const scoreOf = ship => {
          const name = ship.name.toLowerCase();
          if (name === query) return 5;
          if (name.startsWith(query)) return 4;
          if (name.includes(query)) return 2;
          return 1;
        };
        const diff = scoreOf(b) - scoreOf(a);
        if (diff) return diff;
      }
      if (state.sort === 'name') return a.name.localeCompare(b.name, 'zh-CN') || aMeta.order - bMeta.order;
      if (state.sort === 'type') return aMeta.type.localeCompare(bMeta.type, 'zh-CN') || aMeta.order - bMeta.order;
      return aMeta.order - bMeta.order;
    });
    return rows;
  }

  function pageItems(page, pages) {
    if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
    const values = new Set([1, pages, page - 1, page, page + 1]);
    if (page <= 3) { values.add(2); values.add(3); values.add(4); }
    if (page >= pages - 2) { values.add(pages - 1); values.add(pages - 2); values.add(pages - 3); }
    const sorted = [...values].filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);
    return sorted.flatMap((value, index) => index && value - sorted[index - 1] > 1 ? ['…', value] : [value]);
  }

  function unitOptions(state) {
    const all = `<button type="button" class="naval-unit${state.unit === 'all' ? ' is-active' : ''}" data-naval-unit="all" aria-pressed="${state.unit === 'all'}"><span>全部编制</span><small>${DATA.ships.length.toLocaleString('zh-CN')}</small></button>`;
    const rows = DATA.units.map(unit => `<button type="button" class="naval-unit${state.unit === unit.id ? ' is-active' : ''}" data-naval-unit="${esc(unit.id)}" aria-pressed="${state.unit === unit.id}"><span>${esc(unit.name)}</span><small>${(unitCounts.get(unit.id) || 0).toLocaleString('zh-CN')}</small></button>`).join('');
    return all + rows;
  }

  function typeOptions(state) {
    const types = [...typeCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'));
    const all = `<button type="button" class="naval-chip${state.type === 'all' ? ' is-active' : ''}" data-naval-type="all" aria-pressed="${state.type === 'all'}">全部舰种 <span>${DATA.ships.length.toLocaleString('zh-CN')}</span></button>`;
    return all + types.map(([type, count]) => `<button type="button" class="naval-chip${state.type === type ? ' is-active' : ''}" data-naval-type="${esc(type)}" aria-pressed="${state.type === type}">${esc(type)} <span>${count.toLocaleString('zh-CN')}</span></button>`).join('');
  }

  function isMissing(value) {
    return value == null || !String(value).trim() || /^(待填|待定|暂无|未设定)$/.test(String(value).trim());
  }

  function completenessOf(ship) {
    const checks = [
      !isMissing(ship.summary),
      !isMissing(ship.status),
      Array.isArray(ship.tags) && ship.tags.some(tag => !isMissing(tag)),
      (ship.spec || []).some(group => (group.rows || []).some(([, value]) => !isMissing(value))),
      (ship.sections || []).some(section => !isMissing(section.body) || (section.table?.rows || []).some(row => row.some(value => !isMissing(value)))),
      (ship.timeline || []).some(item => !isMissing(item.date) && !isMissing(item.event)),
    ];
    return { score: checks.filter(Boolean).length * 100 / checks.length, filled: checks.filter(Boolean).length, total: checks.length };
  }

  function specParts(ship) {
    const pending = [];
    const groups = [];
    for (const group of ship.spec || []) {
      const rows = [];
      for (const [name, value] of group.rows || []) {
        if (isMissing(value)) pending.push({ group: group.group || '参数', name });
        else rows.push([name, value]);
      }
      if (rows.length) groups.push({ name: group.group || '参数', rows });
    }
    return { groups, pending };
  }

  function shipRow(ship, selected) {
    const hull = specValue(ship, '舷号');
    const shipClass = specValue(ship, '舰级');
    const meta = runtime.get(ship.id);
    const complete = completenessOf(ship);
    return `<button type="button" class="naval-ship-row${selected ? ' is-active' : ''}" data-naval-ship="${esc(ship.id)}" aria-pressed="${selected}">
      <span class="naval-ship-type">${esc(meta.type || '未分类')}<small class="naval-ship-state">${esc(STATUS[ship.status] || ship.status || '设定中')}</small></span>
      <span class="naval-ship-main"><strong>${esc(ship.name)}</strong><small>${esc(meta.unitName)}${shipClass ? ' · ' + esc(shipClass) : ''}</small><span class="naval-ship-meta"><span>完整度 ${Math.round(complete.score)}%</span><span>${complete.filled}/${complete.total} 类</span></span></span>
      <span class="naval-ship-hull">${esc(hull || ship.id)}</span>${arrow}
    </button>`;
  }

  function factRows(ship) {
    const rows = [];
    for (const group of ship.spec || []) {
      if (group.group === '基础') rows.push(...(group.rows || []));
    }
    return rows;
  }

  function bodyHtml(body) {
    return String(body || '').split(/\n{2,}/).map(paragraph => `<p>${esc(paragraph).replaceAll('\n', '<br>')}</p>`).join('');
  }

  function detailHtml(state) {
    const ship = state.ship ? shipById.get(state.ship) : null;
    if (!ship) {
      const unit = state.unit !== 'all' ? unitById.get(state.unit) : null;
      const scopeCount = unit ? unitCounts.get(unit.id) || 0 : DATA.ships.length;
      return `<div class="naval-detail-empty">
        <div class="eyebrow">NAVAL ARCHIVE / 无损档案</div>
        <h2>${unit ? esc(unit.name) : '海军总府'}</h2>
        <p>${unit ? `当前编制收录 <strong>${scopeCount.toLocaleString('zh-CN')}</strong> 艘战舰。` : `全库收录 <strong>${DATA.ships.length.toLocaleString('zh-CN')}</strong> 艘战舰，分属 8 个海军编制。`}选择左侧舰船即可在门户内查看完整档案。</p>
        <dl class="naval-integrity"><div><dt>归属字段</dt><dd>parent 原值保留</dd></div><div><dt>记录字段</dt><dd>spec / sections / timeline 等全量保留</dd></div><div><dt>外部跳转</dt><dd>无</dd></div></dl>
      </div>`;
    }
    const unit = unitById.get(ship.parent);
    const facts = factRows(ship).filter(([, value]) => !isMissing(value));
    const complete = completenessOf(ship);
    const parts = specParts(ship);
    const sections = (ship.sections || []).map(section => `<section class="naval-detail-section"><h3>${esc(section.title || '正文')}</h3>${bodyHtml(section.body)}${section.table ? tableHtml(section.table) : ''}</section>`).join('');
    const specs = parts.groups.map(group => `<section class="naval-spec-group"><h3>${esc(group.name)}</h3>${tableHtml({ head:['项目','设定值'], rows:group.rows })}</section>`).join('');
    const timeline = (ship.timeline || []).map(item => `<li><time>${esc(item.date || '待填')}</time><span>${esc(item.event || '')}</span></li>`).join('');
    const raw = JSON.stringify(ship, null, 2);
    return `<div class="naval-detail-head">
      <div class="naval-detail-return"><span>完整度 <strong>${Math.round(complete.score)}%</strong> · ${complete.filled}/${complete.total} 类</span><button type="button" class="naval-list-return" data-naval-list-return>返回列表</button></div>
      <div class="eyebrow">WARSHIP RECORD / ${esc(ship.id)}</div>
      <div class="naval-detail-title"><h2 tabindex="-1">${esc(ship.name)}</h2><span class="naval-status">${esc(STATUS[ship.status] || ship.status || '设定中')}</span></div>
      <div class="naval-tags">${(ship.tags || []).map(tag => `<span>${esc(tag)}</span>`).join('')}</div>
      <nav class="naval-path" aria-label="舰船归属"><span>天华帝国</span><i>/</i><span>海军总府</span><i>/</i><span>${esc(unit?.name || ship.parent)}</span><i>/</i><strong>${esc(ship.name)}</strong></nav>
      ${ship.summary ? `<p class="naval-summary">${esc(ship.summary)}</p>` : ''}
    </div>
    ${facts.length ? `<section class="naval-detail-section"><h3>基础档案</h3><dl class="naval-facts">${facts.map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(value || '待填')}</dd></div>`).join('')}</dl></section>` : ''}
    ${sections}
    ${specs ? `<section class="naval-detail-section"><h3>完整参数</h3><div class="naval-specs">${specs}</div></section>` : ''}
    ${parts.pending.length ? `<details class="naval-pending"><summary>待补字段 <span>${parts.pending.length}</span></summary><div class="naval-table-wrap"><table class="naval-table"><thead><tr><th>参数组</th><th>项目</th><th>状态</th></tr></thead><tbody>${parts.pending.map(row => `<tr><td>${esc(row.group)}</td><td>${esc(row.name)}</td><td>待补</td></tr>`).join('')}</tbody></table></div><p>仅标记门户内未填写的展示值，不修改舰船原始记录。</p></details>` : ''}
    ${timeline ? `<section class="naval-detail-section"><h3>建造与服役</h3><ol class="naval-timeline">${timeline}</ol></section>` : ''}
    <section class="naval-detail-section"><h3>记录元数据</h3><dl class="naval-facts"><div><dt>稳定 ID</dt><dd>${esc(ship.id)}</dd></div><div><dt>上级 ID</dt><dd>${esc(ship.parent)}</dd></div><div><dt>国家</dt><dd>${esc(ship.nation || '')}</dd></div><div><dt>类别</dt><dd>${esc(ship.category || '')}</dd></div><div><dt>子类</dt><dd>${esc(ship.sub || '')}</dd></div></dl></section>
    <details class="naval-raw"><summary>查看原始记录 JSON</summary><pre>${esc(raw)}</pre><button type="button" class="naval-copy" data-naval-copy="${esc(ship.id)}">复制完整记录</button><span class="naval-copy-status" role="status" aria-live="polite"></span></details>`;
  }

  function tableHtml(table) {
    const head = (table.head || []).map(value => `<th>${esc(value)}</th>`).join('');
    const rows = (table.rows || []).map(row => `<tr>${row.map(value => `<td>${esc(value ?? '')}</td>`).join('')}</tr>`).join('');
    return `<div class="naval-table-wrap"><table class="naval-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function render(state, options = {}) {
    if (!DATA) return;
    normalize(state);
    const command = 'command' in options ? Boolean(options.command) : renderContext.command;
    const commandOrg = 'command' in options ? options.org || null : renderContext.org;
    renderContext = { command, org:commandOrg };
    const commandDuty = commandOrg?.duty || DATA.navy?.summary || '负责海军的建设、训练与作战指挥；统辖各海军编制。';
    const active = document.activeElement;
    const preserveQuery = options.preserveQuery && active?.matches('[data-naval-query]');
    const selection = preserveQuery ? [active.selectionStart, active.selectionEnd] : null;
    const rows = matched(state);
    const pages = Math.max(1, Math.ceil(rows.length / state.size));
    if (state.page > pages) state.page = pages;
    const start = (state.page - 1) * state.size;
    const visible = rows.slice(start, start + state.size);
    const selected = state.ship ? shipById.get(state.ship) : null;
    const unit = state.unit !== 'all' ? unitById.get(state.unit) : null;
    const typeOptionsHtml = typeOptions(state);
    const sortOptions = SORTS.map(([value, label]) => `<option value="${value}"${state.sort === value ? ' selected' : ''}>${label}</option>`).join('');
    const pagination = pageItems(state.page, pages).map(item => item === '…' ? '<span class="naval-page-ellipsis">…</span>' : `<button type="button" class="naval-page${item === state.page ? ' is-active' : ''}" data-naval-page="${item}" aria-current="${item === state.page ? 'page' : 'false'}">${item}</button>`).join('');
    const breadcrumb = command
      ? '<nav class="naval-breadcrumb" aria-label="面包屑"><a href="#/">国家综合门户</a><span>/</span><a href="#/institutions">机构名录</a><span>/</span><span aria-current="page">海军总府</span></nav>'
      : '<nav class="naval-breadcrumb" aria-label="面包屑"><a href="#/">国家综合门户</a><span>/</span><a href="#/navy-command">海军总府</a><span>/</span><span>战舰档案</span></nav>';
    const commandBrief = command ? `<section class="naval-command-brief" aria-label="海军总府机构概况">
      <div class="naval-command-duty"><div class="eyebrow">INSTITUTION PROFILE</div><h2>机构概况</h2><p>${esc(commandDuty)}</p><a class="text-link" href="#/institutions">返回机构名录 ${arrow}</a></div>
      <dl class="naval-command-facts"><div><dt>所属体系</dt><dd>政府体系 · 国防</dd></div><div><dt>直接上级</dt><dd>${esc(commandOrg?.parentName || '中央军事委员会')}</dd></div><div><dt>直属编制</dt><dd>${DATA.units.length} 个</dd></div><div><dt>档案收录</dt><dd>${DATA.ships.length.toLocaleString('zh-CN')} 艘</dd></div></dl>
    </section>` : '';
    $('#view').innerHTML = `<div class="${command ? 'naval-page naval-command-page' : 'wrap naval-page'}" id="main">
      ${breadcrumb}
      <header class="naval-hero">
        <div class="naval-hero-copy"><div class="eyebrow">${command ? 'IMPERIAL NAVY COMMAND' : 'IMPERIAL NAVAL ARCHIVE'}</div><h1>${command ? '海军总府' : '战舰档案'}</h1><p>${command ? esc(commandDuty) : '官网设定原录入户，沿海军总府与编制关系查阅每一艘战舰。名称、参数、舰种、舷号与原始字段均在门户内完整呈现。'}</p>
          <div class="naval-stats"><div><strong>${DATA.ships.length.toLocaleString('zh-CN')}</strong><span>收录战舰</span></div><div><strong>${DATA.units.length}</strong><span>海军编制</span></div><div><strong>${typeCounts.size}</strong><span>舰种</span></div><div><strong>0</strong><span>外部跳转</span></div></div>
        </div>
      </header>
      ${commandBrief}
      <section class="naval-workspace${selected ? ' has-selection' : ''}" aria-label="战舰档案工作区">
        <aside class="naval-units" aria-label="海军编制"><div class="naval-panel-title"><span>编制归属</span><small>PARENT</small></div><div class="naval-unit-list">${unitOptions(state)}</div><p class="naval-unit-note">所有舰船的 <code>parent</code> 均指向对应编制，未改写、未扁平化。</p></aside>
        <section class="naval-results" id="naval-results">
          <form class="naval-search" data-naval-search role="search">${searchIcon}<input type="search" data-naval-query value="${esc(state.q)}" aria-label="搜索战舰档案" placeholder="舰名、舰种、舰级、舷号或所属编制"><button type="submit" class="primary">检索</button></form>
          <div class="naval-filter-head"><div><span class="eyebrow">SHIP TYPE</span><h2>${esc(unit?.name || '全部战舰')}</h2></div><button type="button" class="naval-reset" data-naval-reset>重置筛选</button></div>
          <div class="naval-chips" role="group" aria-label="舰种筛选">${typeOptionsHtml}</div>
          <div class="naval-result-bar"><span role="status" aria-live="polite">共 <strong>${rows.length.toLocaleString('zh-CN')}</strong> 艘${rows.length ? ` · 显示 ${start + 1}–${Math.min(start + state.size, rows.length)}` : ''}</span><label>排序 <select data-naval-sort aria-label="战舰排序">${sortOptions}</select></label><label>每页 <select data-naval-size aria-label="每页战舰数"><option value="25"${state.size === 25 ? ' selected' : ''}>25</option><option value="50"${state.size === 50 ? ' selected' : ''}>50</option><option value="100"${state.size === 100 ? ' selected' : ''}>100</option></select></label></div>
          <div class="naval-ship-list">${visible.length ? visible.map(ship => shipRow(ship, ship.id === state.ship)).join('') : '<div class="naval-empty"><h3>没有符合条件的战舰</h3><p>可更换舰种、编制或检索词。</p><button type="button" class="naval-reset" data-naval-reset>查看全部战舰</button></div>'}</div>
          ${rows.length > state.size ? `<nav class="naval-pagination" aria-label="战舰分页"><button type="button" class="naval-page" data-naval-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''}>上一页</button>${pagination}<button type="button" class="naval-page" data-naval-page="${state.page + 1}" ${state.page === pages ? 'disabled' : ''}>下一页</button></nav>` : ''}
        </section>
        <aside class="naval-detail" id="naval-detail" aria-live="polite">${detailHtml(state)}</aside>
      </section>
      <p class="naval-source">数据来源：天工开物官网设定集 <code>${esc(DATA.source.file)}</code> · 源文件 SHA-256 <code>${esc(DATA.source.sha256.slice(0, 16))}…</code> · 记录摘要 <code>${esc(DATA.recordsSha256.slice(0, 16))}…</code></p>
    </div>`;
    if (preserveQuery && selection) {
      const input = $('[data-naval-query]');
      input?.focus({ preventScroll: true });
      input?.setSelectionRange(selection[0], selection[1]);
    }
  }

  function loadingHtml(command = false) {
    return `<div class="${command ? 'naval-command-page view-loading' : 'wrap view-loading'}" id="main" aria-busy="true"><div class="loading-mark" aria-hidden="true"></div><div class="eyebrow">${command ? 'IMPERIAL NAVY COMMAND' : 'IMPERIAL NAVAL ARCHIVE'}</div><h1>${command ? '海军总府' : '战舰档案'}</h1><p>正在载入${command ? '海军总府与舰船档案' : '2,486 艘战舰的完整设定档案'}……</p></div>`;
  }

  function errorHtml(command = false) {
    return `<div class="${command ? 'naval-command-page view-loading' : 'wrap view-loading'}" id="main"><div class="eyebrow">${command ? 'IMPERIAL NAVY COMMAND' : 'IMPERIAL NAVAL ARCHIVE'}</div><h1>${command ? '海军总府' : '战舰档案'}暂时无法加载</h1><p>请重试。</p><button type="button" class="primary" data-retry-warships>重新加载</button></div>`;
  }

  function connect(syncUrl) {
    if (connect.ready) return;
    connect.ready = true;
    onChange = syncUrl;
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-naval-unit],[data-naval-type],[data-naval-ship],[data-naval-page],[data-naval-reset],[data-naval-copy],[data-naval-list-return]');
      if (!button) return;
      const chosenShip = button.dataset.navalShip || '';
      if (button.hasAttribute('data-naval-list-return')) {
        const returnId = returnShip || state.ship;
        state.ship = '';
        render(state);
        onChange(true);
        const row = document.querySelector(`[data-naval-ship="${CSS.escape(returnId)}"]`);
        row?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'center' });
        row?.focus({ preventScroll:true });
        return;
      }
      if (button.dataset.navalUnit) {
        state.unit = button.dataset.navalUnit; state.page = 1; state.ship = '';
      } else if (button.dataset.navalType) {
        state.type = button.dataset.navalType; state.page = 1; state.ship = '';
      } else if (button.dataset.navalShip) {
        returnShip = button.dataset.navalShip;
        state.ship = button.dataset.navalShip;
      } else if (button.dataset.navalPage && !button.disabled) {
        state.page = Number(button.dataset.navalPage);
      } else if (button.hasAttribute('data-naval-reset')) {
        Object.assign(state, { q:'', unit:'all', type:'all', ship:'', sort:'official', page:1 });
      } else if (button.dataset.navalCopy) {
        copyRecord(button);
        return;
      }
      render(state);
      onChange(true);
      if (button.dataset.navalPage) $('#naval-results')?.scrollIntoView({ behavior:'smooth', block:'start' });
      if (chosenShip) {
        if (innerWidth <= 1199) $('#naval-detail')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start' });
        $('#naval-detail h2')?.focus({ preventScroll:true });
      }
    });
    document.addEventListener('submit', event => {
      const form = event.target.closest('[data-naval-search]');
      if (!form) return;
      event.preventDefault();
      state.q = form.querySelector('[data-naval-query]').value;
      state.page = 1;
      render(state);
      onChange(true);
    });
    document.addEventListener('input', event => {
      if (!event.target.matches('[data-naval-query]')) return;
      state.q = event.target.value;
      state.page = 1;
      render(state, { preserveQuery:true });
      onChange(false);
    });
    document.addEventListener('change', event => {
      if (event.target.matches('[data-naval-sort]')) state.sort = event.target.value;
      else if (event.target.matches('[data-naval-size]')) { state.size = Number(event.target.value); state.page = 1; }
      else return;
      render(state);
      onChange(true);
    });
  }

  async function copyRecord(button) {
    const ship = shipById.get(button.dataset.navalCopy);
    if (!ship) return;
    const text = JSON.stringify(ship, null, 2);
    const status = button.parentElement.querySelector('.naval-copy-status');
    try {
      await navigator.clipboard.writeText(text);
      if (status) status.textContent = '已复制完整记录';
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      area.remove();
      if (status) status.textContent = copied ? '已复制记录' : '复制失败，请手动选择 JSON';
    }
  }

  let state = { q:'', unit:'all', type:'all', ship:'', sort:'official', page:1, size:25 };
  function setState(next) { state = next; }

  window.PORTAL_NAVAL = {
    load,
    ready: () => Boolean(DATA),
    parseRoute,
    buildHash,
    render,
    setState,
    loadingHtml,
    errorHtml,
    connect,
  };
})();
