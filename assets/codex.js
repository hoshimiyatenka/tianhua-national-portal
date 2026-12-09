/* 天华帝国 · 国家制度全宽一屏三栏工作台 + 独立全屏法典阅览界面 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var CATS = [
    ['all', '全部法典'],
    ['core', '实体母法'],
    ['constitution', '宪政与政权架构'],
    ['procedure', '诉讼与治安执行'],
    ['economy', '经济与劳动市场'],
    ['security', '国安外交与军事'],
    ['territory', '国土资源与交通'],
    ['digital', '数字科技与民生文化']
  ];

  function buildPaperHtml(law, prefixId) {
    var tocOpts = [];
    var bodyParts = [];
    var secIdx = 0;
    law.blocks.forEach(function (b, bi) {
      if (b.t === 'h2' || b.t === 'h3' || b.t === 'h4') {
        secIdx++;
        var aid = prefixId + '-sec-' + secIdx;
        tocOpts.push({ id: aid, lvl: b.t, text: b.v });
        bodyParts.push('<' + b.t + ' class="codex-' + b.t + '" id="' + aid + '">' + esc(b.v) + '</' + b.t + '>');
      } else if (b.t === 'a') {
        var titleSpan = b.k ? '<span class="codex-art-title">【' + esc(b.k) + '】</span>' : '';
        var ps = b.p.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
        bodyParts.push(
          '<div class="codex-article" data-art-idx="' + bi + '">' +
            '<div class="codex-article-head">' +
              '<div><span class="codex-art-num">' + esc(b.n) + '</span>' + titleSpan + '</div>' +
              '<button type="button" class="codex-copy-btn" data-copy-art="' + bi + '">复制引用</button>' +
            '</div>' +
            ps +
          '</div>'
        );
      } else if (b.t === 'p') {
        bodyParts.push('<p style="line-height:1.8;text-indent:2em;margin:0 0 10px">' + esc(b.v) + '</p>');
      }
    });

    var noticeText = '《' + law.name + '》（共 ' + law.articles + ' 条）已经' + law.issuer + '审议通过，现予公布，自公布之日起施行。本法公文印发本（' + law.docNo + '）与本国家法典标准出版文本（' + law.code + '）具有同等法律效力。';

    var paperHtml =
      '<article class="codex-paper font-md' + (law.isParty ? ' is-party' : '') + '" id="' + prefixId + '-paper">' +
        '<div class="codex-edition-head" id="' + prefixId + '-head-codex">' +
          '<div class="codex-edition-code">' + esc(law.code) + ' · 国家法典标准文本</div>' +
          '<h1>' + esc(law.name) + '</h1>' +
          '<div class="codex-edition-order">' + esc(law.orderNo) + ' ｜ ' + esc(law.docNo) + '</div>' +
          '<div class="codex-edition-notice">' + esc(noticeText) + '</div>' +
        '</div>' +
        '<div class="codex-official-head" id="' + prefixId + '-head-official" style="display:none">' +
          '<div class="codex-official-issuer">' + esc(law.issuer) + '文件</div>' +
          '<div class="codex-official-docno">' + esc(law.docNo) + '</div>' +
          '<div class="codex-official-title">关于公布施行《' + esc(law.name) + '》的决定</div>' +
          '<div style="font-size:13.5px;color:var(--muted);max-width:680px;margin:10px auto 0;text-align:left;text-indent:2em;line-height:1.72">' + esc(noticeText) + '</div>' +
        '</div>' +
        '<div class="codex-body-inner">' + bodyParts.join('') + '</div>' +
        '<footer class="codex-colophon">' +
          '<div><strong>法典名称：</strong>《' + esc(law.name) + '》</div>' +
          '<div><strong>法典编号：</strong>' + esc(law.code) + '</div>' +
          '<div><strong>对应公文：</strong>' + esc(law.docNo) + '</div>' +
          '<div><strong>版式依据：</strong><a href="#/standards/codex" >TH/LAW 000—2026 通用法典格式</a></div>' +
        '</footer>' +
      '</article>';

    return { paperHtml: paperHtml, tocOpts: tocOpts };
  }

  function bindPaperInteractions(container, law, prefixId) {
    var paper = document.getElementById(prefixId + '-paper');
    var hCodex = document.getElementById(prefixId + '-head-codex');
    var hOff = document.getElementById(prefixId + '-head-official');
    var scrollBox = document.getElementById(prefixId + '-scroll');

    container.querySelectorAll('.codex-mode-btn').forEach(function (btn) {
      btn.onclick = function () {
        var mode = btn.getAttribute('data-mode');
        container.querySelectorAll('.codex-mode-btn').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        if (paper) paper.classList.toggle('mode-official', mode === 'official');
        if (scrollBox) scrollBox.classList.toggle('mode-official-bg', mode === 'official');
        if (hCodex) hCodex.style.display = mode === 'official' ? 'none' : '';
        if (hOff) hOff.style.display = mode === 'official' ? '' : 'none';
      };
    });

    container.querySelectorAll('.codex-font-btn').forEach(function (btn) {
      btn.onclick = function () {
        var sz = btn.getAttribute('data-fsize');
        container.querySelectorAll('.codex-font-btn').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        if (paper) {
          paper.classList.remove('font-sm', 'font-md', 'font-lg');
          paper.classList.add('font-' + sz);
        }
      };
    });

    var secSel = container.querySelector('.wb-sec-select');
    if (secSel) {
      secSel.onchange = function () {
        var el = document.getElementById(secSel.value);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    }

    var findInp = container.querySelector('.codex-find-input');
    var findCnt = container.querySelector('.codex-find-count');
    var artNodes = Array.prototype.slice.call(container.querySelectorAll('.codex-article'));
    var origHtmls = artNodes.map(function (n) { return n.innerHTML; });
    // 高亮走 DOM 节点，不再往回写 innerHTML：文本里若有 &lt; 或 &amp;，
    // 先读 textContent 再拼 innerHTML 会把这些字符重新解释成标签。
    function clearMarks(node) {
      node.querySelectorAll('mark.codex-hl').forEach(function (m) {
        m.replaceWith(document.createTextNode(m.textContent));
      });
      node.normalize();
    }
    function markIn(node, re) {
      var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
      var targets = [];
      var cur;
      while ((cur = walker.nextNode())) {
        if (re.test(cur.nodeValue)) targets.push(cur);
        re.lastIndex = 0;
      }
      targets.forEach(function (textNode) {
        var value = textNode.nodeValue;
        var frag = document.createDocumentFragment();
        var at = 0;
        var hit;
        re.lastIndex = 0;
        while ((hit = re.exec(value))) {
          if (hit.index > at) frag.appendChild(document.createTextNode(value.slice(at, hit.index)));
          var mark = document.createElement('mark');
          mark.className = 'codex-hl';
          mark.textContent = hit[0];
          frag.appendChild(mark);
          at = hit.index + hit[0].length;
          if (hit[0].length === 0) re.lastIndex++;
        }
        if (at < value.length) frag.appendChild(document.createTextNode(value.slice(at)));
        textNode.replaceWith(frag);
      });
    }
    if (findInp) {
      findInp.value = '';
      if (findCnt) findCnt.textContent = '';
      findInp.oninput = function () {
        var q = (findInp.value || '').trim();
        var hits = 0;
        artNodes.forEach(function (node, i) {
          node.innerHTML = origHtmls[i];
          if (!q) { node.classList.remove('is-hidden'); return; }
          if ((node.textContent || '').toLowerCase().indexOf(q.toLowerCase()) >= 0) {
            hits++;
            node.classList.remove('is-hidden');
            var re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
            node.querySelectorAll('p, .codex-art-title').forEach(function (el) {
              clearMarks(el);
              markIn(el, re);
            });
          } else node.classList.add('is-hidden');
        });
        if (findCnt) findCnt.textContent = q ? ('命中 ' + hits + ' 条') : '';
        bindCopy();
      };
    }

    function bindCopy() {
      container.querySelectorAll('[data-copy-art]').forEach(function (btn) {
        btn.onclick = function () {
          var bi = parseInt(btn.getAttribute('data-copy-art'), 10);
          var blk = law.blocks[bi];
          if (!blk) return;
          var cite = '《' + law.name + '》' + blk.n + (blk.k ? '（' + blk.k + '）' : '') + '：' + blk.p.join('');
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cite).catch(function () {});
          var old = btn.textContent;
          btn.textContent = '已复制';
          setTimeout(function () { btn.textContent = old; }, 1200);
        };
      });
    }
    bindCopy();
  }

  /* === 国家法典库工作台（#/database/codex） === */
  window.codexWorkbenchHtml = function () {
    var laws = window.PORTAL_LAWS || [];
    var totalArts = laws.reduce(function (a, x) { return a + (x.articles || 0); }, 0);

    var catHtml = CATS.map(function (c, i) {
      var cnt = c[0] === 'all' ? laws.length : laws.filter(function (x) { return x.cat === c[0]; }).length;
      return '<button type="button" class="wb-cat-btn' + (i === 0 ? ' is-active' : '') + '" data-wb-cat="' + c[0] + '"><span>' + c[1] + '</span><span class="wb-cat-cnt">' + cnt + '</span></button>';
    }).join('');

    var quickIds = [
      ['law-001', '宪法', '001', ''],
      ['party-001', '帝国党党章', 'PARTY', ' is-party'],
      ['law-029', '刑法典', '029', ''],
      ['law-030', '民法典', '030', '']
    ];
    var quickHtml = quickIds.map(function (q) {
      return '<button type="button" class="wb-quick-btn' + q[3] + '" data-wb-pick="' + q[0] + '"><span>《' + q[1] + '》</span><small>' + q[2] + '</small></button>';
    }).join('');

    return '<div class="db-codex-page" id="main">' +
      (window.PORTAL_DATABASE ? window.PORTAL_DATABASE.crumb([['国家数据库中转中心', '#/database'], ['国家法典库', '']]) : '') +
      '<div class="gov-wb-wrap">' +
        '<div class="gov-topbar">' +
          '<div class="gov-topbar-left">' +
            '<h1>国家法典库</h1>' +
            '<span class="gov-topbar-stat">' + laws.length + ' 部法典 · ' + totalArts + ' 条 · 双版对照</span>' +
          '</div>' +
          '<div class="gov-topbar-right">' +
            '<a class="gov-std-link" href="#/topics">专题公开 →</a>' +
            '<a class="gov-std-link" href="#/standards/codex">TH/LAW 000 法典格式 →</a>' +
          '</div>' +
        '</div>' +

        '<section class="gov-pane is-active">' +
          '<div class="gov-workbench">' +
            '<aside class="wb-col" aria-label="法典板块导航">' +
              '<div class="wb-nav-scroll">' +
                '<div class="wb-nav-group-title">基石大法直达</div>' +
                quickHtml +
                '<div class="wb-nav-sep"></div>' +
                '<div class="wb-nav-group-title">七大法治板块</div>' +
                catHtml +
              '</div>' +
            '</aside>' +

            '<section class="wb-col" aria-label="法典清单">' +
              '<div class="wb-list-head">' +
                '<input type="search" class="wb-search" id="wb-law-q" placeholder="检索法典名、编号、文号…">' +
                '<div class="wb-list-meta"><span id="wb-list-count">共 ' + laws.length + ' 部</span><span>点选右侧即时阅览</span></div>' +
              '</div>' +
              '<div class="wb-list-scroll" id="wb-law-list"></div>' +
            '</section>' +

            '<section class="wb-col" id="wb-reader-col" aria-label="法典实时阅览区">' +
              '<div class="wb-reader-bar">' +
                '<div class="wb-reader-left">' +
                  '<select class="wb-sec-select" id="wb-sec-select" aria-label="章节快速跳转"></select>' +
                  '<div class="codex-mode-group">' +
                    '<button type="button" class="codex-mode-btn is-on" data-mode="codex">国家法典版</button>' +
                    '<button type="button" class="codex-mode-btn" data-mode="official">红头公文版</button>' +
                  '</div>' +
                '</div>' +
                '<div class="wb-reader-right">' +
                  '<input type="search" class="codex-find-input" placeholder="本法内检索条文…">' +
                  '<span class="codex-find-count"></span>' +
                  '<button type="button" class="codex-font-btn" data-fsize="sm">小</button>' +
                  '<button type="button" class="codex-font-btn is-on" data-fsize="md">中</button>' +
                  '<button type="button" class="codex-font-btn" data-fsize="lg">大</button>' +
                  '<a class="codex-back-btn" id="wb-full-link" href="#/database/codex/law-001">全屏阅览 ↗</a>' +
                '</div>' +
              '</div>' +
              '<div class="wb-reader-scroll" id="wb-scroll"></div>' +
            '</section>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</div>';
  };

  window.codexWorkbenchMount = function () {
    var laws = window.PORTAL_LAWS || [];
    var listEl = document.getElementById('wb-law-list');
    var countEl = document.getElementById('wb-list-count');
    var readerCol = document.getElementById('wb-reader-col');
    var scrollEl = document.getElementById('wb-scroll');
    var secSel = document.getElementById('wb-sec-select');
    var fullLink = document.getElementById('wb-full-link');
    var qInp = document.getElementById('wb-law-q');

    var curCat = 'all';
    var curQ = '';
    var curLawId = (laws.find(function (x) { return x.id === 'law-001'; }) || laws[0] || {}).id || '';


    function selectLaw(id) {
      var law = laws.find(function (x) { return x.id === id; });
      if (!law || !scrollEl || !readerCol) return;
      curLawId = law.id;
      if (fullLink) fullLink.href = '#/database/codex/' + law.id;
      var built = buildPaperHtml(law, 'wb');
      scrollEl.innerHTML = built.paperHtml;
      scrollEl.scrollTop = 0;
      scrollEl.classList.remove('mode-official-bg');

      // Reset mode & font buttons visually
      readerCol.querySelectorAll('.codex-mode-btn').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-mode') === 'codex'); });
      readerCol.querySelectorAll('.codex-font-btn').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-fsize') === 'md'); });

      if (secSel) {
        secSel.innerHTML = '<option value="">快速跳转章节（' + built.tocOpts.length + '）</option>' +
          built.tocOpts.map(function (o) {
            var indent = o.lvl === 'h3' ? '　' : (o.lvl === 'h4' ? '　　' : '');
            return '<option value="' + esc(o.id) + '">' + indent + esc(o.text) + '</option>';
          }).join('');
      }
      bindPaperInteractions(readerCol, law, 'wb');

      // Highlight selected row in middle list
      if (listEl) {
        var selectedRow = null;
        listEl.querySelectorAll('.wb-law-row').forEach(function (r) {
          var on = r.getAttribute('data-law-id') === curLawId;
          r.classList.toggle('is-selected', on);
          if (on) selectedRow = r;
        });
        if (selectedRow) selectedRow.scrollIntoView({ block: 'nearest' });
      }
    }

    function renderList() {
      if (!listEl) return;
      var q = curQ.trim().toLowerCase();
      var filtered = laws.filter(function (x) {
        if (curCat !== 'all' && x.cat !== curCat) return false;
        if (!q) return true;
        return (x.name + ' ' + x.code + ' ' + x.docNo + ' ' + x.catLabel).toLowerCase().indexOf(q) >= 0;
      });
      if (countEl) countEl.textContent = '共 ' + filtered.length + ' 部';
      if (!filtered.length) {
        listEl.innerHTML = '<div class="wb-empty">无匹配法典</div>';
        return;
      }
      listEl.innerHTML = filtered.map(function (x) {
        var cls = 'wb-law-row' + (x.isParty ? ' is-party' : '') + (x.id === curLawId ? ' is-selected' : '');
        return '<button type="button" class="' + cls + '" data-law-id="' + esc(x.id) + '">' +
          '<div class="wb-row-top"><span class="wb-row-code">' + esc(x.code) + '</span><span class="wb-row-cnt">' + x.articles + ' 条</span></div>' +
          '<div class="wb-row-name">《' + esc(x.name) + '》</div>' +
          '<div class="wb-row-docno">' + esc(x.catLabel) + ' · ' + esc(x.docNo) + '</div>' +
        '</button>';
      }).join('');
      listEl.querySelectorAll('.wb-law-row').forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectLaw(btn.getAttribute('data-law-id'));
        });
      });
    }

    document.querySelectorAll('[data-wb-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        curCat = btn.getAttribute('data-wb-cat') || 'all';
        document.querySelectorAll('[data-wb-cat]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        renderList();
      });
    });

    document.querySelectorAll('[data-wb-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-wb-pick');
        curCat = 'all';
        curQ = '';
        if (qInp) qInp.value = '';
        document.querySelectorAll('[data-wb-cat]').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-wb-cat') === 'all'); });
        selectLaw(id);
        renderList();
      });
    });

    if (qInp) {
      qInp.addEventListener('input', function () {
        curQ = qInp.value || '';
        renderList();
      });
    }

    renderList();
    if (curLawId) selectLaw(curLawId);
  };

  /* === 独立全屏法典阅览界面 (#/database/codex/<id>) === */
  window.codexReaderHtml = function (lawId) {
    var laws = window.PORTAL_LAWS || [];
    var idx = laws.findIndex(function (x) { return x.id === lawId; });
    if (idx < 0) idx = 0;
    var law = laws[idx];
    if (!law) return '<div class="wrap" id="main"><p>未找到法典数据。</p></div>';

    var prevLaw = idx > 0 ? laws[idx - 1] : null;
    var nextLaw = idx < laws.length - 1 ? laws[idx + 1] : null;
    var options = laws.map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x.id === law.id ? ' selected' : '') + '>' + esc(x.code) + ' 《' + esc(x.name) + '》</option>';
    }).join('');

    var built = buildPaperHtml(law, 'full');
    var tocHtml = built.tocOpts.map(function (o) {
      return '<li><a class="lvl-' + o.lvl + '" href="#' + o.id + '" data-codex-jump="' + o.id + '">' + esc(o.text) + '</a></li>';
    }).join('');

    return '<div class="codex-reader-page" id="main">' +
      (window.PORTAL_DATABASE ? window.PORTAL_DATABASE.crumb([['国家数据库中转中心', '#/database'], ['国家法典库', '#/database/codex'], ['《' + law.name + '》', '']]) : '') +
      '<div class="codex-toolbar">' +
        '<div class="codex-toolbar-inner">' +
          '<div class="codex-toolbar-left">' +
            '<a class="codex-back-btn" href="#/database/codex">← 返回法典工作台</a>' +
            '<select class="codex-switcher" id="codex-switcher" aria-label="切换法典">' + options + '</select>' +
          '</div>' +
          '<div class="codex-toolbar-right">' +
            '<div class="codex-mode-group">' +
              '<button type="button" class="codex-mode-btn is-on" data-mode="codex">国家法典版</button>' +
              '<button type="button" class="codex-mode-btn" data-mode="official">红头公文版</button>' +
            '</div>' +
            '<input type="search" class="codex-find-input" placeholder="本法内检索条文…">' +
            '<span class="codex-find-count"></span>' +
            '<button type="button" class="codex-font-btn" data-fsize="sm">小</button>' +
            '<button type="button" class="codex-font-btn is-on" data-fsize="md">中</button>' +
            '<button type="button" class="codex-font-btn" data-fsize="lg">大</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="codex-shell">' +
        '<aside class="codex-toc-aside"><h2>法典目录（' + law.articles + ' 条）</h2><ul class="codex-toc-list">' + tocHtml + '</ul></aside>' +
        '<div>' +
          built.paperHtml +
          '<nav class="codex-pager">' +
            (prevLaw ? '<a href="#/database/codex/' + esc(prevLaw.id) + '">← 上一部：《' + esc(prevLaw.name) + '》</a>' : '<span></span>') +
            (nextLaw ? '<a href="#/database/codex/' + esc(nextLaw.id) + '">下一部：《' + esc(nextLaw.name) + '》 →</a>' : '<span></span>') +
          '</nav>' +
        '</div>' +
      '</div>' +
    '</div>';
  };

  window.codexReaderMount = function (lawId) {
    var laws = window.PORTAL_LAWS || [];
    var law = laws.find(function (x) { return x.id === lawId; }) || laws[0];
    var page = document.querySelector('.codex-reader-page');
    if (!law || !page) return;
    var sw = document.getElementById('codex-switcher');
    if (sw) sw.onchange = function () { if (window.__portalGo) window.__portalGo('#/database/codex/' + sw.value); else location.hash = '#/database/codex/' + sw.value; };
    page.querySelectorAll('[data-codex-jump]').forEach(function (a) {
      a.onclick = function (e) {
        e.preventDefault();
        var el = document.getElementById(a.getAttribute('data-codex-jump'));
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });
    bindPaperInteractions(page, law, 'full');
  };
})();
