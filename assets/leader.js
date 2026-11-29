/* 干部资料库页 · 数据与渲染
   职务名称与机构名取自 assets/directory.js（《天华帝国党政议机构职责名录》）；
   姓名、生年、略历、就任年月未定，一律留位，不作填充。 */
(function () {
  'use strict';

  var PORTRAIT = 'assets/portraits/';

  var HEAD = {
    kicker: '国 之 元 首',
    title: '最高领袖',
    name: '郑天茉',
    nameNote: '',
    photo: PORTRAIT + 'p-leader-cv.jpg',
    photoCard: PORTRAIT + 'p-leader-card.jpg',
    posts: [
      { no: '壹', text: '帝国党中央委员会主席', tag: '党' },
      { no: '贰', text: '天华帝国中央政府委员会委员长', tag: '政' },
      { no: '叁', text: '天华帝国最高人民议会副议长', tag: '议 · 副', deputy: true },
      { no: '肆', text: '帝国党中央军事委员会主席', tag: '党军' },
      { no: '伍', text: '天华帝国中央军事委员会主席', tag: '政军' }
    ],
    meta: [
      { k: '就任', v: '天元 ○○ 年' },
      { k: '任期', v: '○ 年' },
      { k: '推举', v: '天华帝国最高人民议会' }
    ]
  };

  var LEAD = '最高领袖一人兼党、政两处及两处军委，惟议会正席另属他人——议长由议会代表互选，不由领袖任免，亦不得由领袖兼任。以下按党、政、议、军四系分列在任领导成员；同一人兼数职者，于其主要任职处列名，余处以「兼」注明。';

  var GROUPS = [
    {
      key: 'party', name: '党中央', en: 'Party', org: '帝国党中央委员会',
      note: '党的最高机关。中央委员会主席即最高领袖。',
      people: [
        { post: '中央委员会主席', postFull: '帝国党中央委员会主席', also: '由最高领袖兼任', badge: '最高领袖', head: true,
          pid: 'sovereign',
          profile: {
            citizen: '天华帝国',
            born: '旧公元 3026 年 12 月 13 日',
            age: '21 岁',
            edu: ['帝国中央大学 软件工程 学士、法学 学士', '帝国中央大学 人工智能 硕士研究生、法学 硕士研究生', '帝国中央大学 人工智能 博士研究生、法学 博士研究生', '中央政法大学 理论经济 在职博士研究生']
          } },
        { post: '中央委员会副主席', postFull: '帝国党中央委员会副主席',
          also: '兼 中央常务委员会委员', alsoFull: ['帝国党中央常务委员会委员'],
          name: '聆绎',
          pid: 'vice', photo: PORTRAIT + 'p-vice-cv.jpg', photoCard: PORTRAIT + 'p-vice-card.jpg',
          profile: {
            citizen: '天华帝国',
            native: '天京市',
            born: '天元元年一月',
            age: '20 岁',
            edu: ['天京大学 计算机科学与技术 学士', '天京大学 计算机科学与技术 硕士研究生', '天京大学 人工智能 博士研究生', '中央政法大学 理论经济 在职博士研究生']
          } },
        { post: '中央委员会副主席', also: '兼 中央常务委员会委员' },
        { post: '中央常务委员会委员', also: '兼 中央政法委员会书记' },
        { post: '中央常务委员会委员', also: '兼 中央宣传部部长' },
        { post: '中央常务委员会委员', also: '兼 中央组织部部长' },
        { post: '中央常务委员会委员', also: '兼 中央纪律检查委员会书记' },
        { post: '中央常务委员会委员', also: '兼 中央办公厅主任' }
      ],
      organs: [{ id: 'party', name: '帝国党中央委员会' }]
    },
    {
      key: 'government', name: '中央政府', en: 'Government', org: '中央政府委员会',
      note: '最高行政机关。委员长即最高领袖，由最高人民议会任免。',
      people: [
        { post: '中央政府委员会委员长', postFull: '天华帝国中央政府委员会委员长', also: '由最高领袖兼任', badge: '兼', head: true, pid: 'sovereign' },
        { post: '国务院总理', postFull: '帝国国务院总理', also: '主持国务院常务会议', pid: 'vice', photo: PORTRAIT + 'p-vice-cv.jpg', photoCard: PORTRAIT + 'p-vice-card.jpg' },
        { post: '国务院副总理', also: '兼 国家计划委员会主任' },
        { post: '国务院副总理', also: '兼 财政部部长' },
        { post: '国务委员', also: '兼 外交部部长' },
        { post: '国务委员', also: '兼 公共安全部部长' },
        { post: '国务院秘书长', also: '掌国务院办公厅' },
        { post: '中央银行行长', also: '掌钱法、铸币与货币发行' }
      ],
      organs: [{ id: 'government', name: '天华帝国中央政府委员会' }]
    },
    {
      key: 'parliament', name: '最高人民议会', en: 'Parliament', org: '最高人民议会',
      note: '国家最高民意机关。代表由地方逐级推选，不世袭，不由上指派。',
      people: [
        { post: '议长', also: '由议会代表互选，不由领袖兼任', badge: '另任' },
        { post: '副议长', postFull: '天华帝国最高人民议会副议长', also: '由最高领袖兼任', badge: '兼', head: true, pid: 'sovereign' },
        { post: '副议长', postFull: '天华帝国最高人民议会副议长',
          also: '兼 预算委员会主任委员', alsoFull: ['天华帝国最高人民议会预算委员会主任委员'],
          pid: 'vice', photo: PORTRAIT + 'p-vice-cv.jpg', photoCard: PORTRAIT + 'p-vice-card.jpg' },
        { post: '副议长', also: '兼 法制委员会主任委员' },
        { post: '议会秘书长', also: '掌议会办公厅' },
        { post: '常务委员', also: '兼 外交委员会主任委员' },
        { post: '常务委员', also: '兼 军事事务参谋委员会主任委员' },
        { post: '常务委员', also: '兼 教育委员会主任委员' }
      ],
      organs: [{ id: 'parliament', name: '天华帝国最高人民议会' }]
    },
    {
      key: 'military', name: '军事机关', en: 'Military', org: '两处军委',
      note: '军权分作两处，各归其本：党的一处掌军，政府的一处掌军。',
      people: [
        { post: '党中央军事委员会主席', postFull: '帝国党中央军事委员会主席', also: '由最高领袖兼任', badge: '兼', head: true, pid: 'sovereign' },
        { post: '党中央军事委员会副主席', postFull: '帝国党中央军事委员会副主席',
          also: '兼 军委办公厅主任', alsoFull: ['帝国党中央军事委员会办公厅主任'],
          pid: 'vice', photo: PORTRAIT + 'p-vice-cv.jpg', photoCard: PORTRAIT + 'p-vice-card.jpg' },
        { post: '党中央军事委员会副主席', also: '兼 政治工作局局长' },
        { post: '党中央军事委员会委员', also: '兼 战略规划局局长' },
        { post: '中央军事委员会副主席', also: '兼 帝国军事参谋本部总参谋长', orgId: 'government-military' },
        { post: '中央军事委员会副主席', also: '兼 陆军总府总长', orgId: 'government-military' },
        { post: '中央军事委员会委员', also: '兼 海军总府总长', orgId: 'government-military' },
        { post: '中央军事委员会委员', also: '兼 空军总府总长', orgId: 'government-military' }
      ],
      organs: [
        { id: 'party-military', name: '帝国党中央军事委员会' },
        { id: 'government-military', name: '天华帝国中央军事委员会' }
      ]
    }
  ];

  var TAIL = '姓名、生年、略历与就任年月未定，留位待补。凡未能确证之处，不作填充。';

  var BRANCH = { party: '党', government: '政', parliament: '议', military: '军' };

  /* 人员地址：组键 + 序位。同名者以 pid 归并——一人兼数职时，各处坐席仍分列，
     但照片与简历页只有一份。首名即最高领袖本人，重职并列。 */
  var FACE = { sovereign: { name: HEAD.name, photo: HEAD.photo, photoCard: HEAD.photoCard } };
  GROUPS.forEach(function (g) {
    g.people.forEach(function (p, i) {
      p.id = g.key + '-' + (i + 1);
      p.gkey = g.key;
      if (!p.pid) p.pid = p.id;
      if (p.pid === 'sovereign') {
        if (!p.name) p.name = FACE.sovereign.name;
        if (!p.photo) p.photo = FACE.sovereign.photo;
        if (!p.photoCard) p.photoCard = FACE.sovereign.photoCard;
      }
    });
    if (g.key === 'party' && g.people[0]) g.people[0].sovereign = true;
  });

  function seatsOf(pid) {
    var out = [];
    GROUPS.forEach(function (g) {
      g.people.forEach(function (p) { if (p.pid === pid) out.push({ person: p, group: g }); });
    });
    return out;
  }

  /* 机构名索引，供简历页「所属机构」取用 */
  var ORGAN = {};
  GROUPS.forEach(function (g) { g.organs.forEach(function (o) { ORGAN[o.id] = o.name; }); });
  /* 最高领袖一人坐党、政、议、两处军委五席，所属机构不能只算其本组那一处 */
  var SOVEREIGN_ORGS = ['party', 'government', 'parliament', 'party-military', 'government-military'];

  function personOf(id) {
    for (var i = 0; i < GROUPS.length; i++) {
      var g = GROUPS[i];
      for (var j = 0; j < g.people.length; j++) {
        if (g.people[j].id === id || g.people[j].pid === id) {
          return { person: g.people[j], group: g, seats: seatsOf(g.people[j].pid) };
        }
      }
    }
    return null;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function orgHref(id) { return '#/institutions/' + encodeURIComponent(id); }

  var FIGURE = '<svg viewBox="0 0 100 130" aria-hidden="true"><circle cx="50" cy="42" r="24" fill="none" stroke="#A88A53" stroke-width="2"/><path d="M50 70 C 26 70 14 92 12 130 L 88 130 C 86 92 74 70 50 70 Z" fill="none" stroke="#A88A53" stroke-width="2"/></svg>';

  function headHtml() {
    var posts = HEAD.posts.map(function (p) {
      return '<div class="lp-post' + (p.deputy ? ' is-deputy' : '') + '">' +
        '<span class="no">' + esc(p.no) + '</span>' +
        '<span class="t">' + esc(p.text) + '</span>' +
        '<span class="lp-tag">' + esc(p.tag) + '</span></div>';
    }).join('');
    var meta = HEAD.meta.map(function (m) {
      return '<span>' + esc(m.k) + '　<b>' + esc(m.v) + '</b></span>';
    }).join('');
    return '<section class="lp-lead"><div class="wrap lp-lead-in">' +
      '<div><a class="lp-frame has-photo" href="#/database/leaders/' + esc(GROUPS[0].people[0].pid) + '" aria-label="最高领袖简历">' +
      '<img src="' + esc(HEAD.photo) + '" alt="">' +
      '<span class="lp-ph">标 准 像</span></a></div>' +
      '<div><div class="lp-kicker">' + esc(HEAD.kicker) + '</div>' +
      '<h1 class="lp-title">' + esc(HEAD.title) + '</h1>' +
      '<div class="lp-name"><span class="n is-set">' + esc(HEAD.name) + '</span>' +
      (HEAD.nameNote ? '<span class="h">' + esc(HEAD.nameNote) + '</span>' : '') + '</div>' +
      '<div class="lp-rule"></div>' +
      '<div class="lp-posts">' + posts + '</div>' +
      '<div class="lp-lead-foot">' + meta + '</div>' +
      '</div></div></section>';
  }

  function cardHtml(p) {
    var cardPhoto = p.photoCard || p.photo;
    var pic = cardPhoto
      ? '<img src="' + esc(cardPhoto) + '" alt="">'
      : FIGURE;
    var cardPost = p.postFull || p.post;
    var cardAlso = (p.also && /^兼\s/.test(p.also) && p.alsoFull && p.alsoFull.length)
      ? '兼 ' + p.alsoFull.join('、')
      : p.also;
    return '<a class="lp-card' + (p.head ? ' is-head' : '') + '" href="#/database/leaders/' + esc(p.pid) + '">' +
      '<div class="lp-pic' + (cardPhoto ? ' has-photo' : '') + '">' + (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') + pic + '</div>' +
      '<div class="lp-info"><div class="nm' + (p.name ? ' is-set' : '') + '">' + esc(p.name || '○ ○ ○') + '</div>' +
      '<div class="ps">' + esc(cardPost) + '</div>' +
      '<div class="sb">' + esc(cardAlso) + '</div></div>' +
      '</a>';
  }

  function moreHtml(g) {
    var links = g.organs.map(function (o) {
      return '<a class="nm" href="' + orgHref(o.id) + '">' + esc(o.name) + '</a>';
    }).join('');
    return '<div class="lp-card lp-more">' + links +
      '<span class="u">' + esc(g.note) + '</span>' +
      '<a class="go" href="' + orgHref(g.organs[0].id) + '">在机构名录中查阅职责与下属 →</a></div>';
  }

  function groupHtml(g) {
    return '<section class="lp-group">' +
      '<div class="lp-grp"><h2>' + esc(g.name) + '</h2><span class="en">' + esc(g.en) + '</span>' +
      '<span class="org">' + esc(g.org) + '</span></div>' +
      '<div class="lp-grid">' + g.people.map(cardHtml).join('') + moreHtml(g) + '</div>' +
      '</section>';
  }

  window.PORTAL_LEADER = { head: HEAD, groups: GROUPS };

  window.leaderHtml = function () {
    return '<div class="lp">' +
      '<div class="wrap"><div class="lp-crumb"><a href="#/">首页</a> / <a href="#/database">国家数据库</a> / <b>干部资料库</b></div></div>' +
      headHtml() +
      '<div class="wrap">' +
      '<p class="lp-note">' + esc(LEAD) + '</p>' +
      GROUPS.map(groupHtml).join('') +
      '<p class="lp-note">' + esc(TAIL) + '</p>' +
      '<div class="lp-end"></div>' +
      '</div></div>';
  };

  /* ---------- 单人简历页 ---------- */
  function postsOf(seats, p) {
    if (p.sovereign) {
      var head = [{ text: '天华帝国最高领袖', tag: '元首' }];
      HEAD.posts.forEach(function (x) { head.push({ text: x.text, tag: x.tag, deputy: x.deputy }); });
      return head;
    }
    var list = [];
    seats.forEach(function (s) {
      var q = s.person;
      list.push({ text: q.postFull || q.post, tag: BRANCH[s.group.key] });
      if (/^兼\s/.test(q.also || '')) {
        q.also.replace(/^兼\s*/, '').split('、').forEach(function (t, i) {
          if (!t) return;
          list.push({ text: (q.alsoFull && q.alsoFull[i]) || t, tag: '兼' });
        });
      }
    });
    return list;
  }

  function personHtml(id) {
    var hit = personOf(id);
    if (!hit) return '';
    var p = hit.person, seats = hit.seats && hit.seats.length ? hit.seats : [{ person: p, group: hit.group }];
    var posts = postsOf(seats, p);
    var postRows = posts.map(function (x, i) {
      return '<li class="lp-prow' + (x.deputy ? ' is-deputy' : '') + '">' +
        '<span class="ord">' + (i + 1) + '</span>' +
        '<span class="t">' + esc(x.text) + '</span>' +
        '<span class="tag">' + esc(x.tag) + '</span></li>';
    }).join('');
    var remarks = [];
    seats.forEach(function (s) {
      var a = s.person.also || '';
      if (a && !/^兼\s/.test(a)) remarks.push(a);
    });
    var remark = p.sovereign
      ? '一人兼党、政两处及两处军委；议会正席另属他人，不由领袖兼任。'
      : remarks.join('；');

    var seenTag = {};
    var tags = posts.map(function (x) {
      if (x.tag === '兼' || seenTag[x.tag]) return '';
      seenTag[x.tag] = 1;
      return '<span>' + esc(x.tag) + '</span>';
    }).join('');

    var seenOrg = {};
    var orgLinks = '';
    var addOrg = function (oid) {
      if (!oid || seenOrg[oid] || !ORGAN[oid]) return;
      seenOrg[oid] = 1;
      orgLinks += '<a href="' + orgHref(oid) + '">' + esc(ORGAN[oid]) + ' →</a>';
    };
    if (p.sovereign) {
      SOVEREIGN_ORGS.forEach(addOrg);
    } else {
      seats.forEach(function (s) { addOrg(s.person.orgId || (s.group.organs[0] && s.group.organs[0].id)); });
    }

    var photo = p.photo || (seats.map(function (s) { return s.person.photo; }).filter(Boolean)[0] || '');
    var portrait = photo
      ? '<img src="' + esc(photo) + '" alt="">'
      : '<svg viewBox="0 0 250 320" aria-hidden="true">' +
        '<circle cx="125" cy="86" r="52" fill="none" stroke="#A88A53" stroke-width="1.6"/>' +
        '<path d="M125 148 C 68 148 38 196 32 320 L 218 320 C 212 196 182 148 125 148 Z" fill="none" stroke="#A88A53" stroke-width="1.6"/>' +
        '</svg><span class="cap">标 准 像</span>';

    var prof = {};
    seats.forEach(function (s) { if (s.person.profile) Object.assign(prof, s.person.profile); });
    var personName = p.name || (seats.map(function (s) { return s.person.name; }).filter(Boolean)[0] || '');
    var eduList = (prof.edu || []).map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('');
    var profileRows =
      '<div><dt>国 籍</dt><dd>' + esc(prof.citizen || '天华帝国') + '</dd></div>' +
      '<div><dt>籍 贯</dt><dd>' + esc(prof.native || '——') + '</dd></div>' +
      '<div><dt>出 生</dt><dd>' + esc(prof.born || '——') + '</dd></div>' +
      '<div><dt>年 龄</dt><dd>' + esc(prof.age || '——') + '</dd></div>' +
      '<div><dt>学 历</dt><dd' + (eduList ? ' class="lp-edu"' : '') + '>' + (eduList || '——') + '</dd></div>' +
      '<div><dt>就 任</dt><dd>' + esc(prof.since || '天元 ○○ 年') + '</dd></div>' +
      '<div><dt>任 期</dt><dd>' + esc(prof.term || '○ 年') + '</dd></div>';

    var hint = personName ? '' : (prof.born || prof.native ? '姓名未定，留位待补' : '姓名、生年、籍贯未定，留位待补');

    var tailNote = personName
      ? '其余各项未列者，留位不补。'
      : ((prof.born || prof.native) ? '姓名未定；其余各项未列者，留位不补。' : TAIL);
    var titleText = p.sovereign ? '天华帝国最高领袖' : (p.postFull || p.post);

    return '<div class="lp">' +
      '<div class="wrap"><div class="lp-crumb"><a href="#/">首页</a> / <a href="#/database">国家数据库</a> / <a href="#/database/leaders">干部资料库</a> / <b>' + esc(personName || '简历') + '</b></div></div>' +

      '<section class="lp-person"><div class="wrap">' +
      '<div class="lp-portrait">' +
      '<div class="lp-portrait-frame' + (photo ? ' has-photo' : '') + '">' + portrait + '</div>' +
      '<h1 class="lp-pname' + (personName ? ' is-set' : '') + '">' + esc(personName || '○ ○ ○') + '</h1>' +
      '<div class="lp-ptitle">' + esc(titleText) + '</div>' +
      '<div class="lp-ptags">' + tags + '</div>' +
      (hint ? '<div class="lp-phint">' + esc(hint) + '</div>' : '') +
      '</div></div></section>' +

      '<div class="wrap lp-pbody">' +
      '<h2 class="lp-h2">任 职<i></i></h2>' +
      '<ol class="lp-postlist">' + postRows + '</ol>' +
      (remark ? '<p class="lp-remark">' + esc(remark) + '</p>' : '') +
      '<h2 class="lp-h2">略 历<i></i></h2>' +
      '<dl class="lp-dl">' + profileRows + '</dl>' +
      '<h2 class="lp-h2">所 属 机 构<i></i></h2>' +
      '<div class="lp-orglinks">' + orgLinks + '</div>' +
      '</div>' +

      '<div class="wrap lp-pfoot">' +
      '<p class="lp-note">' + esc(tailNote) + '</p>' +
      '<a class="lp-back" href="#/database/leaders">← 返回干部资料库</a>' +
      '</div></div>';
  }

  window.leaderPersonHtml = personHtml;
  window.leaderPersonTitle = function (id) {
    var hit = personOf(id);
    if (!hit) return '';
    return hit.person.name || hit.person.postFull || hit.person.post;
  };
})();
