/* 天华帝国 · 国家数据库中转中心
   法典库、干部资料库、文书计量库与代号库的统一登记入口。样式只使用门户主题变量。 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function num(n) { return Number(n || 0).toLocaleString('zh-CN'); }

  function laws() { return window.PORTAL_LAWS || []; }
  function leaderData() { return window.PORTAL_LEADER || { head: null, groups: [] }; }
  function totalArticles() {
    return laws().reduce(function (a, x) { return a + (x.articles || 0); }, 0);
  }
  function seats() {
    return leaderData().groups.reduce(function (a, g) { return a + (g.people || []).length; }, 0);
  }
  function namedPeople() {
    var seen = {}, n = 0;
    leaderData().groups.forEach(function (g) {
      (g.people || []).forEach(function (p) {
        if (p.name && p.pid && !seen[p.pid]) { seen[p.pid] = 1; n++; }
      });
    });
    return n;
  }
  function codeStats() {
    var d = window.PORTAL_CODE_DATA;
    return {
      regions: d && Array.isArray(d.regions) ? d.regions.length : 0,
      orgs: d && Array.isArray(d.orgs) ? d.orgs.length : 0,
      core: d && Array.isArray(d.coreOrgs) ? d.coreOrgs.length : 0
    };
  }

  function crumb(parts) {
    return '<div class="wrap db-crumb">' + parts.map(function (p) {
      return p[1] ? '<a href="' + esc(p[1]) + '">' + esc(p[0]) + '</a><i>/</i>' : '<b>' + esc(p[0]) + '</b>';
    }).join('') + '</div>';
  }

  function rowHtml(o) {
    // 除 href 外，其余字段同样走 esc()：这层是公用拼装函数，
    // 以后接进来源数据时不该再依赖「调用方保证是常量」这个假设。
    return '<article class="db-row is-' + esc(o.key) + '">' +
      '<div class="db-row-no"><b>' + esc(o.idx) + '</b><span>' + esc(o.no) + '</span></div>' +
      '<div class="db-seal" aria-hidden="true">' + esc(o.seal) + '</div>' +
      '<div class="db-row-main">' +
        '<h3><a href="' + esc(o.href) + '">' + esc(o.name) + '</a></h3>' +
        '<p>' + esc(o.desc) + '</p>' +
        '<div class="db-row-quick"><span>快捷跳转</span>' + o.quick.map(function (q) {
          return '<a href="' + esc(q[1]) + '">' + esc(q[0]) + '</a>';
        }).join('') + '</div>' +
      '</div>' +
      '<dl class="db-row-stats">' + o.stats.map(function (s) {
        return '<div><dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '<small>' + esc(s[2]) + '</small></dd></div>';
      }).join('') + '</dl>' +
      '<div class="db-row-go"><a class="db-enter" href="' + esc(o.href) + '">' + esc(o.enter) + '<span aria-hidden="true">→</span></a><small>' + esc(o.note) + '</small></div>' +
    '</article>';
  }

  function html() {
    var lawCount = laws().length;
    var arts = totalArticles();
    var seatCount = seats();
    var named = namedPeople();
    var records = arts + seatCount;
    var codes = codeStats();

    var codexRow = rowHtml({
      key: 'codex', idx: '01', no: 'DB-01', seal: '典',
      name: '国家法典库',
      desc: '帝国现行法典与党章全文，按七大法治板块编列，双版式对照阅读。',
      stats: [['法典', num(lawCount), '部'], ['条文', num(arts), '条'], ['板块', '07', '类']],
      quick: [
        ['宪法', '#/database/codex/law-001'],
        ['党章', '#/database/codex/party-001'],
        ['刑法典', '#/database/codex/law-029'],
        ['民法典', '#/database/codex/law-030']
      ],
      href: '#/database/codex', enter: '进入法典工作台', note: '双版式 · 法内检索'
    });

    var leaderRow = rowHtml({
      key: 'leader', idx: '02', no: 'DB-02', seal: '干',
      name: '干部资料库',
      desc: '党、政、议、军四系在任领导成员，按机关列名，附职务、简历与任职。',
      stats: [['系统', '04', '系'], ['席位', num(seatCount), '席'], ['简历', ('0' + named).slice(-2), '份']],
      quick: [
        ['最高领袖', '#/database/leaders/sovereign'],
        ['副主席', '#/database/leaders/vice'],
        ['四系名录', '#/database/leaders']
      ],
      href: '#/database/leaders', enter: '进入干部资料库', note: '未具名者留位'
    });

    var standardsRow = rowHtml({
      key: 'standards', idx: '03', no: 'DB-03', seal: '文',
      name: '国家文书及计量数据库',
      desc: '文书格式、法典格式、计量、历法、符号五册；四册现行、符号拟议，十二种文书样张统一查阅。',
      stats: [['分册', '05', '册'], ['现行', '04', '册'], ['样张', '12', '式']],
      quick: [
        ['文书格式', '#/database/standards/clause-1'],
        ['法典格式', '#/database/standards/codex'],
        ['计量标准', '#/database/standards/measure'],
        ['历法标准', '#/database/standards/calendar'],
        ['样张墙', '#/database/standards/samples']
      ],
      href: '#/database/standards', enter: '进入文书计量库', note: '五册 · 十二样张'
    });

    var codesRow = rowHtml({
      key: 'codes', idx: '04', no: 'DB-04', seal: '号',
      name: '代号数据库',
      desc: '全国 229 条地区代码与 4,137 条机关代号，按 P / L / G / J / M / S 六系统编列，支持代号、机关名与上级检索。',
      stats: [['地区', num(codes.regions), '条'], ['机关', num(codes.orgs), '条'], ['系统', '06', '系']],
      quick: [
        ['地区代码', '#/database/codes/regions'],
        ['机关代号', '#/database/codes/orgs'],
        ['核心机关', '#/database/codes/core']
      ],
      href: '#/database/codes', enter: '进入代号数据库', note: '六系统 · 全量可检索'
    });

    return '<div class="db-hub" id="main">' +
      '<header class="db-hero"><div class="wrap db-hero-grid">' +
        '<div>' +
          '<div class="db-eyebrow"><span>NATIONAL DATA REGISTRY · 国家数据库</span></div>' +
          '<h1>国家数据库中转中心</h1>' +
          '<p class="db-lead">一处登记，四库分流。法典、干部档案、文书计量与机关代号，先在这里检索，再进入对应的库。</p>' +
          '<div class="db-hero-meta">' +
            '<span><b>04</b>在册库</span>' +
            '<span><b>' + num(codes.regions + codes.orgs) + '</b>地区·机关</span>' +
            '<span><b>05</b>文书分册</span>' +
            '<span><b class="is-date">2026.11</b>最近校订</span>' +
          '</div>' +
        '</div>' +
        '<aside class="db-hero-note">' +
          '<span class="note-label">登记口径</span>' +
          '<p>法典按“部—条”计，干部按“人—席”计，文书计量按“册—节”计，代号按“地区—机关”计；同一人兼数职者，于其主要任职处列名，余处以“兼”注明。</p>' +
          '<a href="#/database/codes">查看代号数据库 →</a>' +
        '</aside>' +
      '</div></header>' +

      '<section class="db-console" aria-label="统一检索">' +
        '<div class="wrap db-console-grid">' +
          '<div class="db-console-label"><span>统一检索</span><small>ONE QUERY · FOUR REGISTRIES</small></div>' +
          '<form class="db-search" data-db-search role="search">' +
            '<input type="search" data-db-q autocomplete="off" placeholder="法典条文、干部姓名、文书计量或机关代号">' +
            '<button type="submit">检索</button>' +
          '</form>' +
          '<div class="db-suggest" data-db-suggest hidden></div>' +
        '</div>' +
      '</section>' +

      '<section class="db-registry wrap">' +
        '<div class="db-reg-head">' +
          '<div>' +
            '<div class="db-eyebrow"><span>REGISTRY INDEX</span></div>' +
            '<h2>库登记簿</h2>' +
            '<p>四库统一登记；每库附规模统计与快捷跳转。</p>' +
          '</div>' +
          '<div class="db-reg-count"><b>04</b><span>库在册</span></div>' +
        '</div>' +
        '<div class="db-rows">' + codexRow + leaderRow + standardsRow + codesRow + '</div>' +
        '<div class="db-reg-tail"><span>演示说明</span><p>静态演示：全部数据取自前端文件，检索在本机完成，不连接服务器。</p></div>' +
      '</section>' +

      '<section class="db-links wrap">' +
        '<div class="db-links-head"><h2>关联入口</h2><span>ALSO IN THE PORTAL</span></div>' +
        '<div class="db-links-list">' +
          '<a href="#/database/codes"><b>代号数据库</b><span>229 地区 · 4,137 机关</span><i>→</i></a>' +
          '<a href="#/database/standards"><b>国家文书及计量数据库</b><span>五册 · 十二种样张</span><i>→</i></a>' +
          '<a href="#/topics"><b>专题公开</b><span>13 篇主题索引</span><i>→</i></a>' +
          '<a href="#/institutions"><b>机构名录</b><span>党政议三系</span><i>→</i></a>' +
        '</div>' +
      '</section>' +
    '</div>';
  }

  function buildIndex() {
    var idx = [];
    laws().forEach(function (l) {
      idx.push({
        kind: '法典',
        title: '《' + l.name + '》',
        meta: [l.code, l.catLabel].filter(Boolean).join(' · '),
        href: '#/database/codex/' + encodeURIComponent(l.id),
        hay: [l.name, l.code, l.docNo, l.catLabel].filter(Boolean).join(' ').toLowerCase()
      });
    });
    var seen = {};
    leaderData().groups.forEach(function (g) {
      (g.people || []).forEach(function (p) {
        var key = p.pid || p.id;
        if (!key || seen[key]) return;
        seen[key] = 1;
        var name = p.name || p.postFull || p.post || '未具名';
        idx.push({
          kind: '干部',
          title: name,
          meta: [g.name, p.postFull || p.post].filter(Boolean).join(' · '),
          href: '#/database/leaders/' + encodeURIComponent(key),
          hay: [name, p.postFull, p.post, g.name].filter(Boolean).join(' ').toLowerCase()
        });
      });
    });
    (window.PORTAL_STANDARDS_INDEX || []).forEach(function (item) {
      idx.push({
        kind: item.kind || '文书计量',
        title: item.title,
        meta: item.meta || '',
        href: item.href,
        hay: (item.hay || [item.title, item.meta].filter(Boolean).join(' ')).toLowerCase()
      });
    });
    var codeData = window.PORTAL_CODE_DATA;
    if (codeData && Array.isArray(codeData.regions)) {
      codeData.regions.forEach(function (r) {
        var cat = r.code === '000000000' ? '特别行政区' : (String(r.code).slice(0, 3) === '291' || String(r.code).slice(0, 3) === '292' ? '空天特区' : '州');
        idx.push({
          kind: '地区代码',
          title: r.code + ' · ' + r.name,
          meta: [cat, r.plate].filter(Boolean).join(' · '),
          href: '#/database/codes/regions/' + encodeURIComponent(r.code),
          hay: [r.code, r.name, r.short, r.plate, cat, (r.provinces || []).join(' ')].filter(Boolean).join(' ').toLowerCase()
        });
      });
    }
    if (codeData && Array.isArray(codeData.orgs)) {
      codeData.orgs.forEach(function (o) {
        idx.push({
          kind: '机关代号',
          title: o.code + ' · ' + o.name,
          meta: [o.systemName || o.system, o.level, o.parent].filter(Boolean).join(' · '),
          href: '#/database/codes/orgs/' + encodeURIComponent(o.code),
          hay: [o.code, o.name, o.system, o.systemName, o.level, o.parent, o.type].filter(Boolean).join(' ').toLowerCase()
        });
      });
    }
    return idx;
  }

  function mount(root) {
    var form = root.querySelector('[data-db-search]');
    var input = root.querySelector('[data-db-q]');
    var box = root.querySelector('[data-db-suggest]');
    if (!form || !input || !box) return;
    var idx = buildIndex();

    if (window.PORTAL_DATABASE._offDoc) window.PORTAL_DATABASE._offDoc();

    function close() { box.hidden = true; box.innerHTML = ''; }
    function query(q) {
      var toks = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
      if (!toks.length) return null;
      var hits = idx.filter(function (x) {
        return toks.every(function (t) { return x.hay.indexOf(t) >= 0; });
      });
      return { hits: hits, toks: toks };
    }
    function show(q) {
      var r = query(q);
      if (!r || !r.hits.length) {
        if (String(q || '').trim()) {
          box.innerHTML = '<div class="db-sug-empty">没有找到匹配项。试试“刑法典”“TH/LAW 029”“中央委员会副主席”“文书格式”“M04-05”“雍州”。</div>';
          box.hidden = false;
        } else close();
        return;
      }
      var shown = r.hits.slice(0, 8);
      box.innerHTML = '<div class="db-sug-head"><span>检索结果</span><span>' + num(r.hits.length) + ' 条' + (r.hits.length > shown.length ? ' · 显示前 8' : '') + '</span></div>' +
        shown.map(function (h) {
          return '<a class="db-sug-item" href="' + esc(h.href) + '">' +
            '<span class="db-sug-kind">' + esc(h.kind) + '</span>' +
            '<span class="db-sug-body"><b>' + esc(h.title) + '</b><small>' + esc(h.meta) + '</small></span>' +
            '<span class="db-sug-go" aria-hidden="true">→</span>' +
          '</a>';
        }).join('');
      box.hidden = false;
      box.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', close); });
    }

    input.addEventListener('input', function () { show(input.value.trim()); });
    input.addEventListener('focus', function () { if (input.value.trim()) show(input.value.trim()); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = input.value.trim();
      var r = query(q);
      if (r && r.hits.length) {
        var href = r.hits[0].href;
        if (window.__portalGo) window.__portalGo(href); else location.hash = href;
        close();
      } else if (q) show(q);
    });

    function onDoc(e) {
      if (!root.contains(e.target)) close();
    }
    document.addEventListener('click', onDoc);
    window.PORTAL_DATABASE._offDoc = function () { document.removeEventListener('click', onDoc); };
    window.PORTAL_DATABASE._close = close;
  }

  window.PORTAL_DATABASE = {
    html: html,
    mount: mount,
    crumb: crumb,
    stats: function () {
      var c = codeStats();
      return { laws: laws().length, articles: totalArticles(), seats: seats(), named: namedPeople(), standards: (window.PORTAL_STANDARDS_INDEX || []).length, regions: c.regions, orgs: c.orgs, core: c.core };
    }
  };
})();
