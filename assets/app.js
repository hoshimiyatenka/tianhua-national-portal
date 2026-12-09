/* 天华帝国 · 国家综合门户 —— 全站路由、数据、主题与交互 */
(() => {
  'use strict';
  const D = window.PORTAL_DATA;
  const T = window.PORTAL_THEMES;
  const DOCS = window.PORTAL_DOCS;
  const PRESENTATION = window.PORTAL_PRESENTATION || { items:{} };
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const arrow = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-5-5 5 5-5 5"/></svg>';
  const searchIcon = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
  const arch = '<svg class="architecture" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path opacity=".4" d="m0 405 1100-156 340 123M0 370l1100-156 340 123M88 420l1012-156 340 123M180 0v420m120-420v420M420 0v420M540 0v420M660 0v420M780 0v420M900 0v420M1020 0v420M1140 0v420M1260 0v420"/><path class="solid" d="m613 164 367-58v219l-367 59Z"/><path class="side" d="m980 106 182 81v220l-182-82Z"/><path class="roof" d="m613 164 100 35 449-12-182-81Z"/><path class="solid" d="m613 181 367-58v202l-367 59Z"/><path class="windows" d="m640 182.0v122"/><path class="windows" d="m658 179.3v122"/><path class="windows" d="m676 176.6v122"/><path class="windows" d="m694 173.9v122"/><path class="windows" d="m712 171.2v122"/><path class="windows" d="m730 168.5v122"/><path class="windows" d="m748 165.8v122"/><path class="windows" d="m766 163.1v122"/><path class="windows" d="m784 160.4v122"/><path class="windows" d="m802 157.7v122"/><path class="windows" d="m820 155.0v122"/><path class="windows" d="m838 152.3v122"/><path class="windows" d="m856 149.6v122"/><path class="windows" d="m874 146.9v122"/><path class="windows" d="m892 144.2v122"/><path class="windows" d="m910 141.5v122"/><path class="windows" d="m928 138.8v122"/><path class="windows" d="m946 136.1v122"/><path d="m590 389 393-63 210 89M550 402l433-69 231 94M512 416l471-76 231 94m-601-253 367-58 182 81M613 195l367-58m-367 208 367-58"/></svg>';
  const BRANCH = { party:'党务体系', government:'政府体系', parliament:'议会体系' };
  const SECTORS = ['全部领域','中枢','对外','生产','民生','司法','国防'];
  const SUPREME = ['party','government','parliament'];
  const NAVY_COMMAND_ID = 'g-a84b3f44d0cd';
  const HOME_PICKS = [
    { id:'g-6e2947e483bf', name:'中央天礼委员会', kind:'政府 · 中央政府直辖', summary:'执行国家礼仪、历法颁行、祭祀大典、封册位阶、舆服仪卫与天文观测。' },
    { id:'g-dfd078ad49cd', name:'天华帝国中央银行', kind:'政府 · 中央政府直辖', summary:'负责货币发行、金融宏观调控、经理国库、黄金外汇储备与支付清算。' },
    { id:'g-adf7e62fde2e', name:'中央历史文化事务委员会', kind:'政府 · 中央政府直辖', summary:'负责国史编纂、国家档案管理、朝政记录、典籍整理与对外文书译传。' },
    { id:'g-8ec67b4a41e3', name:'帝国金融监管委员会', kind:'政府 · 国务院直属', summary:'依法对银行、证券、保险及其他金融机构与市场实施审慎监管。' },
    { id:'g-2023cd747eea', name:'帝国中央法院', kind:'政府 · 国务院司法序列 · 独立审判', summary:'国家最高审判机关，审理刑事、民事与行政案件，监督地方法院并管理司法行政。' },
    { id:'procuratorate', name:'帝国中央检察院', kind:'政府 · 国务院司法序列 · 独立检察', summary:'国家最高检察机关，独立行使公诉、侦查监督与公益诉讼职权，维护法律统一实施。' }
  ];
  // 层级名按目录深度给：中央机关整体高于地方，故一级即帝国级，往下依次为州、省、司局、处、科
  const LEVELS = ['帝国级','州级','省级','司局级','处级','科级'];
  const LEVEL_FILTERS = [['all','全部层级'],['top','帝国级'],['major','州级'],['bureau','省级'],['division','司局级及以下']];
  const PUBLIC_TOPICS = [
    { label:'教育与考试', sub:'教育部', org:'education', icon:'education' },
    { label:'卫生与医疗保障', sub:'帝国卫生总局 · 医保局', org:'health', icon:'health' },
    { label:'就业与社会保险', sub:'劳动部', org:'labor', icon:'labor' },
    { label:'住房与城乡建设', sub:'国家建设总局', org:'construction', icon:'construction' },
    { label:'交通与国家邮政', sub:'交通部', org:'transport', icon:'transport' },
    { label:'货币金融与商贸', sub:'央行 · 金监委 · 海关', topic:'finance-trade', icon:'bank' },
    { label:'天礼历法与天典', sub:'中央天礼委员会', topic:'rites', icon:'rites' },
    { label:'国家法典与公报', sub:'国家法典库（46 部）', href:'#/database/codex', icon:'law' }
  ];

  /* ---------------- 数据层 ---------------- */
  D.forEach((d, i) => { d._order = i; });
  const baseById = new Map(D.map(d => [d.id, d]));
  let DIR = null;
  let dirPromise = null;
  let dirError = '';
  let colorsPromise = null;
  let accountReactPromise = null;
  let accountReactStylePromise = null;
  // 法典与代号两份大表不进首屏：首屏只剩约 0.56 MB，进对应库时才按需拉取。
  // 版本号与 index.html 曾用的查询串保持一致，改数据时只改这里的常量。
  const LAWS_SRC = 'assets/laws-data.js?v=20261129a';
  const CODES_SRC = 'assets/standards-codes.js?v=20261129a';
  let lawsPromise = null;
  let lawsError = '';
  let codesPromise = null;
  let codesError = '';
  const dirById = new Map();
  const dirKids = new Map();
  const treeOpen = new Set(SUPREME);
  let nameCounts = new Map();
  let detailOpen = false;
  let scopeFocus = null;   // 撤销一个范围条件后，焦点要落到第几个条件上
  let filterPending = false;   // 恢复路径里清掉了无效条件，等位置落定再改地址
  const COMPARE_LIMIT = 3;

  function org(id){ return dirById.get(id) || baseById.get(id) || null; }
  function childrenOf(id){
    if (DIR) {
      const ids = dirKids.get(id);
      return ids ? ids.map(k => dirById.get(k)).filter(Boolean) : [];
    }
    return D.filter(d => d.parent === id);
  }
  const parentName = d => d.parent ? (org(d.parent)?.name || '') : '三者平级';
  const shortName = d => d.short || d.name;
  const levelLabel = d => LEVELS[d.depth] || '机构';
  const presentationOf = d => PRESENTATION.items[d.id] || null;
  const notesOf = d => presentationOf(d)?.notes || [];
  function excerptOf(duty){
    const text = String(duty || '').replace(/\s+/g, ' ').trim();
    if (text.length <= 90) return text;
    const head = text.slice(0, 90);
    for (const mark of ['。', '；', '，']) {
      const at = head.lastIndexOf(mark);
      if (at >= 40) return head.slice(0, at + 1);
    }
    return head.replace(/[，、；：]$/, '') + '…';
  }
  function briefOf(d){
    const item = presentationOf(d);
    return item && item.summary ? item.summary : excerptOf(d.duty);
  }
  const orgHref = id => id === NAVY_COMMAND_ID ? '#/navy-command' : '#/institutions/' + encodeURIComponent(id);
  const topicHref = slug => '#/topics/' + encodeURIComponent(slug);
  const dirHref = () => '#/institutions';
  const safeDecode = v => { try { return decodeURIComponent(v); } catch { return v; } };

  function ancestors(d){
    const chain = []; let cur = d; let guard = 0;
    while (cur && guard++ < 12) { chain.unshift(cur); cur = cur.parent ? org(cur.parent) : null; }
    return chain;
  }
  function pathOf(d){ return ancestors(d).map(x => x.name).join(' / '); }

  function inLevel(d, level){
    if (level === 'top') return d.depth === 0;
    if (level === 'major') return d.depth === 1;
    if (level === 'bureau') return d.depth === 2;
    if (level === 'division') return d.depth >= 3;
    return true;
  }

  /* ---------------- 筛选规则的唯一出处 ---------------- */
  // 领域按体系实际存在的条目给出，避免出现点了必然为空的组合
  const sectorMemo = new Map();
  function sectorsOf(branch){
    const rows = DIR || D;
    if (branch === 'all' || !rows) return SECTORS;
    if (!sectorMemo.has(branch)) {
      const present = new Set(rows.filter(d => d.branch === branch).map(d => d.sector));
      sectorMemo.set(branch, SECTORS.filter(s => s === '全部领域' || present.has(s)));
    }
    return sectorMemo.get(branch);
  }
  // 链接解析与点选共用这套规则：直属范围按 ID 认体系，领域按体系校验，层级通用
  function normalizeFilters(){
    if (!(DIR || D)) return false;
    let changed = false;
    if (state.parent) {
      const p = org(state.parent);
      if (!p) { state.parent = ''; changed = true; }
      else if (state.branch !== p.branch) { state.branch = p.branch; changed = true; }
    }
    if (state.sector !== '全部领域' && !sectorsOf(state.branch).includes(state.sector)) { state.sector = '全部领域'; changed = true; }
    return changed;
  }
  function dropCondition(kind){
    if (kind === 'q') { state.q = ''; $$('.query-input').forEach(i => i.value = ''); }
    else if (kind === 'branch') { state.branch = 'all'; state.parent = ''; }
    else if (kind === 'parent') state.parent = '';
    else if (kind === 'sector') state.sector = '全部领域';
    else if (kind === 'level') state.level = 'all';
    else if (kind === 'filters') { state.branch = 'all'; state.parent = ''; state.sector = '全部领域'; state.level = 'all'; }
    state.page = 1; state.badOrg = ''; state.missing = '';
  }

  function loadDirectory(){
    if (DIR) return Promise.resolve(DIR);
    if (dirPromise) return dirPromise;
    dirError = '';
    dirPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/directory.js';
      script.async = true;
      script.onload = () => {
        const data = window.PORTAL_DIRECTORY;
        if (!Array.isArray(data) || !data.length) { dirPromise = null; dirError = '目录数据为空'; reject(new Error(dirError)); return; }
        DIR = data;
        dirError = '';
        sectorMemo.clear();
        for (const d of data) dirById.set(d.id, d);
        for (const d of data) {
          if (!d.parent) continue;
          if (!dirKids.has(d.parent)) dirKids.set(d.parent, []);
          dirKids.get(d.parent).push(d.id);
        }
        nameCounts = new Map();
        for (const d of data) nameCounts.set(d.name, (nameCounts.get(d.name) || 0) + 1);
        for (const [order, d] of data.entries()) {
          d._order = order;
          d._path = pathOf(d);
          d._search = [
            d.name, d.short, d.abbr, d.alias, d.name_outer, d.name_inner,
            d.duty, d.type, d.sector, levelLabel(d), d._path, ...(d.tags || [])
          ].filter(Boolean).join(' ').toLowerCase();
        }
        resolve(data);
      };
      script.onerror = () => { dirPromise = null; dirError = '无法载入机构目录'; reject(new Error(dirError)); };
      document.head.appendChild(script);
    });
    return dirPromise;
  }

  /* ---------------- 按需加载：法典与代号 ---------------- */
  // 与 loadDirectory / loadLocalGovernment 同一套单例写法：成功后缓存 Promise，
  // 失败清空 Promise 以便重试，数据缺失时给出可读的失败原因。
  function loadScriptOnce(src, check, failMessage){
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => {
        const value = check();
        if (!value) { reject(new Error(failMessage)); return; }
        resolve(value);
      };
      script.onerror = () => reject(new Error(failMessage));
      document.head.appendChild(script);
    });
  }
  function ensureLawsData(){
    if (window.PORTAL_LAWS) return Promise.resolve(window.PORTAL_LAWS);
    if (lawsPromise) return lawsPromise;
    lawsError = '';
    lawsPromise = loadScriptOnce(LAWS_SRC, () => Array.isArray(window.PORTAL_LAWS) && window.PORTAL_LAWS.length ? window.PORTAL_LAWS : null, '法典数据载入失败')
      .catch(err => { lawsPromise = null; lawsError = err.message; throw err; });
    return lawsPromise;
  }
  function ensureCodesData(){
    const ready = () => {
      const d = window.PORTAL_CODE_DATA;
      return d && Array.isArray(d.regions) && Array.isArray(d.orgs) && Array.isArray(d.coreOrgs) ? d : null;
    };
    if (ready()) return Promise.resolve(window.PORTAL_CODE_DATA);
    if (codesPromise) return codesPromise;
    codesError = '';
    codesPromise = loadScriptOnce(CODES_SRC, ready, '代号数据载入失败')
      .catch(err => { codesPromise = null; codesError = err.message; throw err; });
    return codesPromise;
  }
  // 视图切换到别的路由后，迟到的回调不该再改当前页面
  const stillIn = views => views.includes(state.view);
  // 数据迟到后重渲染时不再走一次滚动复位，避免把读者甩回页首
  let pendingPosition = false;

  const state = {
    view:'home', doc:'', org:'', q:'', branch:'all', sector:'全部领域', level:'all',
    parent:'', page:1, size:25, theme:'', missing:'', accountTab:'overview', searchType:'all', badOrg:'', compare:[], compareNotice:'',
    localId:'', badLocal:'', localQ:'', unitBranch:'all', unitKind:'all',
    naval:{ q:'', unit:'all', type:'all', ship:'', sort:'official', page:1, size:25 }
  };
  const store = {
    get(k){ try { return localStorage.getItem(k); } catch { return null; } },
    set(k,v){ try { localStorage.setItem(k,v); } catch {} }
  };
  const LAST_DIR = 'tiangong.portal.lastDirectory';

  /* ---------------- 地方政府数据层 ---------------- */
  // 区划与机关分两层：区划名称取自源文件，机关全称按 data/local-government-organs.json
  // 的体例拼出，不逐条落盘，改体例只改那一份。
  let LOCAL = null;
  let localPromise = null;
  let localError = '';
  const localById = new Map();
  let localStates = [];
  let ORGANS = null;
  // 下设机构：名单在 data/local-government-units.json，全称同样按体例拼出，不逐条落盘
  let UNITS = null;
  // 机构短名索引：按档位存，搜「财政局」「支行」不必遍历一万多个区划
  let UNIT_INDEX = null;
  const BRANCH_NAMES = { party:'党务体系', government:'政府体系', parliament:'议会体系' };
  const UNIT_KINDS = ['常务机关', '工作部门', '单列'];
  const CITY_RANK = name => (String(name).endsWith('县') ? '县' : '市');

  function localChain(node){
    const chain = []; let cur = node; let guard = 0;
    while (cur && guard++ < 8) { chain.unshift(cur); cur = cur.parent ? localById.get(cur.parent) : null; }
    return chain;
  }
  function localPath(node){ return localChain(node).map(n => n.name).join(' / '); }
  function localHref(node){
    if (!node) return '#/local-government';
    return '#/local-government/' + localChain(node).map(n => encodeURIComponent(n.id)).join('/');
  }
  function localOf(id){ return localById.get(id) || null; }

  function indexLocalGovernment(data){
    localStates = Array.isArray(data.states) ? data.states : [];
    ORGANS = (data.source && data.source.organs) || null;
    UNITS = (data.source && data.source.units) || null;
    UNIT_INDEX = {};
    for (const group of UNITS ? UNITS.groups || [] : []) {
      for (const [tier, list] of Object.entries(group.organs || {})) {
        const bucket = UNIT_INDEX[tier] || (UNIT_INDEX[tier] = new Map());
        for (const unit of list) {
          const entry = {
            name: unit.name, duty: unit.duty || '', kind: unit.kind || '', parent: unit.parent || '',
            branch: group.branch, branchLabel: BRANCH_NAMES[group.branch] || group.branch,
            prefix: group.prefix, hitLabel: '下设机构',
          };
          if (!bucket.has(unit.name)) bucket.set(unit.name, []);
          bucket.get(unit.name).push(entry);
        }
      }
    }
    localById.clear();
    for (const raw of localStates) {
      const stateNode = {
        id: raw.id, name: raw.name, rank: raw.rank || '州', level: 'state',
        parent: '', note: raw.note || '', seatId: raw.seat ? raw.seat[0] : '', seatName: raw.seat ? raw.seat[1] : '',
        children: []
      };
      localById.set(stateNode.id, stateNode);
      if (raw.seat) {
        localById.set(raw.seat[0], {
          id: raw.seat[0], name: raw.seat[1], rank: '省级市', level: 'city',
          parent: stateNode.id, note: raw.seat[2] || '', children: [], isSeat: true
        });
        stateNode.children.push(raw.seat[0]);
      }
      for (const rawProvince of raw.provinces || []) {
        const province = {
          id: rawProvince.id, name: rawProvince.name, rank: '省', level: 'province',
          parent: stateNode.id, note: rawProvince.note || '',
          seatId: rawProvince.seat ? rawProvince.seat[0] : '', seatName: rawProvince.seat ? rawProvince.seat[1] : '',
          children: []
        };
        localById.set(province.id, province);
        stateNode.children.push(province.id);
        if (rawProvince.seat) {
          localById.set(rawProvince.seat[0], {
            id: rawProvince.seat[0], name: rawProvince.seat[1], rank: CITY_RANK(rawProvince.seat[1]), level: 'city',
            parent: province.id, note: '', children: [], isSeat: true
          });
          province.children.push(rawProvince.seat[0]);
        }
        for (const [id, name] of rawProvince.cities || []) {
          localById.set(id, { id, name, rank: CITY_RANK(name), level: 'city', parent: province.id, note: '', children: [] });
          province.children.push(id);
        }
      }
    }
    for (const node of localById.values()) {
      node.path = localPath(node);
      // 称名可被 entityNames 覆盖（如天京 → 天京市），全称检索用覆盖后的名字也要命中
      node._search = (node.name + ' ' + localEntityName(node) + ' ' + node.path).toLowerCase();
    }
  }

  function loadLocalGovernment(){
    if (LOCAL) return Promise.resolve(LOCAL);
    if (localPromise) return localPromise;
    localPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/local-government.js';
      script.async = true;
      script.onload = () => {
        const data = window.PORTAL_LOCAL;
        if (!data || !Array.isArray(data.states) || !data.states.length) { localPromise = null; localError = '地方名录为空'; reject(new Error(localError)); return; }
        LOCAL = data;
        localError = '';
        indexLocalGovernment(data);
        resolve(data);
      };
      script.onerror = () => { localPromise = null; localError = '无法载入地方名录'; reject(new Error(localError)); };
      document.head.appendChild(script);
    });
    return localPromise;
  }

  const localTierLabel = node => (node.level === 'state' ? (node.rank === '京' ? '京（州级）' : '州') : node.level === 'province' ? '省' : node.rank);
  function localParentLabel(node){
    if (!node.parent) return '直隶中央';
    const parent = localOf(node.parent);
    return parent ? parent.name : '';
  }

  /* ---------------- 地方机关：按体例拼全称 ---------------- */
  function localEntityName(node){
    const override = ORGANS && ORGANS.entityNames ? ORGANS.entityNames[node.id] : '';
    return override || node.name;
  }
  function localOrgansOf(node){
    if (!ORGANS) return [];
    return ORGANS.branches.map(spec => ({
      key: spec.key,
      branch: spec.branch,
      label: spec.label,
      name: spec.prefix + localEntityName(node) + spec.suffix,
      hitLabel: '地方机关',
    }));
  }
  // 下设机构按区划的实际等级取名单，不按所在容器：天京为州级，州治市为省级，
  // 市与县分开取——银行、法院在县里的叫法不同，见 data/local-government-units.json。
  function unitTier(node){
    if (node.level === 'state' || node.rank === '州级' || node.rank === '京') return 'state';
    if (node.level === 'province' || node.rank === '省级市') return 'province';
    if (node.rank === '县') return 'county';
    return 'city';
  }
  function localUnitsOf(node){
    if (!UNITS) return [];
    const rows = [];
    const tier = unitTier(node);
    for (const group of UNITS.groups || []) {
      const spec = (group.organs || {})[tier] || [];
      if (!spec.length) continue;
      const base = group.prefix + localEntityName(node);
      for (const unit of spec) {
        rows.push({
          name: unit.name, duty: unit.duty || '', kind: unit.kind || '', parent: unit.parent || '',
          branch: group.branch, branchLabel: BRANCH_NAMES[group.branch] || group.branch,
          base, full: base + unit.name, hitLabel: '下设机构',
        });
      }
    }
    return rows;
  }
  function localUnitHit(node, token){
    const lower = token.toLowerCase();
    const units = localUnitsOf(node);
    for (const unit of units) if (unit.full.toLowerCase() === lower) return unit;
    for (const unit of units) if (token.length >= 5 && unit.full.toLowerCase().includes(lower)) return unit;
    return null;
  }
  // 短名检索：「财政局」在任一档位名单里就算，命中后给该区划的完整机构名
  function localShortUnitOf(token, tier){
    const bucket = UNIT_INDEX && UNIT_INDEX[tier];
    const entries = bucket ? bucket.get(token) || [] : [];
    return entries.length ? entries[0] : null;
  }
  function localShortUnitHit(node, token){
    const entry = localShortUnitOf(token, unitTier(node));
    if (!entry) return null;
    const base = entry.prefix + localEntityName(node);
    return { ...entry, base, full: base + entry.name };
  }
  function localUnitNames(){
    if (!UNITS) return [];
    const values = new Set();
    for (const group of UNITS.groups || []) {
      for (const list of Object.values(group.organs || {})) {
        for (const unit of list) if (unit && unit.name) values.add(unit.name);
      }
    }
    return [...values];
  }
  // 检索用：把「天华帝国」「帝国党」「政府委员会」「人民议会」这类前后缀剥掉，剩下的才是区划名
  function organPrefixes(){
    if (!ORGANS) return [];
    const values = new Set(['帝国党']);
    for (const spec of ORGANS.branches) values.add(spec.prefix);
    if (ORGANS.prefix) values.add(ORGANS.prefix);
    return [...values].sort((a, b) => b.length - a.length);
  }
  function organSuffixes(){
    if (!ORGANS) return [];
    const values = new Set(['人民政府', '政府', '人民议会', '议会', '委员会']);
    for (const spec of ORGANS.branches) values.add(spec.suffix);
    // 下设机构名也当后缀剥：帝国党天州办公室 → 天州
    for (const name of localUnitNames()) values.add(name);
    return [...values].sort((a, b) => b.length - a.length);
  }
  function localCoreName(token){
    let text = token;
    for (const prefix of organPrefixes()) {
      if (text.startsWith(prefix)) { text = text.slice(prefix.length); break; }
    }
    for (const suffix of organSuffixes()) {
      if (text.endsWith(suffix)) { text = text.slice(0, -suffix.length); break; }
    }
    return text || token;
  }
  function localOrganHit(node, token){
    for (const organ of localOrgansOf(node)) {
      if (token === organ.name || token === organ.name.toLowerCase()) return organ;
    }
    for (const organ of localOrgansOf(node)) {
      const lower = organ.name.toLowerCase();
      if (lower.includes(token) && token.length >= 4) return organ;
    }
    return null;
  }

  /* ---------------- 收藏与最近浏览：只存本机 ---------------- */
  const FAV_KEY = 'tiangong.portal.favorites';
  const RECENT_KEY = 'tiangong.portal.recent';
  const RECENT_LIMIT = 12;
  const canStore = (() => {
    try { localStorage.setItem('tiangong.portal.probe', '1'); localStorage.removeItem('tiangong.portal.probe'); return true; }
    catch { return false; }
  })();
  const MEMO = new Map();
  function readStored(key){
    const raw = canStore ? store.get(key) : MEMO.get(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  function writeStored(key, value){
    const raw = JSON.stringify(value);
    if (canStore) store.set(key, raw); else MEMO.set(key, raw);
  }
  function removeStored(key){
    if (canStore) { try { localStorage.removeItem(key); } catch {} }
    MEMO.delete(key);
  }
  const idList = value => Array.isArray(value) ? [...new Set(value.filter(v => typeof v === 'string' && v.trim()))] : [];
  const visitList = value => Array.isArray(value)
    ? value.filter(v => v && typeof v.id === 'string' && v.id.trim()).slice(0, RECENT_LIMIT)
    : [];
  let favorites = idList(readStored(FAV_KEY));
  let recent = visitList(readStored(RECENT_KEY));
  let notedId = '';

  const isFavorite = id => favorites.includes(id);
  const starSvg = filled => `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 2.6 5.5 6 .7-4.4 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.4 9.8l6-.7Z"${filled ? ' fill="currentColor"' : ' fill="none" stroke="currentColor" stroke-width="1.6"'}/></svg>`;
  function paintFavoriteButtons(){
    $$('[data-fav]').forEach(btn => {
      const on = isFavorite(btn.dataset.fav);
      btn.setAttribute('aria-pressed', String(on));
      btn.innerHTML = starSvg(on) + (on ? '已收藏' : '收藏此机构');
    });
  }
  function toggleFavorite(id){
    if (!id) return;
    favorites = isFavorite(id) ? favorites.filter(x => x !== id) : [id, ...favorites];
    writeStored(FAV_KEY, favorites);
    paintFavoriteButtons();
    if (state.view === 'favorites') renderFavorites();
  }
  function noteVisit(id){
    if (!id || id === notedId) return;
    notedId = id;
    recent = [{ id, at: Date.now() }, ...recent.filter(v => v.id !== id)].slice(0, RECENT_LIMIT);
    writeStored(RECENT_KEY, recent);
  }
  function clearFavorites(){
    favorites = [];
    writeStored(FAV_KEY, favorites);
    if (state.view !== 'settings') renderFavorites();
  }
  function clearRecent(){
    recent = [];
    notedId = '';
    writeStored(RECENT_KEY, recent);
    if (state.view !== 'settings') renderFavorites();
  }
  const scrollMemo = new Map();   // 按历史条目标识存位置，同一地址访问两次各存各的
  let restoring = false;
  let entrySeq = 0;
  let listOrigin = null;          // 从列表进入详情时的来路：地址、机构、行偏移
  let pendingFocus = null;        // 路由恢复之后要落焦点的目标
  const newEntryKey = () => 'e' + (++entrySeq);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  let OV = null;
  let ovPromise = null;


  function positionOf(){
    const nodes = [...document.querySelectorAll('#org-list .org-row[data-org], .chapter-block[id]')];
    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom <= 72) continue;
      return {
        scroll: window.scrollY,
        anchor: el.dataset.org ? 'org:' + el.dataset.org : 'sec:' + el.id,
        offset: Math.round(rect.top),
      };
    }
    return { scroll: window.scrollY, anchor: '', offset: 0 };
  }
  function restorePosition(pos){
    if (!pos) return 0;
    const key = pos.anchor || '';
    const target = key.startsWith('org:')
      ? document.querySelector(`#org-list .org-row[data-org="${key.slice(4)}"]`)
      : key.startsWith('sec:') ? document.getElementById(key.slice(4)) : null;
    if (target) {
      const offset = pos.offset || 0;
      let y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);
      window.scrollTo({ top:y, behavior:'auto' });
      for (let pass = 0; pass < 3; pass++) {
        const delta = target.getBoundingClientRect().top - offset;
        if (Math.abs(delta) <= 1) break;
        y = Math.max(0, window.scrollY + delta);
        window.scrollTo({ top:y, behavior:'auto' });
      }
      return window.scrollY;
    }
    const y = typeof pos.scroll === 'number' ? pos.scroll : 0;
    window.scrollTo({ top:y, behavior:'auto' });
    return y;
  }

  function loadOverview(){
    if (OV) return Promise.resolve(OV);
    if (ovPromise) return ovPromise;
    ovPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/overview.js';
      script.async = true;
      script.onload = () => {
        const data = window.PORTAL_OVERVIEW;
        if (!data || !data.total) { reject(new Error('概览数据为空')); return; }
        OV = data;
        resolve(data);
      };
      script.onerror = () => reject(new Error('无法载入 assets/overview.js'));
      document.head.appendChild(script);
    });
    return ovPromise;
  }

  /* ---------------- 主题 ---------------- */
  function applyTheme(id, remember = true){
    const t = T.find(x => x.id === id) || T[0];
    state.theme = t.id;
    document.documentElement.dataset.theme = t.id;
    for (const [k,v] of Object.entries(t))
      if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))
        document.documentElement.style.setProperty('--' + k.replaceAll('_','-'), v);
    $$('[data-theme-button]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeButton === t.id)));
    const label = $('#settings-current-theme'); if (label) label.textContent = t.name;
    if (remember) store.set('tiangong.portal.theme', t.id);
    requestAnimationFrame(animateNavPill);
  }

  /* ---------------- URL 状态 ---------------- */
  function buildHash(){
    if (state.view === 'home') return '#/';
    if (state.view === 'settings') return '#/settings';
    if (state.view === 'login') return '#/login';
    if (state.view === 'register') return '#/register';
    if (state.view === 'account') return '#/account' + (state.accountTab && state.accountTab !== 'overview' ? '/' + state.accountTab : '');
    if (state.view === 'database') return '#/database';
    if (state.view === 'downloads') return '#/downloads';
    if (state.view === 'resources') return '#/resources';
    if (state.view === 'colors') return '#/resources/colors' + (state.colorId ? '/' + encodeURIComponent(state.colorId) : '');
    if (state.view === 'codes') return '#/database/codes' + (state.codeTab && state.codeTab !== 'regions' ? '/' + state.codeTab : '') + (state.codeId ? '/' + encodeURIComponent(state.codeId) : '');
    if (state.view === 'codex') return '#/database/codex' + (state.law ? '/' + encodeURIComponent(state.law) : '');
    if (state.view === 'leader') return '#/database/leaders' + (state.person ? '/' + encodeURIComponent(state.person) : '');
    if (state.view === 'standards') return '#/database/standards';
    if (state.view === 'overview') return '#/overview';
    if (state.view === 'favorites') return '#/favorites';
    if (state.view === 'topics') return '#/topics';
    if (state.view === 'navy-command') return window.PORTAL_NAVAL.buildHash(state.naval, '/navy-command');
    if (state.view === 'warships') return window.PORTAL_NAVAL.buildHash(state.naval);
    if (state.view === 'search') {
      const p = new URLSearchParams();
      if (state.q) p.set('q', state.q);
      if (state.searchType !== 'all') p.set('type', state.searchType);
      return '#/search' + (p.size ? '?' + p.toString() : '');
    }
    if (state.view === 'reading') return topicHref(state.doc);
    if (state.view === 'local') {
      const href = localHref(state.localId ? localOf(state.localId) : null);
      return state.localQ ? href + '?q=' + encodeURIComponent(state.localQ) : href;
    }
    let path = (state.org || state.badOrg) ? '/institutions/' + encodeURIComponent(state.org || state.badOrg) : '/institutions';
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.branch !== 'all') p.set('branch', state.branch);
    if (state.sector !== '全部领域') p.set('sector', state.sector);
    if (state.level !== 'all') p.set('level', state.level);
    if (state.parent) p.set('parent', state.parent);
    if (state.page > 1) p.set('page', String(state.page));
    if (state.size !== 25) p.set('size', String(state.size));
    if (state.compare.length) p.set('compare', state.compare.join(','));
    return '#' + path + (p.size ? '?' + p.toString() : '');
  }
  function syncUrl(push){
    if (restoring) return;
    const h = buildHash();
    const url = location.pathname + location.search + h;
    try {
      const here = positionOf();
      const current = history.state || {};
      const key = current.key || newEntryKey();
      scrollMemo.set(key, here);
      if (push) {
        history.replaceState({ ...current, scroll: here.scroll, anchor: here.anchor, offset: here.offset, key }, '', location.href);
        history.pushState({ scroll: 0, anchor: '', offset: 0, key: newEntryKey() }, '', url);
      } else {
        history.replaceState({ ...current, scroll: here.scroll, anchor: here.anchor, offset: here.offset, key }, '', url);
      }
    } catch { /* 本地 file:// 下部分浏览器禁止改写历史，页面功能不受影响 */ }
    if (state.view === 'directory') store.set(LAST_DIR, h);
  }
  function readRoute(){
    const raw = location.hash.slice(1) || '/';
    const [path, qs] = raw.split('?');
    const seg = path.split('/').filter(Boolean);
    const p = new URLSearchParams(qs || '');
    const next = { view:'home', doc:'', org:'', person:'', q:'', branch:'all', sector:'全部领域', level:'all', parent:'', page:1, size:25, missing:'', accountTab:'overview', searchType:'all', badOrg:'', compare:[], compareNotice:'', localId:'', badLocal:'', codeTab:'regions', codeId:'', colorId:'' };
    if (seg[0] === 'institutions') {
      if (seg[1] === NAVY_COMMAND_ID) {
        next.view = 'navy-command';
        next.naval = window.PORTAL_NAVAL.parseRoute(['navy-command', ...seg.slice(2)], p);
      } else {
        next.view = 'directory';
        next.org = seg[1] ? safeDecode(seg[1]) : '';
        next.q = p.get('q') || '';
        next.branch = ['all','party','government','parliament'].includes(p.get('branch')) ? p.get('branch') : 'all';
        next.sector = SECTORS.includes(p.get('sector')) ? p.get('sector') : '全部领域';
        next.level = LEVEL_FILTERS.some(([v]) => v === p.get('level')) ? p.get('level') : 'all';
        next.parent = p.get('parent') || '';
        next.page = Math.max(1, Number(p.get('page')) || 1);
        next.size = [25,50,100].includes(Number(p.get('size'))) ? Number(p.get('size')) : 25;
        next.compare = [...new Set((p.get('compare') || '').split(',').map(id => id.trim()).filter(Boolean))];
      }
    } else if (seg[0] === 'local-government') {
      next.view = 'local';
      // 地址里带全部上级段便于分享时看出归属，解析只认最后一段，前段不符时就地改正
      next.localId = seg.length > 1 ? safeDecode(seg[seg.length - 1]) : '';
      next.localQ = p.get('q') || '';
    } else if (seg[0] === 'overview') {
      next.view = 'overview';
    } else if (seg[0] === 'settings') {
      next.view = 'settings';
    } else if (seg[0] === 'login') {
      next.view = 'login';
    } else if (seg[0] === 'register') {
      next.view = 'register';
    } else if (seg[0] === 'account') {
      next.view = 'account';
      next.accountTab = ['overview','profile','security','permission','message','favorite'].includes(seg[1]) ? seg[1] : 'overview';
    } else if (seg[0] === 'navy-command') {
      next.view = 'navy-command';
      next.naval = window.PORTAL_NAVAL.parseRoute(seg, p);
    } else if (seg[0] === 'warships') {
      next.view = 'warships';
      next.naval = window.PORTAL_NAVAL.parseRoute(seg, p);
    } else if (seg[0] === 'favorites') {
      next.view = 'favorites';
    } else if (seg[0] === 'search') {
      next.view = 'search';
      next.q = p.get('q') || '';
      next.searchType = ['all','org','local','doc','standard','code','leader','ship'].includes(p.get('type')) ? p.get('type') : 'all';
    } else if (seg[0] === 'governance') {
      // 国家制度专题已删除，旧地址回到专题目录
      next.view = 'topics';
      try { history.replaceState(history.state, '', location.pathname + location.search + '#/topics'); } catch (e) {}
    } else if (seg[0] === 'downloads') {
      next.view = 'downloads';
    } else if (seg[0] === 'resources') {
      if (seg[1] === 'colors') {
        next.view = 'colors';
        next.colorId = seg[2] ? safeDecode(seg[2]) : '';
      } else {
        next.view = 'resources';
      }
    } else if (seg[0] === 'database') {
      if (seg[1] === 'codex') {
        next.view = 'codex';
        next.law = seg[2] ? safeDecode(seg[2]) : '';
      } else if (seg[1] === 'leaders') {
        next.view = 'leader';
        next.person = seg[2] ? safeDecode(seg[2]) : '';
        if (next.person && !(window.leaderPersonTitle && window.leaderPersonTitle(next.person))) next.person = '';
      } else if (seg[1] === 'standards') {
        next.view = 'standards';
      } else if (seg[1] === 'codes') {
        next.view = 'codes';
        next.codeTab = ['regions','orgs','core'].includes(seg[2]) ? seg[2] : 'regions';
        next.codeId = seg[3] ? safeDecode(seg[3]) : '';
      } else {
        next.view = 'database';
      }
    } else if (seg[0] === 'codex') {
      next.view = 'codex';
      next.law = seg[1] ? safeDecode(seg[1]) : '';
    } else if (seg[0] === 'leader') {
      next.view = 'leader';
      next.person = seg[1] ? safeDecode(seg[1]) : '';
      if (next.person && !(window.leaderPersonTitle && window.leaderPersonTitle(next.person))) next.person = '';
    } else if (seg[0] === 'standards') {
      // 国家标准已并入国家数据库，旧地址保留为别名并原地改写
      next.view = 'standards';
      const tail = seg.slice(1).map(safeDecode).filter(Boolean).join('/');
      try { history.replaceState(history.state, '', location.pathname + location.search + '#/database/standards' + (tail ? '/' + tail : '')); } catch (e) {}
    } else if (seg[0] === 'topics') {
      const slug = seg[1] ? safeDecode(seg[1]) : '';
      if (slug === 'governance') {
        // 国家制度专题已删除，旧专题地址回到目录
        next.view = 'topics';
        try { history.replaceState(history.state, '', location.pathname + location.search + '#/topics'); } catch (e) {}
      }
      else if (slug && DOCS.topics.some(t => t.slug === slug)) { next.view = 'reading'; next.doc = slug; }
      else { next.view = 'topics'; if (slug) next.missing = 'topic'; }
    }
    if (next.view === 'directory') {
      detailOpen = Boolean(next.org);
      // 回到列表本身即视为来路已消费，避免上一次查阅留下的起点跨页面生效
      if (!next.org) listOrigin = null;
    } else {
      listOrigin = null;
    }
    Object.assign(state, next);
  }

  /* ---------------- 全站检索 ---------------- */
  function tokensOf(q){ return String(q ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean); }
  function hitAll(hay, toks){ return toks.every(t => hay.includes(t)); }
  function escRe(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function mark(text, toks){
    if (!toks.length) return esc(text);
    const re = new RegExp('(' + toks.map(escRe).join('|') + ')', 'gi');
    return String(text ?? '').split(re).map((part, i) => i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)).join('');
  }
  function snippet(text, toks, size = 96){
    const raw = String(text || '');
    if (!toks.length || raw.length <= size) return raw;
    const at = Math.max(0, raw.toLowerCase().indexOf(toks[0]) - 18);
    return (at > 0 ? '…' : '') + raw.slice(at, at + size) + (at + size < raw.length ? '…' : '');
  }
  function docIndex(){
    const list = [];
    for (const t of DOCS.topics) list.push({ slug:t.slug, kind:'专题', title:t.title, subtitle:t.subtitle, lead:t.lead, chapters:t.chapters, href:topicHref(t.slug) });
    return list;
  }
  function chapterText(ch){
    const parts = [ch.title, ...(ch.paras || []), ...(ch.bullets || []), ...(ch.tail || [])];
    for (const g of ch.groups || []) for (const i of g.items) parts.push(i.name, i.duty);
    return parts.join(' ');
  }
  function searchDocs(toks){
    return docIndex().map(doc => {
      const body = doc.chapters.map(chapterText).join(' ').toLowerCase();
      const head = [doc.title, doc.subtitle, doc.lead].join(' ').toLowerCase();
      if (!hitAll(head + ' ' + body, toks)) return null;
      return { doc, where: hitAll(head, toks) ? '标题与导读' : '正文' };
    }).filter(Boolean);
  }
  let standardSearchIndex = null;
  const STANDARD_BOOKS = {
    doc: ['TH/GB 001—2026', '文书格式'],
    measure: ['TH/GB 002—2026', '计量标准'],
    calendar: ['TH/GB 003—2026', '历法标准']
  };
  function standardClauses(){
    if (standardSearchIndex) return standardSearchIndex;
    // standardsHtml() 是静态模板串，这里只做一次解析取索引，不涉及外来数据；
    // 关键是取出来的是纯文本（textContent），落到页面时仍要经过 mark()/esc()。
    const template = document.createElement('template');
    template.innerHTML = window.standardsHtml();
    standardSearchIndex = [...template.content.querySelectorAll('.std-clause')].map((section, index) => {
      const title = section.querySelector('h2')?.textContent.trim() || `第 ${index + 1} 条`;
      const body = section.textContent.replace(/\s+/g, ' ').trim();
      const host = section.closest('[data-book-shell]');
      const book = STANDARD_BOOKS[host?.dataset.bookShell] || STANDARD_BOOKS.doc;
      return { id:section.id, no:section.querySelector('.cn')?.textContent.trim() || String(index + 1), title, body, code:book[0], book:book[1] };
    });
    return standardSearchIndex;
  }
  function searchStandards(toks){
    return standardClauses().filter(clause => {
      const head = `${clause.no} ${clause.title} ${clause.code} ${clause.book} 国家文书及计量标准`.toLowerCase();
      return hitAll(head + ' ' + clause.body.toLowerCase(), toks);
    }).map(clause => ({ ...clause, where:hitAll(`${clause.no} ${clause.title} ${clause.code} ${clause.book} 国家文书及计量标准`.toLowerCase(), toks) ? '条款标题' : '条款正文' }));
  }
  function searchLeaders(toks){
    const source = window.PORTAL_LEADER;
    if (!source || !Array.isArray(source.groups)) return [];
    const people = new Map();
    for (const group of source.groups) {
      for (const seat of group.people || []) {
        const id = seat.pid || seat.id;
        if (!id) continue;
        if (!people.has(id)) people.set(id, { id, name:seat.name || '', posts:[], groups:[], profile:{} });
        const person = people.get(id);
        if (!person.name && seat.name) person.name = seat.name;
        const post = seat.postFull || seat.post || '';
        if (post && !person.posts.includes(post)) person.posts.push(post);
        if (!person.groups.includes(group.name)) person.groups.push(group.name);
        Object.assign(person.profile, seat.profile || {});
      }
    }
    return [...people.values()].filter(person => {
      const name = person.name.toLowerCase();
      const posts = person.posts.join(' ').toLowerCase();
      const profile = JSON.stringify(person.profile).toLowerCase();
      const hay = [name, posts, person.groups.join(' '), profile].join(' ').toLowerCase();
      return hitAll(hay, toks);
    }).map(person => {
      const scope = [];
      if (hitAll(person.name.toLowerCase(), toks)) scope.push('姓名');
      if (hitAll(person.posts.join(' ').toLowerCase(), toks)) scope.push('职务');
      if (hitAll(JSON.stringify(person.profile).toLowerCase(), toks)) scope.push('略历');
      if (!scope.length) scope.push('所属体系');
      return { ...person, scope };
    });
  }
  function shipSpec(ship, key){
    for (const group of ship.spec || []) {
      for (const [name, value] of group.rows || []) if (name === key) return value;
    }
    return '';
  }
  let warshipSearchIndex = null;
  function warshipRecords(){
    if (warshipSearchIndex) return warshipSearchIndex;
    const data = window.PORTAL_WARSHIPS;
    if (!data || !Array.isArray(data.ships)) return [];
    const units = new Map((data.units || []).map(unit => [unit.id, unit.name]));
    warshipSearchIndex = data.ships.map(ship => {
      const type = shipSpec(ship, '舰种') || '未分类';
      const shipClass = shipSpec(ship, '舰级');
      const hull = shipSpec(ship, '舷号');
      const unit = units.get(ship.parent) || '';
      return { ship, type, shipClass, hull, unit, search:JSON.stringify(ship).toLowerCase() };
    });
    return warshipSearchIndex;
  }
  function searchWarships(toks, limit = 40){
    const rows = [];
    for (const record of warshipRecords()) {
      const { ship, type, shipClass, hull, unit, search } = record;
      if (!hitAll(search, toks)) continue;
      const scope = [];
      if (hitAll(String(ship.name || '').toLowerCase(), toks)) scope.push('舰名');
      if (hitAll(`${type} ${shipClass} ${hull}`.toLowerCase(), toks)) scope.push('舰种与参数');
      if (hitAll(unit.toLowerCase(), toks)) scope.push('所属编制');
      if (!scope.length) scope.push('档案正文');
      rows.push({ ...record, scope });
    }
    rows.sort((a, b) => {
      const score = row => {
        const name = row.ship.name.toLowerCase();
        const q = state.q.toLowerCase();
        if (name === q) return 4;
        if (name.startsWith(q)) return 3;
        if (name.includes(q)) return 2;
        return 1;
      };
      return score(b) - score(a);
    });
    return { rows, total:rows.length, shown:rows.slice(0, limit) };
  }
  function searchOrgs(toks, limit){
    const src = DIR || D;
    const rows = [];
    for (const d of src) {
      const name = [d.name, d.short, d.abbr, d.alias, d.name_outer, d.name_inner].filter(Boolean).join(' ').toLowerCase();
      const duty = (d.duty || '').toLowerCase();
      const path = (d._path || pathOf(d)).toLowerCase();
      const hay = d._search || [name, duty, d.type, d.sector, path, ...(d.tags || [])].join(' ').toLowerCase();
      if (!hitAll(hay, toks)) continue;
      const scope = [];
      if (hitAll(name, toks)) scope.push('名称');
      if (hitAll(duty, toks)) scope.push('职责');
      if (hitAll(path, toks)) scope.push('所属路径');
      rows.push({ d, scope });
    }
    rows.sort((a, b) => (Number(b.scope.includes('名称')) - Number(a.scope.includes('名称'))) || a.d.depth - b.d.depth || (a.d._order || 0) - (b.d._order || 0));
    return { rows, total: rows.length, shown: rows.slice(0, limit) };
  }
  // 机关全称按体例拼出，检索时先剥掉前后缀回到区划名，再标出命中的是哪一套机关
  function searchLocal(toks, limit = 30){
    if (!LOCAL) return { rows: [], total: 0, shown: [], organ: false, shortUnit: false };
    // 三种词分开走：机构短名（财政局）、全称（天华帝国天州财政局）、普通地名
    const terms = toks.map(token => {
      const short = ['state', 'province', 'city', 'county'].some(tier => localShortUnitOf(token, tier));
      if (short) return { kind:'unit', token };
      const core = localCoreName(token);
      if (core && core !== token) return { kind:'organ', core, token };
      return { kind:'text', core: token, token };
    });
    const organ = terms.some(t => t.kind === 'organ');
    const shortUnit = terms.some(t => t.kind === 'unit');
    const rows = [];
    for (const node of localById.values()) {
      const scope = [];
      const cores = [];
      let hit = null;
      let ok = true;
      for (const term of terms) {
        if (term.kind === 'unit') {
          const u = localShortUnitHit(node, term.token);
          if (!u) { ok = false; break; }
          hit = u;
          scope.push('下设机构');
          continue;
        }
        if (!hitAll(node._search, [term.core])) { ok = false; break; }
        cores.push(term.core);
        if (term.kind === 'organ') {
          const h = localOrganHit(node, term.token) || localUnitHit(node, term.token);
          if (h) hit = h;
        }
      }
      if (!ok) continue;
      if (cores.length) {
        const named = hitAll(node.name.toLowerCase(), cores) || hitAll(localEntityName(node).toLowerCase(), cores);
        scope.unshift(named ? '名称' : '归属');
      }
      rows.push({ node, scope, organ: hit });
    }
    const score = node => {
      if (shortUnit) return { state:4, province:3, city:2, county:1 }[node.level] || 0;
      const name = node.name.toLowerCase();
      if (terms.length === 1 && terms[0].kind !== 'unit') {
        const core = terms[0].core.toLowerCase();
        if (name === core) return 5;
        if (name.startsWith(core)) return 4;
      }
      return 1;
    };
    rows.sort((a, b) => score(b.node) - score(a.node) || a.node.path.length - b.node.path.length);
    // 输入的是机关全称时，只保留名称命中：同省下辖的市都「在」这个省里，但用户要的是那一级机关
    const named = rows.filter(row => row.scope.includes('名称'));
    const rows2 = organ && named.length ? named : rows;
    return { rows: rows2, total: rows2.length, shown: rows2.slice(0, limit), organ, shortUnit };
  }

  /* ---------------- 查询 ---------------- */
  function matchScore(d, q){
    const name = d.name.toLowerCase();
    const short = (d.short || '').toLowerCase();
    const abbr = (d.abbr || '').toLowerCase();
    const alias = (d.alias || '').toLowerCase();
    if (name === q || short === q || abbr === q || alias === q) return 5;
    if (short.startsWith(q) || abbr.startsWith(q) || alias.startsWith(q)) return 4.5;
    if (name.startsWith(q)) return 4;
    if (name.includes(q)) return 1;
    return 0;
  }
  function matched(){
    const q = state.q.trim().toLowerCase();
    const src = DIR || D;
    const rows = src.filter(d =>
      (state.branch === 'all' || d.branch === state.branch) &&
      (state.sector === '全部领域' || d.sector === state.sector) &&
      inLevel(d, state.level) &&
      (!state.parent || d.parent === state.parent) &&
      (!q || (d._search || [d.name, d.short, d.alias, d.duty, d.type, ...(d.tags || [])].filter(Boolean).join(' ').toLowerCase()).includes(q))
    );
    rows.sort((a, b) =>
      (q ? matchScore(b, q) - matchScore(a, q) : 0) ||
      a.depth - b.depth ||
      (a._order || 0) - (b._order || 0)
    );
    return rows;
  }

  /* ---------------- 视图：A 首页 ---------------- */
  function homeHtml(){
    const supreme = SUPREME.map((id,i) => {
      const d = org(id);
      const hint = { party:'党务机构 · 组织与决策', government:'行政机构 · 治理与服务', parliament:'民意机关 · 议事与立法' }[id];
      return `<a class="branch-card" href="${orgHref(id)}"><span class="number">0${i+1}</span><div><h3>${esc(shortName(d))}</h3><p>${esc(hint)}</p><span class="full-name">正式名称：${esc(d.name)}</span></div>${arrow}</a>`;
    }).join('');
    // 第五主题用「墨黑结构条」代替上面三张卡；其余主题由公共层 display:none 关掉这一块
    const supremeInk = `<div class="branch-ink"><div class="ink-lead"><span class="ink-kicker">THREE CO-EQUAL BODIES</span><h2>三个平级最高机关</h2><p>党、政、议互不隶属，各司其职，共掌国政。</p><span class="ink-diagram" aria-hidden="true"><i></i><b></b><i></i><b></b><i></i><em>党 · 政 · 议 平级</em></span></div><div class="ink-rows">${SUPREME.map((id,i) => {
      const d = org(id);
      const hint = { party:'党务机构 · 组织与决策', government:'行政机构 · 治理与服务', parliament:'民意机关 · 议事与立法' }[id];
      return `<a class="ink-row" href="${orgHref(id)}"><span class="idx">0${i+1}</span><span class="ink-main"><h3>${esc(shortName(d))}</h3><p>${esc(hint)}</p></span><span class="ink-fn">${esc(d.name)}</span>${arrow}</a>`;
    }).join('')}</div></div>`;
    const tips = ['人生而平等'];
    const tipItems = tips.map(tip => `<span class="home-tip">${esc(tip)}</span>`).join('');
    const tipGroup = `<div class="home-tips-group">${tipItems}</div>`;
    const info = [
      ['三处平级分掌与权力制衡','党掌议政 · 议会立法 · 政府行政 · 议长分立',topicHref('three-bodies')],
      ['首都天京直辖与四级行政区划','中央—州—省—市；天州职权止于城门外','#/local-government'],
      ['TH/GB 国家文书及计量标准','文书、计量、历法现行 · 符号拟议','#/database/standards']
    ].map(([t,s,h]) => `<a class="info-row" href="${h}"><span class="info-copy"><h3>${esc(t)}</h3><p>${esc(s)}</p></span>${arrow}</a>`).join('');
    const services = PUBLIC_TOPICS.map(t => {
      const href = t.href || (t.topic ? topicHref(t.topic) : orgHref(t.org));
      return `<a class="topic-item" href="${href}"><span class="topic-icon">${iconFor(t.icon)}</span><span class="topic-copy"><strong>${esc(t.label)}</strong><small>${esc(t.sub)}</small></span><span class="topic-arrow" aria-hidden="true">↗</span></a>`;
    }).join('');
    const picked = HOME_PICKS.map(item => `<a class="picked-item" href="${orgHref(item.id)}" data-org-id="${esc(item.id)}"><span class="picked-top"><span class="picked-kind">${esc(item.kind)}</span><span class="picked-arrow" aria-hidden="true">↗</span></span><h3>${esc(item.name)}</h3><p>${esc(item.summary)}</p></a>`).join('');
    return `
<section class="a-hero">${arch}<div class="wrap hero-content">
  <div class="eyebrow">国家信息 / 公共服务 / 统一入口</div>
  <h1>国家信息与公共服务</h1>
  <p>查阅机关职责、组织关系和公共事务主管机关。</p>
  <form class="searchbox" data-search-form="home" role="search">${searchIcon}<input type="search" class="query-input" aria-label="全站搜索" placeholder="输入机构名称、职责或专题关键词"><button type="submit" class="primary">搜索</button></form>
  <p class="form-hint" data-form-hint role="alert" hidden>请输入关键词</p>
  <div class="quick-links"><span>快速访问</span><a href="${dirHref()}">机构名录</a><a href="#/local-government">地方政府</a><a href="#/overview">机构概览</a><a href="#/favorites">收藏与最近</a><a href="#/database">国家数据库</a><a href="#/topics">专题公开</a></div>
</div></section>
<section class="home-tips" data-tips aria-label="门户提示"><div class="wrap"><span class="home-tips-label">提示</span><div class="home-tips-viewport"><div class="home-tips-track">${tipGroup}<div class="home-tips-group" aria-hidden="true">${tipItems}</div></div></div><button class="home-tips-toggle" type="button" data-tip-toggle aria-pressed="false" aria-label="暂停提示滚动"><span aria-hidden="true">Ⅱ</span><span data-tip-toggle-label>暂停</span></button></div></section>
<section class="a-branches" aria-label="三个平级最高机关"><div class="wrap">${supreme}${supremeInk}</div></section>
<section class="a-primary" id="understand"><div class="wrap a-primary-grid">
  <div><div class="section-head home-section-head"><div><div class="eyebrow">STATE STRUCTURE</div><h2>制度概览</h2><p>三处最高机关、首都区划与文书计量标准</p></div></div>
    <div class="info-list">${info}</div>
    <a class="governance-library" href="#/database/codex"><span class="library-head"><strong>国家法典库</strong><span>46 部 · 1,215 条</span></span><span class="library-copy">宪法、帝国党章与七大法治板块法典全文入库，支持双版对照、章节跳转与条文检索。</span><span class="library-link">进入国家数据库 · 法典工作台 <span aria-hidden="true">↗</span></span></a>
  </div>
  <div id="services"><div class="section-head home-section-head"><div><div class="eyebrow">PUBLIC AFFAIRS</div><h2>公共事务</h2></div><span class="home-section-note">2 列平衡网格 · 消除单列冗长</span></div><div class="a-services">${services}</div></div>
</div></section>
<section class="a-directory" id="directory"><div class="wrap">
  <div class="section-head home-section-head"><div><div class="eyebrow">SELECTED INSTITUTIONS</div><h2>精选机构入口</h2><p>直达中央核心与特色直属机关详情</p></div><a class="text-link" href="${dirHref()}">查看全部 4,137 个机构 ${arrow}</a></div>
  <div class="picked-list">${picked}</div>
</div></section>
<section class="a-bottom"><div class="wrap"><div><div class="eyebrow">AN ORDERED PUBLIC REALM</div><h2>机构有序，信息可达。</h2><p>统一目录，让机关职责与组织层级清楚呈现。</p></div><div class="a-facts"><div><strong>·</strong><span>正式名称与职掌按设定稿展示</span></div><div><strong>·</strong><span>隶属、统协与任职分别表达</span></div><div><strong>·</strong><span>未收录的资料不设入口</span></div></div></div></section>`;
  }
  function iconFor(id){
    const paths = {
      education:'m2 8 10-5 10 5-10 5-10-5Zm4 3v6q6 5 12 0v-6m4-3v9',
      health:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
      labor:'M3 7h18v14H3zM8 7V3h8v4M3 12q9 5 18 0',
      transport:'M5 3h14v16H5zM5 11h14M9 15h.01M15 15h.01',
      construction:'m2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7',
      commerce:'M4 8h16l1 13H3L4 8Zm4 0V6a4 4 0 0 1 8 0v2',
      finance:'M12 3v18M8 7h8a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8',
      bank:'m3 9 9-5 9 5M4 10h16M6 10v8m4-8v8m4-8v8m4-8v8M3 21h18M4 18h16',
      rites:'m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm6 13 .8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8L18 16Z',
      law:'M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4V4Zm16 0h-4a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h3V4Z'
    };
    return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id] || paths.commerce}"/></svg>`;
  }

  /* ---------------- 视图：B 机构名录 ---------------- */
  function treeNodeHtml(d, depth){
    const kids = childrenOf(d.id);
    const open = treeOpen.has(d.id);
    const cls = depth === 0 ? 'tree-root' : 'tree-node';
    const caret = kids.length
      ? `<button type="button" class="tree-caret" data-tree-toggle="${d.id}" aria-expanded="${open}" aria-label="${open ? '收起' : '展开'}${esc(d.name)}的直属机构">${open ? '▾' : '▸'}</button>`
      : '<span class="tree-caret tree-caret-empty" aria-hidden="true">·</span>';
    const nameAttr = kids.length ? `data-tree-parent="${d.id}"` : `data-org="${d.id}"`;
    const name = `<button type="button" class="tree-name" ${nameAttr}>${esc(shortName(d))}${kids.length ? `<span class="tree-count">${kids.length}</span>` : ''}</button>`;
    const body = (kids.length && open) ? `<div class="tree-children">${kids.map(k => treeNodeHtml(k, depth + 1)).join('')}</div>` : '';
    return `<div class="${cls}${open ? ' is-open' : ''}"><div class="tree-head">${caret}${name}</div>${body}</div>`;
  }
  function treeRootsHtml(){ return SUPREME.map(id => { const d = org(id); return d ? treeNodeHtml(d, 0) : ''; }).join(''); }
  function updateTree(){
    const box = $('#tree-roots'); if (!box) return;
    box.innerHTML = treeRootsHtml();
    $$('#tree-roots [data-tree-parent]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.treeParent === state.parent)));
    $$('#tree-roots [data-org]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.org === state.org)));
    const total = $('#tree-count-label'); if (total) total.textContent = (DIR || D).length.toLocaleString('zh-CN');
  }
  // 展开祖先永远做；只有显式「定位当前机构」才滚动到节点并交出焦点
  function revealInTree(id, { locate = false } = {}){
    if (!org(id)) return;
    let cur = org(id);
    while (cur) {
      if (cur.parent) treeOpen.add(cur.parent);
      cur = cur.parent ? org(cur.parent) : null;
    }
    treeOpen.add(id);
    updateTree();
    if (!locate) return;
    const panel = $('#tree-panel');
    if (panel && !panel.open) panel.open = true;
    const node = $$('#tree-roots [data-org], #tree-roots [data-tree-parent]')
      .find(el => (el.dataset.org || el.dataset.treeParent) === id);
    if (!node) return;
    const html = document.documentElement;
    const behavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    node.scrollIntoView({ block: 'center' });
    html.style.scrollBehavior = behavior;
    node.focus({ preventScroll: true });
  }

  function normalizeCompare(){
    const requested = state.compare;
    const valid = requested.filter(id => org(id));
    const next = valid.slice(0, COMPARE_LIMIT);
    const dropped = requested.length - next.length;
    state.compare = next;
    state.compareNotice = dropped
      ? `地址中有 ${dropped} 个无效或超出的机构 ID，已忽略；最多对比 3 个机构。`
      : '';
    return dropped > 0;
  }
  function compareValue(d, field){
    if (field === 'branch') return BRANCH[d.branch] || '未标注';
    if (field === 'parent') return parentName(d);
    if (field === 'level') return levelLabel(d);
    if (field === 'type') return d.type || '未标注';
    if (field === 'children') return `${childrenOf(d.id).length} 个`;
    return d.duty || '名录未记录职责。';
  }
  function comparisonHtml(){
    const selected = state.compare.map(org).filter(Boolean);
    const chips = selected.map(d => `<button type="button" class="compare-chip" data-compare-remove="${esc(d.id)}" aria-label="从对比中移除${esc(d.name)}">${esc(d.name)}<i aria-hidden="true">×</i></button>`).join('');
    const notice = state.compareNotice ? `<p class="form-hint" role="status">${esc(state.compareNotice)}</p>` : '';
    if (selected.length < 2) {
      return `<div class="compare-picks">${chips || '<span class="compare-placeholder">尚未选择机构</span>'}</div>
<p class="compare-help">点击机构结果右侧的「对比」，选择 2–3 个机构后在这里逐项比较。选择会写入地址栏，可复制分享。</p>${notice}`;
    }
    const fields = [
      ['branch','所属体系'], ['parent','直接上级'], ['level','机构层级'],
      ['type','机构类型'], ['duty','职能（职责原文）'], ['children','直属机构数量'],
    ];
    const rows = fields.map(([key, label]) => `<tr data-compare-field="${key}"><th scope="row">${label}</th>${selected.map(d => `<td>${esc(compareValue(d, key))}</td>`).join('')}</tr>`).join('');
    return `<div class="compare-head"><span>逐项比较</span><div class="compare-head-actions"><span class="compare-count" role="status">已选 ${selected.length} / ${COMPARE_LIMIT}</span><button type="button" class="compare-clear" data-compare-clear>清空对比</button></div></div>
${notice}
<div class="compare-table-wrap" tabindex="0" role="region" aria-label="机构字段对比表，可横向滚动">
<table class="compare-table"><caption>仅展示机构名录中的真实字段；直属机构数量按当前全量目录统计。窄屏可左右滑动表格。</caption><thead><tr><th scope="col">对比字段</th>${selected.map(d => `<th scope="col"><button type="button" class="compare-org-link" data-org="${esc(d.id)}">${esc(d.name)}</button><button type="button" data-compare-remove="${esc(d.id)}" aria-label="从对比中移除${esc(d.name)}">移除 ×</button></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
</div>`;
  }
  function updateComparison(){
    const panel = $('#compare-panel');
    if (panel) {
      panel.hidden = state.compare.length === 0 && !state.compareNotice;
      panel.open = state.compare.length > 0 || Boolean(state.compareNotice);
      const content = $('#compare-content');
      if (content) content.innerHTML = comparisonHtml();
      const count = $('#compare-count');
      if (count) count.textContent = `已选 ${state.compare.length} / ${COMPARE_LIMIT}`;
    }
    $$('#org-list [data-compare]').forEach(btn => {
      const selected = state.compare.includes(btn.dataset.compare);
      btn.setAttribute('aria-pressed', String(selected));
      btn.setAttribute('aria-label', `${selected ? '从对比中移除' : '加入对比'}：${org(btn.dataset.compare)?.name || ''}`);
      btn.textContent = selected ? '已选' : '对比';
      btn.disabled = !selected && state.compare.length >= COMPARE_LIMIT;
      btn.title = btn.disabled ? '最多选择 3 个机构，请先移除一个' : '';
    });
  }
  function toggleCompare(id){
    if (!org(id)) return;
    state.compareNotice = '';
    if (state.compare.includes(id)) state.compare = state.compare.filter(item => item !== id);
    else if (state.compare.length < COMPARE_LIMIT) state.compare.push(id);
    updateComparison();
    syncUrl(true);
    document.querySelector(`#org-list [data-compare="${CSS.escape(id)}"]`)?.focus({ preventScroll:true });
  }
  function removeCompared(id){
    const at = state.compare.indexOf(id);
    if (at < 0) return;
    state.compare.splice(at, 1);
    state.compareNotice = '';
    updateComparison();
    syncUrl(true);
    const next = $('#compare-panel [data-compare-remove]') || $('#compare-panel [data-compare-clear]') || document.querySelector('#org-list [data-compare]');
    next?.focus({ preventScroll:true });
  }

  function directoryHtml(){
    const tabs = [['all','全部机构'],['party','党务体系'],['government','政府体系'],['parliament','议会体系']]
      .map(([v,t]) => `<button type="button" data-branch="${v}" aria-pressed="false">${t}</button>`).join('');
    const returnHref = store.get(LAST_DIR) || dirHref();
    return `<div class="b-workspace" id="main">
<aside class="b-tree" aria-label="组织层级"><details class="tree-panel" id="tree-panel" open>
  <summary>展开组织树</summary><div class="eyebrow">ORGANIZATION INDEX</div>
  <button class="tree-all" type="button" data-branch="all"><span>全部国家机构</span><span>按体系浏览</span></button>
  <button class="tree-locate" type="button" data-locate>定位当前机构</button>
  <div class="tree-roots" id="tree-roots">${treeRootsHtml()}</div>
  <p class="tree-note">点击名称查看机构与直属机构；点击箭头逐层展开。全目录共 <span id="tree-count-label">${(DIR || D).length.toLocaleString('zh-CN')}</span> 个机构。</p>
</details></aside>
<section class="b-main" id="directory">
  <nav class="b-breadcrumb" aria-label="面包屑"><a href="#/">国家综合门户</a>　/　机构名录</nav>
  <div class="b-title-row"><div><div class="eyebrow">NATIONAL INSTITUTIONS</div><h1>机构名录</h1><p>党政议三系全量收录；点击结果右侧「对比」，可比较 2–3 个机构的体系、上级、层级与职能。</p></div><div class="b-title-actions">${modeSwitch('institutions')}<a class="text-link" href="#/overview">机构概览 →</a></div></div>
  <div class="b-inline-detail" id="inline-detail" hidden></div>
  <div class="b-search"><form class="searchbox" data-search-form="directory" role="search">${searchIcon}<input class="query-input" type="search" aria-label="搜索机构名录" placeholder="搜索机构名称、简称、职责或所属路径"><button type="submit" class="primary">搜索</button></form>
    <div class="b-active-scope" id="active-scope" aria-live="polite"></div></div>
  <details class="compare-panel" id="compare-panel"><summary id="compare-title"><span>机构对比</span><span id="compare-count" role="status">已选 0 / 3</span></summary><div id="compare-content"></div></details>
  <details class="filter-panel" id="filter-panel" open><summary>展开筛选条件</summary>
    <div class="filterbar"><div class="tabs" role="group" aria-label="所属体系">${tabs}</div></div>
    <div class="sector-chips" role="group" aria-label="职能领域"></div>
    <div class="sector-chips level-chips" role="group" aria-label="机构层级"></div>
  </details>
  <div class="result-line"><span><span id="scope-title"></span>　/　<span id="result-count" role="status" aria-live="polite"></span></span><label>显示 <select id="page-size" aria-label="每页机构数"><option value="25">25 条 / 页</option><option value="50">50 条 / 页</option><option value="100">100 条 / 页</option></select></label></div>
  <div class="org-list" id="org-list"></div>
  <div class="pagination"><span id="page-summary"></span><div class="page-buttons" id="page-buttons" aria-label="机构分页"></div></div>
  <p class="intro-note" style="margin-top:22px">公共事务可按职能标签检索主管机关。未收录的地区、领导与联系资料不设栏目。</p>
</section>
<aside class="b-inspector" id="inspector" aria-label="机构详情"><div class="inspector-sticky">
  <div class="inspector-kicker"><span>机构信息 / DETAIL</span>${arrow}</div>
  <div class="detail-body" id="detail-content" aria-live="polite"></div>
  <a class="reading-back" href="${esc(returnHref)}">返回机构名录 ${arrow}</a>
</div></aside></div>`;
  }
  /* ---------------- 视图：B′ 地方政府 ---------------- */
  // 中央机构与地方政府共用名录入口，页首切换；中央机构地址不变，旧链接继续可用
  function modeSwitch(active){
    const items = [['institutions', '中央机构', dirHref()], ['local', '地方政府', '#/local-government']];
    return `<nav class="mode-switch" aria-label="名录范围">${items
      .map(([key, label, href]) => `<a href="${href}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`)
      .join('')}</nav>`;
  }
  function localText(text){
    // 页面统一称「州行政中心」；源文档叙述中的旧称只在展示层归一，不改史料原文
    return String(text || '').replace(/州州治/g, '州行政中心').replace(/州治/g, '州行政中心');
  }
  function localExcerpt(text, size = 84){
    const raw = localText(text).replace(/\s+/g, ' ').trim();
    if (raw.length <= size) return raw;
    const head = raw.slice(0, size);
    const at = Math.max(head.lastIndexOf('。'), head.lastIndexOf('；'), head.lastIndexOf('，'));
    return (at > 40 ? head.slice(0, at + 1) : head + '…');
  }
  function localRowHtml(node, compact){
    const kids = node.children.length;
    const tags = [`<span class="tag tag-quiet">${esc(localTierLabel(node))}</span>`];
    if (node.isSeat) tags.push('<span class="tag">行政中心</span>');
    if (node.level === 'state' && node.seatName) tags.push(`<span class="tag tag-quiet">州行政中心 ${esc(node.seatName)}</span>`);
    if (node.level === 'province' && node.seatName) tags.push(`<span class="tag tag-quiet">行政中心 ${esc(node.seatName)}</span>`);
    // 单条引用（州治、行政中心、上级区划）不显示下辖数，避免与当前页面的下辖混淆
    const side = compact ? arrow : `${kids ? `${kids} 个下辖` : '无下辖'} ${arrow}`;
    return `<a class="local-row" href="${localHref(node)}" data-name="${esc(node.name.toLowerCase())}">
  <span class="local-row-main"><strong>${esc(node.name)}</strong>${tags.join('')}</span>
  <small>${esc(localExcerpt(node.note))}</small>
  <span class="local-row-side">${side}</span>
</a>`;
  }
  function localFactsHtml(node){
    // 州的州治本身也是下辖的一个省级市，省下辖数含行政中心，二者口径要分开写清
    const under = node.level === 'province' && node.seatId
      ? node.children.filter(item => item !== node.seatId)
      : node.children;
    const underLabel = node.level === 'state' ? '下辖区划' : node.level === 'province' ? '所属市' : '下辖';
    const rows = [
      ['正式名称', node.name],
      ['行政层级', localTierLabel(node)],
      ['上级区划', localParentLabel(node)],
      [underLabel, under.length ? `${under.length} 个` : '名录未列'],
    ];
    // 州治与省行政中心是源文件单独写明的事实，不与「下辖」混为一谈
    if (node.level === 'state' && node.seatName) rows.splice(2, 0, ['州行政中心', node.seatName]);
    if (node.level === 'province' && node.seatName) rows.splice(2, 0, ['行政中心', node.seatName]);
    return `<dl class="local-facts">${rows
      .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
      .join('')}</dl>`;
  }
  function localOrgansHtml(node){
    const organs = localOrgansOf(node);
    if (!organs.length) return '';
    const note = localUnitsOf(node).length
      ? '机关全称依国家构词体例写成；下设机构见下节，编制、职数与联系方式未录入。'
      : '机关全称依国家构词体例写成；内设机构、编制、职责与联系方式未录入。';
    return `<h3 class="local-subhead">机关</h3>
<div class="local-organs">${organs
      .map(organ => `<article class="local-organ">
  <span class="tag tag-quiet">${esc(organ.label)}</span>
  <strong>${esc(organ.name)}</strong>
</article>`)
      .join('')}</div>
<p class="local-organ-note">${esc(note)}</p>`;
  }
  function orderUnits(list){
    // 上级排在下级之前；上级不在本组时下级仍按原顺序出现
    const out = [];
    const done = new Set();
    const walk = unit => {
      if (done.has(unit)) return;
      const parent = unit.parent ? list.find(item => item.name === unit.parent) : null;
      if (parent) walk(parent);
      done.add(unit);
      out.push(unit);
    };
    for (const unit of list) walk(unit);
    return out;
  }
  function localUnitsHtml(node){
    const units = localUnitsOf(node);
    if (!units.length) return '';
    const branches = [...new Set(units.map(unit => unit.branch))];
    const blocks = branches.map(branch => {
      const mine = units.filter(unit => unit.branch === branch);
      const body = UNIT_KINDS
        .map(kind => {
          const list = mine.filter(unit => unit.kind === kind);
          if (!list.length) return '';
          const rows = orderUnits(list).map(unit => {
            const nested = unit.parent && list.some(item => item.name === unit.parent);
            const lead = unit.parent ? `${unit.parent}下设　` : '';
            return `<div class="local-unit${nested ? ' local-unit-nested' : ''}" data-branch="${esc(unit.branch)}" data-kind="${esc(unit.kind)}">
  <strong><span class="local-unit-prefix">${esc(unit.base)}</span>${esc(unit.name)}</strong>
  <small>${esc(lead)}${esc(unit.duty)}</small>
</div>`;
          }).join('');
          return `<h4 class="local-units-kind">${esc(kind)}</h4>
<div class="local-units">${rows}</div>`;
        })
        .join('');
      return `<div class="local-units-branch"><span class="tag tag-quiet">${esc(mine[0].branchLabel)}</span><span class="local-units-base">${esc(mine[0].base)}</span></div>
${body}`;
    }).join('');
    // 哪些体系还只有机关、没有下设机构名单，按数据算，不写死
    const listed = new Set(units.map(unit => unit.branch));
    const missing = (ORGANS ? ORGANS.branches : [])
      .map(spec => spec.branch)
      .filter(branch => !listed.has(branch))
      .map(branch => BRANCH_NAMES[branch] || branch);
    const gap = missing.length ? `${missing.join('、')}的下设机构名录未列，` : '';
    const filterButton = (key, value, text) =>
      `<button type="button" data-unit-filter="${esc(key)}:${esc(value)}" aria-pressed="false">${esc(text)}</button>`;
    const branchChoices = [
      ['all', '全部'], ...branches.map(branch => [branch, BRANCH_NAMES[branch] || branch]),
    ];
    const kindChoices = ['all', ...UNIT_KINDS.filter(kind => units.some(unit => unit.kind === kind))]
      .map(kind => [kind, kind === 'all' ? '全部' : kind]);
    const filter = `<div class="local-unit-filter" role="group" aria-label="筛选下设机构">
  <span>体系</span>${branchChoices.map(item => filterButton('branch', item[0], item[1])).join('')}
  <span>类别</span>${kindChoices.map(item => filterButton('kind', item[0], item[1])).join('')}
  <span id="unit-filter-note" role="status" aria-live="polite"></span>
</div>`;
    return `<h3 class="local-subhead" data-unit-tier="${esc(unitTier(node))}">下设机构</h3>
${filter}
${blocks}
<p class="local-unit-note">机构名称由体系前缀、区划称名与机构名拼成；${esc(gap)}编制、职数、任免与联系方式亦未录入。</p>`;
  }
  function localCityGrid(nodes){
    if (!nodes.length) return '<p class="detail-empty">名录未列下辖单位。</p>';
    return `<div class="local-city-grid">${nodes
      .map(node => `<a href="${localHref(node)}" data-name="${esc(node.name.toLowerCase())}">${esc(node.name)}<small>${esc(localTierLabel(node))}</small></a>`)
      .join('')}</div>`;
  }
  function localBodyHtml(node){
    if (!node) {
      const states = localStates.map(raw => localOf(raw.id)).filter(Boolean);
      return `<div class="local-filter">
  <label for="local-filter-input">按州名筛选</label>
  <input id="local-filter-input" type="search" data-local-filter value="${esc(state.localQ)}" placeholder="输入州名中的字" autocomplete="off">
  <span id="local-filter-note" role="status" aria-live="polite"></span>
</div>
<div class="local-list" id="local-rows">${states.map(localRowHtml).join('')}</div>`;
    }
    if (node.level === 'state') {
      const seat = node.seatId ? localOf(node.seatId) : null;
      const provinces = node.children.map(localOf).filter(Boolean);
      return `${localFactsHtml(node)}
${node.note ? `<p class="local-note">${esc(localText(node.note))}</p>` : ''}
${localOrgansHtml(node)}
${localUnitsHtml(node)}
<h3 class="local-subhead">州行政中心</h3>
${seat ? `<div class="local-list">${localRowHtml(seat, true)}</div>` : '<p class="detail-empty">名录未记州行政中心。</p>'}
<h3 class="local-subhead">下辖区划</h3>
<div class="local-list">${provinces.map(item => localRowHtml(item)).join('') || '<p class="detail-empty">名录未列下辖区划。</p>'}</div>`;
    }
    if (node.level === 'province') {
      const seat = node.seatId ? localOf(node.seatId) : null;
      const cities = node.children.map(localOf).filter(Boolean).filter(item => item.id !== node.seatId);
      return `${localFactsHtml(node)}
${node.note ? `<p class="local-note">${esc(localText(node.note))}</p>` : ''}
${localOrgansHtml(node)}
${localUnitsHtml(node)}
<h3 class="local-subhead">行政中心</h3>
${seat ? `<div class="local-list">${localRowHtml(seat, true)}</div>` : '<p class="detail-empty">名录未记行政中心。</p>'}
<h3 class="local-subhead">所属市</h3>
${localCityGrid(cities)}`;
    }
    const parent = node.parent ? localOf(node.parent) : null;
    return `${localFactsHtml(node)}
${node.note ? `<p class="local-note">${esc(localText(node.note))}</p>` : ''}
${localOrgansHtml(node)}
${localUnitsHtml(node)}
<h3 class="local-subhead">上级区划</h3>
${parent ? `<div class="local-list">${localRowHtml(parent, true)}</div>` : '<p class="detail-empty">直隶中央。</p>'}
<h3 class="local-subhead">下辖单位</h3>
<p class="detail-empty">名录未列该级下辖单位。</p>`;
  }
  function localHtml(){
    const node = state.localId ? localOf(state.localId) : null;
    const chain = node ? localChain(node) : [];
    const crumb = [
      '<a href="#/">国家综合门户</a>',
      chain.length ? `<a href="#/local-government">地方政府</a>` : '<span aria-current="page">地方政府</span>',
      ...chain.map((item, index) => (index === chain.length - 1
        ? `<span aria-current="page">${esc(item.name)}</span>`
        : `<a href="${localHref(item)}">${esc(item.name)}</a>`)),
    ].join('<i>/</i>');
    const missing = state.badLocal
      ? `<div class="notice" role="status">地址中的区划 ID「${esc(state.badLocal)}」不在当前名录里，可能已改名或合并。<a href="#/local-government">返回各州目录</a></div>`
      : '';
    const head = node
      ? `<div class="local-head"><div class="eyebrow">LOCAL GOVERNMENT</div><h1>${esc(node.name)}</h1><p class="local-category">${esc(localTierLabel(node))}　·　${esc(localPath(node))}</p></div>`
      : `<div class="local-head"><div class="eyebrow">LOCAL GOVERNMENT</div><h1>地方政府</h1><p class="local-category">按州、省、市逐级查看行政区划与归属。名录只收录源文件写明的名称与上下级。</p></div>`;
    const parent = chain.length > 1 ? localOf(node.parent) : null;
    return `<div class="wrap local-page" id="main">
  <div class="local-topline"><nav class="local-crumb" aria-label="面包屑">${crumb}</nav><div class="local-top-actions">${modeSwitch('local')}${parent ? `<a class="local-parent-back" href="${localHref(parent)}">← 返回${esc(parent.name)}</a>` : ''}</div></div>
  ${missing}
  ${head}
  ${localBodyHtml(node)}
  <p class="local-source">区划名称、层级与上下级依据《天华帝国行政区划名录（含辖市）》；机关与下设机构的全称按国家构词体例写成，编制、任免、驻地与地图未录入。</p>
</div>`;
  }
  function applyLocalFilter(){
    const box = $('#local-rows');
    if (box) {
      const query = state.localQ.trim().toLowerCase();
      let shown = 0;
      for (const row of box.querySelectorAll('.local-row')) {
        const hit = !query || (row.dataset.name || '').includes(query);
        row.hidden = !hit;
        if (hit) shown += 1;
      }
      const note = $('#local-filter-note');
      if (note) note.textContent = query ? `命中 ${shown} 条` : '';
    }
    // 下设机构按体系与类别筛，不发请求、不改地址；切换区划后仍沿用当前选择
    const units = $$('.local-unit');
    if (!units.length) return;
    if (state.unitKind !== 'all' && !units.some(row => row.dataset.kind === state.unitKind)) state.unitKind = 'all';
    let visible = 0;
    for (const row of units) {
      const hit = (state.unitBranch === 'all' || row.dataset.branch === state.unitBranch)
        && (state.unitKind === 'all' || row.dataset.kind === state.unitKind);
      row.hidden = !hit;
      if (hit) visible += 1;
    }
    for (const grid of $$('.local-units')) {
      const any = [...grid.querySelectorAll('.local-unit')].some(row => !row.hidden);
      grid.hidden = !any;
      const heading = grid.previousElementSibling;
      if (heading && heading.matches('.local-units-kind')) heading.hidden = !any;
    }
    for (const block of $$('.local-units-branch')) {
      let node = block.nextElementSibling;
      let any = false;
      while (node && !node.matches('.local-units-branch')) {
        if (node.matches('.local-unit') && !node.hidden) any = true;
        node = node.nextElementSibling;
      }
      block.hidden = !any;
    }
    for (const btn of $$('[data-unit-filter]')) {
      const [key, value] = btn.dataset.unitFilter.split(':');
      const active = key === 'branch' ? state.unitBranch : state.unitKind;
      btn.setAttribute('aria-pressed', String(active === value));
    }
    const note = $('#unit-filter-note');
    if (note) note.textContent = `显示 ${visible} / ${units.length}`;
  }
  function renderLocal(){
    const view = $('#view');
    if (!LOCAL) {
      view.innerHTML = `<div class="wrap view-loading" id="main" aria-busy="true"><div class="loading-mark" aria-hidden="true"></div><div class="eyebrow">LOCAL GOVERNMENT</div><h1>地方政府</h1><p>正在载入行政区划名录……</p></div>`;
      loadLocalGovernment()
        .then(() => { if (state.view === 'local') render(); })
        .catch(() => {
          if (state.view !== 'local') return;
          view.innerHTML = `<div class="wrap view-loading" id="main"><div class="eyebrow">LOCAL GOVERNMENT</div><h1>地方名录暂时无法加载</h1><p>请重试。</p><button class="primary" type="button" data-retry-local>重新加载</button></div>`;
        });
      return;
    }
    if (state.localId && !localOf(state.localId)) { state.badLocal = state.localId; state.localId = ''; }
    view.innerHTML = localHtml();
    document.title = (state.localId ? localOf(state.localId).name + ' — ' : '地方政府 — ') + '天华帝国 · 国家综合门户';
    applyLocalFilter();
    // 只带末段或上级写错的地址，按实际上级补全，分享出去即可看出归属
    const node = state.localId ? localOf(state.localId) : null;
    if (node) {
      const canonical = buildHash();
      if (location.hash !== canonical) { try { history.replaceState(history.state, '', canonical); } catch { /* 本地 file:// 下可能禁止改写 */ } }
    }
  }

  function relatedDocs(d){
    const list = [];
    const all = [...DOCS.topics];
    for (const doc of all) {
      let hit = doc.chapters.some(ch => (ch.orgs || []).includes(d.id));
      if (!hit) hit = doc.chapters.some(ch => (ch.groups || []).some(g => g.items.some(i => i.org === d.id || (i.children || []).some(c => c.org === d.id))));
      if (hit) list.push(doc);
    }
    return list.slice(0, 4);
  }
  function detailHtml(d, scope = 'aside'){
    if (!d) return state.badOrg
      ? `<div class="empty"><h3 id="detail-missing-${scope}" tabindex="-1">未找到该机构</h3><p>地址中的机构 ID「${esc(state.badOrg)}」不在当前目录里，可能已改名、改隶或合并。可从名录重新查找，或改用机构名称检索。</p><button type="button" data-clear-org>返回机构名录</button><p class="detail-empty"><a class="text-link" href="#/search?q=${encodeURIComponent(state.badOrg)}">在全站检索中查找 ${arrow}</a></p></div>`
      : `<div class="empty"><h3>请选择机构</h3><p>更换搜索条件后，在结果中选择机构查阅详情。</p></div>`;
    const kids = childrenOf(d.id);
    const relations = d.relations || [];
    const docs = relatedDocs(d);
    const chain = ancestors(d);
    const crumb = chain.length > 1
      ? `<nav class="detail-path" aria-label="机构路径">${chain.map((x,i) => i === chain.length - 1
          ? `<span aria-current="page">${esc(x.name)}</span>`
          : `<button type="button" data-org="${x.id}">${esc(shortName(x))}</button><i>/</i>`).join('')}</nav>`
      : '';
    const meta = [`所属体系　${esc(BRANCH[d.branch])}`, `机构层级　${esc(levelLabel(d))}`, `直接上级　${esc(parentName(d))}`];
    if (d.alias) meta.push(`对外称呼　${esc(d.alias)}`);
    const fields = [['机构类型', d.type], ['职能标签', (d.tags || [d.sector, d.type]).filter(Boolean).join(' / ') || '未标注'], ['直属机构', kids.length ? `${kids.length} 个` : '无']];
    const notes = notesOf(d);
    const presented = presentationOf(d);
    const sourceLabel = presented ? (presented.source === 'editorial' ? '摘要为本站摘要，职责以下列原文为准' : '摘要为职责原文摘录') : '职责摘要为原文摘录';
    const favOn = isFavorite(d.id);
    return `<div class="eyebrow">机构概况</div>
${crumb}
<h2 id="detail-title-${scope}" tabindex="-1">${esc(d.name)}</h2>
<div class="detail-actions"><button type="button" class="fav-toggle" data-fav="${esc(d.id)}" aria-pressed="${favOn}">${starSvg(favOn)}${favOn ? '已收藏' : '收藏此机构'}</button><a class="text-link" href="#/favorites">收藏与最近 ${arrow}</a></div>
<div class="detail-meta">${meta.join('<br>')}</div>
<dl class="detail-fields">${fields.map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
<h3>职责摘要</h3><p class="duty-summary">${esc(briefOf(d))}</p>
<p class="duty-hint">${esc(sourceLabel)}。</p>
<details class="duty-raw">
  <summary>原始职责与资料说明</summary>
  <p class="duty-text">${esc(d.duty)}</p>
  ${notes.length ? `<div class="editorial-notes"><span>资料待明确</span><ul>${notes.map(n => `<li>${esc(n.text)}</li>`).join('')}</ul></div>` : ''}
  <p class="detail-source">依据两份机构名录编写，机构职责原文见机构详情；人员兼任不改变机关隶属。</p>
</details>
${d.parent ? `<button type="button" class="parent-link" data-org="${d.parent}">查看直接上级：${esc(org(d.parent)?.name || '')} →</button>` : ''}
<h3>直属机构</h3>${kids.length ? kids.map(c => `<button type="button" class="detail-child" data-org="${c.id}">${esc(c.name)}<small>${esc(levelLabel(c))}</small> →</button>`).join('') : '<p class="detail-empty">名录未列直属机构。</p>'}
<h3>关联关系</h3>${relations.length ? `<div class="detail-relations">${relations.map(r => {
  const target = org(r.target);
  return `<button type="button" class="relation-row" data-org="${r.target}">${esc(r.type)} · ${esc(target ? target.name : r.target)} →<small>${esc(r.note)}</small></button>`;
}).join('')}</div>` : '<p class="detail-empty">设定稿未记载单独的关联关系；上下级以组织层级为准。</p>'}
${docs.length ? `<h3>制度与专题</h3>${docs.map(doc => `<a class="detail-child" href="${topicHref(doc.slug)}">${esc(doc.title)}　<small>${esc(doc.kind)}</small> →</a>`).join('')}` : ''}`;
  }
  function updateDetail(){
    const d = org(state.org);
    const width = innerWidth;
    const slim = width <= 720;
    const stacked = width > 720 && width <= 960;
    const hasDetail = Boolean((state.org && detailOpen) || state.badOrg);
    // 失效地址在窄屏和中间档都放到列表之前：那里是唯一能立刻看见的位置
    const inlineForError = Boolean(state.badOrg) && width <= 960;
    const showInline = hasDetail && (slim || inlineForError);
    const box = $('#detail-content');
    const inline = $('#inline-detail');
    if (box) {
      const bar = stacked && state.org && detailOpen
        ? '<div class="detail-back-bar"><span>机构详情 / DETAIL</span><button type="button" class="inline-close" data-clear-org>返回列表 ×</button></div>'
        : '';
      box.innerHTML = bar + detailHtml(d, 'aside');
      box.setAttribute('aria-live', showInline ? 'off' : 'polite');
    }
    if (inline) {
      if (showInline) {
        inline.innerHTML = `<div class="inline-detail-bar"><span class="eyebrow">当前机构</span><button type="button" class="inline-close" data-clear-org>${state.badOrg ? '返回机构名录' : '返回列表 ×'}</button></div>${detailHtml(d, 'inline')}`;
        inline.hidden = false;
        inline.setAttribute('aria-live', 'polite');
      } else {
        inline.hidden = true;
        inline.innerHTML = '';
        inline.setAttribute('aria-live', 'off');
      }
    }
    $$('#org-list .org-row').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.org === state.org)));
  }
  // 空结果不清掉用户已经做的操作，只给出逐项放宽的出口
  function emptyResultHtml(){
    const hasQuery = Boolean(state.q);
    const hasFilters = Boolean(state.parent) || state.branch !== 'all' || state.sector !== '全部领域' || state.level !== 'all';
    const exits = [
      hasQuery ? '<button type="button" data-drop="q">清除关键词</button>' : '',
      hasFilters ? '<button type="button" data-drop="filters">清除其他条件</button>' : '',
    ].join('');
    const hint = hasQuery
      ? `关键词「${esc(state.q)}」与当前范围没有交集，可以只放宽其中一项。`
      : '当前范围没有符合条件的机构，可以放宽筛选条件。';
    return `<div class="empty"><h3>没有找到匹配机构</h3><p>${hint}</p>${exits || '<button type="button" data-reset>回到完整名录</button>'}</div>`;
  }
  function updateDirectory(keepOrg = true, push = false){
    // 校验可能当轮清掉无效组合：此时就地改正地址，不新开一条历史
    const cleaned = normalizeFilters();
    const compareChanged = normalizeCompare();
    const rows = matched();
    const pages = Math.max(1, Math.ceil(rows.length / state.size));
    state.page = Math.min(state.page, pages);
    if (!state.org && !state.badOrg) state.org = rows[0]?.id || '';
    else if (!keepOrg && !rows.some(d => d.id === state.org)) state.org = rows[0]?.id || '';
    const scope = state.parent ? `${org(state.parent)?.name || ''} · 直属机构` : state.branch === 'all' ? '全部体系' : BRANCH[state.branch];
    const count = $('#result-count'); if (count) count.innerHTML = `共 <strong>${rows.length.toLocaleString('zh-CN')}</strong> 个机构`;
    const title = $('#scope-title'); if (title) title.textContent = scope;
    $$('[data-branch]').forEach(b => { if (b.dataset.branch) b.setAttribute('aria-pressed', String(b.dataset.branch === state.branch)); });
    $$('.sector-chips:not(.level-chips)').forEach(box => box.innerHTML = sectorsOf(state.branch).map(k => `<button type="button" data-sector="${k}" aria-pressed="${k===state.sector}">${k}</button>`).join(''));
    $$('.level-chips').forEach(box => box.innerHTML = LEVEL_FILTERS.map(([v,t]) => `<button type="button" data-level="${v}" aria-pressed="${v===state.level}">${t}</button>`).join(''));
    const active = $('#active-scope');
    if (active) {
      const levelText = state.level === 'all' ? '' : (LEVEL_FILTERS.find(([v]) => v === state.level) || ['', ''])[1];
      const chip = (kind, text, label) => `<button type="button" class="scope-chip" data-drop="${kind}" aria-label="${esc(label)}">${text}<i aria-hidden="true">×</i></button>`;
      const items = [];
      // 体系与直属范围是同一段范围的两件事，取更具体的一件显示
      if (state.parent) items.push(chip('parent', `${esc(org(state.parent)?.name || '')} · 直属机构`, `移除直属范围：${org(state.parent)?.name || ''}`));
      else if (state.branch !== 'all') items.push(chip('branch', esc(BRANCH[state.branch]), `移除体系：${BRANCH[state.branch]}`));
      else items.push('<span class="tag">全部体系</span>');
      if (state.q) items.push(chip('q', `关键词：${esc(state.q)}`, `移除关键词：${state.q}`));
      if (state.sector !== '全部领域') items.push(chip('sector', esc(state.sector), `移除领域：${state.sector}`));
      if (levelText) items.push(chip('level', esc(levelText), `移除层级：${levelText}`));
      const dirty = state.q || state.parent || state.branch !== 'all' || state.sector !== '全部领域' || state.level !== 'all';
      active.innerHTML = `<span>当前范围</span>${items.join('')}${dirty ? '<button type="button" data-reset>清除全部 ×</button>' : ''}`;
      // 被点掉的那个按钮已经不在页面上，焦点交给相邻条件；一项不剩时交给搜索框
      if (scopeFocus !== null) {
        const chips = [...active.querySelectorAll('[data-drop]')];
        const target = chips[Math.min(scopeFocus, chips.length - 1)] || $('#directory .query-input');
        scopeFocus = null;
        if (target) target.focus({ preventScroll: true });
      }
    }
    const list = $('#org-list');
    if (list) list.innerHTML = rows.slice((state.page-1)*state.size, state.page*state.size).map(d => {
      const kids = childrenOf(d.id);
      const context = nameCounts.get(d.name) > 1 ? `<p class="org-context">${esc(d._path || pathOf(d))}</p>` : '';
      const selected = state.compare.includes(d.id);
      const compareLabel = selected ? '已选' : '对比';
      return `<div class="org-entry"><button class="org-row" type="button" data-org="${d.id}" aria-pressed="${state.org===d.id}"><div><h3>${esc(d.name)}</h3>${context}<p>${esc(briefOf(d))}</p><small><span class="tag">${esc(BRANCH[d.branch])}</span><span class="tag tag-quiet">${esc(levelLabel(d))}</span>${d.parent ? '上级：'+esc(parentName(d)) : '三者平级'}${kids.length ? `<span class="org-children">　直属 ${kids.length} 个机构</span>` : ''}</small></div>${arrow}</button><button class="compare-toggle" type="button" data-compare="${d.id}" aria-pressed="${selected}" aria-label="${selected ? '从对比中移除' : '加入对比'}：${esc(d.name)}"${!selected && state.compare.length >= COMPARE_LIMIT ? ' disabled title="最多选择 3 个机构，请先移除一个"' : ''}>${compareLabel}</button></div>`;
    }).join('') || emptyResultHtml();
    const start = Math.max(1, Math.min(state.page-2, pages-4));
    const nums = Array.from({ length:Math.min(5,pages) }, (_,i) => start+i);
    const summary = $('#page-summary'); if (summary) summary.textContent = `第 ${state.page} / ${pages} 页 · 每页 ${state.size} 条`;
    const buttons = $('#page-buttons');
    if (buttons) buttons.innerHTML = `<button type="button" data-page="${state.page-1}" ${state.page===1?'disabled':''} aria-label="上一页">←</button>` + nums.map(n => `<button type="button" data-page="${n}" class="${n===state.page?'current':''}" ${n===state.page?'aria-current="page"':''}>${n}</button>`).join('') + `<button type="button" data-page="${state.page+1}" ${state.page===pages?'disabled':''} aria-label="下一页">→</button>`;
    const size = $('#page-size'); if (size) size.value = String(state.size);
    $$('.query-input').forEach(i => { if (i.value !== state.q) i.value = state.q; });
    updateTree();
    updateDetail();
    updateComparison();
    syncUrl(push && !cleaned);
    if ((cleaned || compareChanged) && restoring) filterPending = true;
  }

  /* ---------------- 视图：C 制度 / 专题 ---------------- */
  // 正文条目里出现过的机构，即便不在精选四十五条中，也能在「关联机构」处给出名称与入口
  const contentEntries = new Map();
  for (const doc of DOCS.topics) {
    for (const ch of doc.chapters || []) {
      for (const group of ch.groups || []) {
        for (const item of group.items || []) {
          contentEntries.set(item.org, item.name);
          for (const child of item.children || []) contentEntries.set(child.org, child.name);
        }
      }
    }
  }
  const contentEntry = id => {
    const name = contentEntries.get(id);
    return name ? { id, name } : null;
  };
  let readingProgressCleanup = () => {};
  function chapterHtml(ch, multi){
    const hasGroups = ch.groups && ch.groups.length;
    const groups = hasGroups ? `<div class="doc-groups">${ch.groups.map(g => `<div class="doc-group"><h3>${esc(g.name)}</h3>${g.items.map(i => `<div class="doc-item"><a class="doc-name" href="${orgHref(i.org)}">${esc(i.name)} →</a><p>${esc(i.duty)}</p>${(i.children || []).map(c => `<div class="doc-item doc-child"><a class="doc-name" href="${orgHref(c.org)}">${esc(c.name)} →</a><p>${esc(c.duty)}</p></div>`).join('')}</div>`).join('')}</div>`).join('')}</div>` : '';
    const bullets = ch.bullets ? `<ul>${ch.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : '';
    const tail = (ch.tail || []).map(p => `<p>${esc(p)}</p>`).join('');
    const related = (ch.orgs || []).map(id => org(id) || contentEntry(id)).filter(Boolean);
    return `<section class="chapter-block" id="ch-${ch.anchor}"><div class="chapter-rail"><span class="chapter-number">${ch.no}</span><h2 tabindex="-1">${esc(ch.title)}</h2><div class="eyebrow">${esc(ch.kind || 'GOVERNANCE NOTES')}</div></div>
<div class="chapter-body">${(ch.paras || []).map(p => `<p>${esc(p)}</p>`).join('')}${bullets}${tail}${groups}
  ${related.length ? `<div class="related-orgs"><span>关联机构</span>${related.map(d => `<a href="${orgHref(d.id)}">${esc(d.name)} →</a>`).join('')}</div>` : ''}
  ${multi ? '<p class="chapter-return"><a href="#" data-reading-toc>返回页内目录 ↑</a></p>' : ''}
</div></section>`;
  }
  function setupReadingProgress(doc){
    readingProgressCleanup();
    const multi = doc.chapters.length > 1;
    if (!multi) return;
    const bar = $('.reading-progress-bar');
    const label = $('.reading-progress-label');
    const toc = $('#reading-toc');
    if (!bar || !label || !toc) return;
    const chapters = [...$$('.chapter-block[id^="ch-"]')];
    const links = [...$$('.reading-toc [data-anchor], .governance-tabs [data-anchor]')];
    let current = -1;
    const update = () => {
      const top = scrollY + Math.min(180, innerHeight * .28);
      let index = 0;
      for (let i = 0; i < chapters.length; i++) if (chapters[i].getBoundingClientRect().top + scrollY <= top) index = i;
      const chapter = doc.chapters[index];
      const chapterStart = chapters[index].getBoundingClientRect().top + scrollY;
      const chapterEnd = index + 1 < chapters.length ? chapters[index + 1].getBoundingClientRect().top + scrollY : document.documentElement.scrollHeight;
      const percent = Math.max(0, Math.min(100, Math.round((top - chapterStart) / Math.max(1, chapterEnd - chapterStart) * 100)));
      label.textContent = `第 ${chapter.no} / ${String(doc.chapters.length).padStart(2,'0')} 章 · ${chapter.title}`;
      bar.style.width = `${percent}%`;
      bar.parentElement?.setAttribute('aria-valuenow', String(percent));
      if (index !== current) {
        current = index;
        links.forEach(link => {
          const selected = link.dataset.anchor === chapters[index].id;
          link.classList.toggle('is-current', selected);
          if (selected) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
        });
      }
    };
    const onScroll = () => requestAnimationFrame(update);
    addEventListener('scroll', onScroll, { passive:true });
    addEventListener('resize', onScroll);
    readingProgressCleanup = () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      readingProgressCleanup = () => {};
    };
    update();
  }
  function readingHtml(doc){
    const multi = doc.chapters.length > 1;
    const toc = doc.chapters.map(ch => `<li><a href="#" data-anchor="ch-${ch.anchor}"><span class="toc-no">${ch.no}</span>${esc(ch.title)}</a></li>`).join('');
    const tocBlock = multi
      ? `<details class="reading-toc-list" open><summary>页内目录 <span>${doc.chapters.length} 章</span></summary><ol>${toc}</ol></details>`
      : '';
    const back = store.get(LAST_DIR) || dirHref();
    const relatedSlugs = doc.related || [];
    const related = relatedSlugs.map(slug => DOCS.topics.find(t => t.slug === slug)).filter(Boolean);
    return `<div class="wrap" id="main">${multi ? `<aside class="reading-progress" aria-label="章节阅读进度"><div class="reading-progress-track" role="progressbar" aria-label="当前章节进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="reading-progress-bar"></span></div><span class="reading-progress-label"></span><a href="#" data-reading-toc>返回目录</a></aside>` : ''}<div class="reading-lead">
  <div class="c-feature">${arch}<div class="eyebrow">${esc(doc.kicker || doc.kind)}</div><h1>${esc(doc.title)}</h1><p class="lead-text">${esc(doc.subtitle)}<br>${esc(doc.lead)}</p></div>
  <div class="c-overview">${multi ? `<div class="reading-toc" id="reading-toc">${tocBlock}
    <div class="toc-side">每章末尾列出关联机构，可直接查看职责与上下级。<br><a href="${esc(back)}">返回机构名录 →</a></div></div>` : ''}</div>
</div>
${doc.chapters.map(ch => chapterHtml(ch, multi)).join('')}
<section class="chapter-block"><div class="chapter-rail"><span class="chapter-number">·</span><h2>${related.length ? '相关专题' : '参考资料'}</h2></div><div class="chapter-body">
  ${related.map(t => `<a class="detail-child" href="${topicHref(t.slug)}">${esc(t.title)} →<small>${esc(t.subtitle)}</small></a>`).join('')}
  <a class="reading-back" href="${esc(back)}">返回机构名录 ${arrow}</a>
  <p class="reading-source">本页内容依据${esc(doc.source)}编制。</p>
</div></section></div>`;
  }
  function topicsHtml(){
    const topicOrgCount = new Set(DOCS.topics.flatMap(t => t.chapters.flatMap(ch => ch.orgs || []))).size;
    const rows = DOCS.topics.map(t => {
      const ids = [...new Set(t.chapters.flatMap(ch => ch.orgs || []))];
      const count = ids.length ? `${ids.length} 机构` : '专题全文';
      return `<a class="topic-row" href="${topicHref(t.slug)}">
  <span class="topic-row-no">${esc(t.no)}</span>
  <div class="topic-row-main"><h3>${esc(t.title)}</h3><p>${esc(t.subtitle)}</p>${t.question ? `<span class="topic-row-q">${esc(t.question)}</span>` : ''}</div>
  <span class="topic-row-meta">${count}</span>
  <span class="topic-row-arrow" aria-hidden="true">→</span>
</a>`;
    }).join('');
    const notice = state.missing === 'topic'
      ? `<div class="notice" role="status">未找到该专题。<a href="#/topics">返回专题目录</a></div>`
      : '';
    return `<div class="topics-page" id="main">${notice ? `<div class="wrap">${notice}</div>` : ''}
  <header class="topics-hero"><div class="wrap topics-hero-grid">
    <div class="topics-hero-main">
      <div class="eyebrow">TOPIC LIBRARY · 专题公开</div>
      <h1>专题公开</h1>
      <p class="lead-text">集中查阅国家机构设置、职责分工与相互关系。</p>
      <div class="topics-hero-meta">
        <span><b>${String(DOCS.topics.length).padStart(2, '0')}</b>主题专题</span>
        <span><b>${String(topicOrgCount).padStart(2, '0')}</b>关联机构</span>
      </div>
    </div>
    <aside class="topics-hero-note">
      <span class="note-label">专题说明</span>
      <p>专题依据机构名录编制，可查阅关联机构的职责与隶属关系。</p>
      <a href="#/institutions">返回机构名录 →</a>
    </aside>
  </div></header>

  <section class="topics-directory"><div class="wrap">
    <div class="topics-dir-head">
      <div><div class="eyebrow">TOPIC INDEX</div><h2>专题目录</h2><p>按主题查阅机构设置与职责分工。</p></div>
      <div class="topics-dir-count"><b>${String(DOCS.topics.length).padStart(2, '0')}</b><span>篇专题</span></div>
    </div>
    <div class="topics-list">${rows}<div class="topics-tail"><span>编制说明</span><p>专题依据正式名录编订，经审定后公开发布。</p></div></div>
  </div></section>
</div>`;
  }

  /* ---------------- 视图：检索 ---------------- */
  const SEARCH_TYPES = [
    ['all','全部'], ['org','机构'], ['local','地方'], ['doc','制度与专题'],
    ['standard','文书计量'], ['code','代号'], ['leader','干部资料库'], ['ship','战舰档案'],
  ];
  let navalSearchError = '';
  function searchHtml(){
    const tabs = SEARCH_TYPES
      .map(([v,t]) => `<button type="button" data-search-type="${v}" aria-pressed="false">${t}</button>`).join('');
    return `<div class="wrap search-page" id="main">
  <div class="search-head">
    <div class="eyebrow">全站搜索</div>
    <h1>搜索</h1>
    <p class="lead-text">统一检索机构、地方政府、专题公开、文书计量标准、代号、干部资料库和战舰档案。多个词用空格分隔，结果同时包含这些词。</p>
    <form class="searchbox" data-search-form="global" role="search">${searchIcon}<input class="query-input" type="search" value="${esc(state.q)}" aria-label="全站搜索" placeholder="输入名称、职务、代号、舰名或关键词"><button type="submit" class="primary">搜索</button></form>
    <div class="tabs search-tabs" role="group" aria-label="结果分类">${tabs}</div>
    <div class="b-active-scope" id="search-scope" aria-live="polite"></div>
  </div>
  <div id="search-results" aria-live="polite"></div>
</div>`;
  }
  function searchCodes(toks){
    const d = window.PORTAL_CODE_DATA;
    if (!d || !toks.length) return { rows: [], total: 0 };
    const out = [];
    (d.regions || []).forEach(r => {
      const cat = r.code === '000000000' ? '特别行政区' : (String(r.code).slice(0,3) === '291' || String(r.code).slice(0,3) === '292' ? '空天特区' : '州');
      const hay = [r.code, r.name, r.short, r.plate, cat, (r.provinces || []).join(' ')].filter(Boolean).join(' ').toLowerCase();
      if (hitAll(hay, toks)) out.push({ kind: '地区代码', title: r.code + ' · ' + r.name, meta: [cat, r.plate].filter(Boolean).join(' · '), href: '#/database/codes/regions/' + encodeURIComponent(r.code) });
    });
    (d.orgs || []).forEach(o => {
      const hay = [o.code, o.name, o.system, o.systemName, o.level, o.parent, o.type].filter(Boolean).join(' ').toLowerCase();
      if (hitAll(hay, toks)) out.push({ kind: '机关代号', title: o.code + ' · ' + o.name, meta: [o.systemName || o.system, o.level, o.parent].filter(Boolean).join(' · '), href: '#/database/codes/orgs/' + encodeURIComponent(o.code) });
    });
    return { rows: out.slice(0, 40), total: out.length };
  }
  function ensureSearchData(){    if (!tokensOf(state.q).length) return;
    // 代号不在首屏：检索「全部/代号」时才拉起，避免进检索页就多拉 987 KB。
    // 全站检索目前不收录法典（法典检索在 #/database/codex 工作台内），因此这里不拉 laws-data.js。
    if ((state.searchType === 'all' || state.searchType === 'code') && !window.PORTAL_CODE_DATA && !codesError) {
      ensureCodesData()
        .then(() => { if (state.view === 'search') updateSearchResults(); })
        .catch(() => { if (state.view === 'search') updateSearchResults(); });
    }
    if ((state.searchType === 'all' || state.searchType === 'local') && !LOCAL && !localError) {
      loadLocalGovernment()
        .then(() => { if (state.view === 'search') updateSearchResults(); })
        .catch(() => { if (state.view === 'search') updateSearchResults(); });
    }
    if ((state.searchType === 'all' || state.searchType === 'org') && !DIR && !dirError) {
      loadDirectory()
        .then(() => { if (state.view === 'search') updateSearchResults(); })
        .catch(() => { if (state.view === 'search') updateSearchResults(); });
    }
    if ((state.searchType === 'all' || state.searchType === 'ship') && !window.PORTAL_NAVAL.ready() && !navalSearchError) {
      navalSearchError = '';
      window.PORTAL_NAVAL.load()
        .then(() => { if (state.view === 'search') updateSearchResults(); })
        .catch(() => { navalSearchError = '战舰档案载入失败'; if (state.view === 'search') updateSearchResults(); });
    }
  }
  function updateSearchResults(){
    const box = $('#search-results'); if (!box) return;
    const scope = $('#search-scope');
    const toks = tokensOf(state.q);
    $$('[data-search-type]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.searchType === state.searchType)));
    if (!toks.length) {
      if (scope) scope.innerHTML = '';
      box.innerHTML = `<div class="search-empty">
  <h3>输入关键词开始搜索</h3>
  <p>例：科学技术、财政 预算、帝国党中央办公厅、郑天茉、海军总府、天元元年。多个关键词需同时命中。</p>
  <div class="search-quick"><a class="text-link" href="#/institutions">浏览机构名录 ${arrow}</a><a class="text-link" href="#/database/standards">查阅文书计量标准 ${arrow}</a><a class="text-link" href="#/database/codes">检索地区与机关代号 ${arrow}</a><a class="text-link" href="#/database/leaders">查看干部资料库 ${arrow}</a><a class="text-link" href="#/warships">打开战舰档案 ${arrow}</a></div>
</div>`;
      return;
    }
    const wantDocs = state.searchType === 'all' || state.searchType === 'doc';
    const wantOrgs = state.searchType === 'all' || state.searchType === 'org';
    const wantLocal = state.searchType === 'all' || state.searchType === 'local';
    const wantStandards = state.searchType === 'all' || state.searchType === 'standard';
    const wantCodes = state.searchType === 'all' || state.searchType === 'code';
    const wantLeaders = state.searchType === 'all' || state.searchType === 'leader';
    const wantShips = state.searchType === 'all' || state.searchType === 'ship';
    const docs = wantDocs ? searchDocs(toks) : [];
    const standards = wantStandards ? searchStandards(toks) : [];
    const codes = wantCodes ? searchCodes(toks) : { rows: [], total: 0 };
    const leaders = wantLeaders ? searchLeaders(toks) : [];
    const orgReady = wantOrgs && Boolean(DIR);
    const localReady = wantLocal && Boolean(LOCAL);
    const shipReady = wantShips && window.PORTAL_NAVAL.ready();
    const orgs = orgReady ? searchOrgs(toks, 40) : { rows:[], total:0, shown:[] };
    const locals = localReady ? searchLocal(toks) : { rows:[], total:0, shown:[], organ:false };
    const ships = shipReady ? searchWarships(toks) : { rows:[], total:0, shown:[] };
    const total = docs.length + standards.length + codes.total + leaders.length + orgs.total + locals.total + ships.total;
    const pending = [!orgReady && !dirError, !localReady && !localError, !shipReady && !navalSearchError].filter((value, index) => value && [wantOrgs, wantLocal, wantShips][index]).length;
    if (scope) {
      const typeLabel = SEARCH_TYPES.find(([value]) => value === state.searchType)[1];
      scope.innerHTML = `<span>关键词</span><span class="tag">${esc(state.q)}</span><span class="tag tag-quiet">${esc(typeLabel)}</span><button type="button" data-reset-search>清除 ×</button>`;
    }
    const failed = (wantOrgs && dirError) || (wantLocal && localError) || (wantShips && navalSearchError);
    if (!total && !pending && !failed) {
      box.innerHTML = `<div class="empty search-empty"><h3>未找到相关结果</h3>
  <p>请减少关键词，或按名称、简称、职务、舰名搜索。已输入的关键词与筛选条件仍保留在地址栏。</p>
  <p><button type="button" data-reset-search>清除关键词</button></p>
  <p class="search-quick"><a class="text-link" href="#/institutions">进入机构名录 ${arrow}</a><a class="text-link" href="#/warships">查看战舰档案 ${arrow}</a></p></div>`;
      return;
    }
    const orgHits = orgs.shown.map(({ d, scope: where }) => `<a class="search-hit" href="${orgHref(d.id)}">
  <span class="hit-kind">机构</span>
  <h3>${mark(d.name, toks)}</h3>
  <p>${mark(snippet(briefOf(d), toks), toks)}</p>
  <small>${esc(BRANCH[d.branch])} · ${esc(levelLabel(d))} · ${mark(d._path || pathOf(d), toks)}<span class="hit-scope">匹配于${esc(where.join('、') || '检索字段')}</span>${hitAll(briefOf(d).toLowerCase(), toks) ? '' : '<span class="hit-scope">摘要未含该词，命中原始职责</span>'}</small>
</a>`).join('');
    const docHits = docs.map(({ doc, where }) => `<a class="search-hit search-hit-doc" href="${doc.href}">
  <span class="hit-kind">${esc(doc.kind)}</span>
  <h3>${mark(doc.title, toks)}</h3>
  <p>${mark(doc.lead || doc.subtitle, toks)}</p>
  <small>${esc(doc.subtitle)}<span class="hit-scope">匹配于${esc(where)}</span></small>
</a>`).join('');
    const standardHits = standards.map(clause => `<a class="search-hit" href="#/database/standards/${encodeURIComponent(clause.id)}">
  <span class="hit-kind">文书计量</span>
  <h3>${mark(clause.title, toks)}</h3>
  <p>${mark(snippet(clause.body, toks), toks)}</p>
  <small>${esc(clause.code)} · ${esc(clause.no)}<span class="hit-scope">匹配于${esc(clause.where)}</span></small>
</a>`).join('');
    const codeHits = codes.rows.map(item => `<a class="search-hit" href="${esc(item.href)}">
  <span class="hit-kind">${esc(item.kind)}</span>
  <h3>${mark(item.title, toks)}</h3>
  <p>${mark(item.meta, toks)}</p>
  <small>TH/GB 004—2026 · 代号数据库<span class="hit-scope">匹配于代号、名称或上级机关</span></small>
</a>`).join('');
    const codeMore = codes.total > codes.rows.length
      ? `<p class="search-more">共 ${codes.total.toLocaleString('zh-CN')} 条代号命中，已列前 ${codes.rows.length} 条；缩小关键词可缩小范围。</p>` : '';
    const leaderHits = leaders.map(person => `<a class="search-hit" href="#/database/leaders/${encodeURIComponent(person.id)}">
  <span class="hit-kind">干部资料库</span>
  <h3>${mark(person.name || person.posts[0] || '姓名与职务未定', toks)}</h3>
  <p>${mark(person.posts.join(' / '), toks)}</p>
  <small>${esc(person.groups.join(' · '))}<span class="hit-scope">匹配于${esc(person.scope.join('、'))}</span>${person.name ? '' : '<span class="hit-scope">姓名未定，按职务收录</span>'}</small>
</a>`).join('');
    const shipHits = ships.shown.map(({ ship, type, shipClass, hull, unit, scope: where }) => `<a class="search-hit" href="#/warships/${encodeURIComponent(ship.id)}">
  <span class="hit-kind">战舰档案</span>
  <h3>${mark(ship.name, toks)}</h3>
  <p>${mark(snippet(ship.summary, toks), toks)}</p>
  <small>${esc(type)}${shipClass ? ' · ' + esc(shipClass) : ''}${hull ? ' · ' + esc(hull) : ''} · ${esc(unit)}<span class="hit-scope">匹配于${esc(where.join('、'))}</span></small>
</a>`).join('');
    const localHits = locals.shown.map(({ node, scope: where, organ }) => {
      const parents = localChain(node).slice(0, -1).map(x => x.name).join(' / ') || '直隶中央';
      const title = organ ? mark(organ.full || organ.name, toks) : mark(node.name, toks);
      const sub = organ ? `${esc(node.name)} · ${esc(parents)}` : esc(parents);
      return `<a class="search-hit" href="${localHref(node)}">
  <span class="hit-kind">地方</span>
  <h3>${title}</h3>
  <p>${sub}</p>
  <small>${organ ? esc(organ.hitLabel || '地方机关') : '行政区划'} · ${esc(localTierLabel(node))} · ${mark(node.path, toks)}<span class="hit-scope">匹配于${esc(where.join('、'))}</span></small>
</a>`;
    }).join('');
    const localMore = locals.total > locals.shown.length
      ? `<p class="search-more">共 ${locals.total.toLocaleString('zh-CN')} 条地方区划命中，已列前 ${locals.shown.length} 条；缩小关键词可看到其余条目。</p>`
      : '';
    const organNote = locals.shortUnit
      ? '<p class="search-more">按机构名检索时，各区划的同名机构分别列出，先列州级；结果落到该机构所属的区划。</p>'
      : locals.organ
        ? '<p class="search-more">按机关全称检索时，结果落到该机关所属的区划。</p>'
        : '';
    const more = orgs.total > orgs.shown.length
      ? `<p class="search-more"><a class="text-link" href="#/institutions?q=${encodeURIComponent(state.q)}">在机构名录中查看其余 ${orgs.total - orgs.shown.length} 条 ${arrow}</a></p>` : '';
    const shipMore = ships.total > ships.shown.length
      ? `<p class="search-more"><a class="text-link" href="#/warships?q=${encodeURIComponent(state.q)}">在战舰档案中查看其余 ${ships.total - ships.shown.length} 艘 ${arrow}</a></p>` : '';
    const loadingState = text => `<div class="search-group-state" role="status">${esc(text)}</div>`;
    const errorState = (text, retry) => `<div class="search-group-state is-error">${esc(text)}<button type="button" ${esc(retry)}>重新加载</button></div>`;
    const localState = !localReady
      ? (localError ? errorState('地方名录暂时无法加载。', 'data-retry-local') : loadingState('正在载入地方名录……'))
      : (localHits || organNote || localMore ? `${organNote}${localHits}${localMore}` : '<p class="search-group-state">本类没有命中。</p>');
    const group = (key, title, count, body) => `<section class="search-group" data-search-group="${key}"><div class="search-group-head"><h2>${title}</h2><span>${count}</span></div>${body}</section>`;
    const localCount = localReady ? locals.total.toLocaleString('zh-CN') : (localError ? '载入失败' : '载入中');
    const orgCount = orgReady ? orgs.total.toLocaleString('zh-CN') : (dirError ? '载入失败' : '载入中');
    const shipCount = shipReady ? ships.total.toLocaleString('zh-CN') : (navalSearchError ? '载入失败' : '载入中');
    const countParts = [];
    if (wantOrgs) countParts.push(`机构 ${orgCount}`);
    if (wantLocal) countParts.push(`地方 ${localCount}`);
    if (wantDocs) countParts.push(`制度与专题 ${docs.length}`);
    if (wantStandards) countParts.push(`文书计量 ${standards.length}`);
    if (wantCodes) countParts.push(`代号 ${codes.total}`);
    if (wantLeaders) countParts.push(`干部资料库 ${leaders.length}`);
    if (wantShips) countParts.push(`战舰档案 ${shipCount}`);
    box.innerHTML = `<div class="result-line"><span>${pending ? `已载入 <strong>${total.toLocaleString('zh-CN')}</strong> 条 · ${pending} 类载入中` : `共 <strong>${total.toLocaleString('zh-CN')}</strong> 条结果`}　/　${countParts.join(' · ')}</span><span class="search-note">结果同时包含这些词</span></div>
${wantLocal ? group('local', '行政区划', localCount, localState) : ''}
${wantDocs ? group('doc', '制度与专题', docs.length.toLocaleString('zh-CN'), docHits || '<p class="search-group-state">本类没有命中。</p>') : ''}
${wantOrgs ? group('org', '机构', orgCount, !orgReady ? (dirError ? errorState('机构名录暂时无法加载。', 'data-retry-directory') : loadingState('正在载入机构目录……')) : (orgHits ? orgHits + more : '<p class="search-group-state">本类没有命中。</p>')) : ''}
${wantStandards ? group('standard', '文书计量', standards.length.toLocaleString('zh-CN'), standardHits || '<p class="search-group-state">本类没有命中。</p>') : ''}
${wantCodes ? group('code', '代号', codes.total.toLocaleString('zh-CN'), codeHits ? codeHits + codeMore : '<p class="search-group-state">本类没有命中。</p>') : ''}
${wantLeaders ? group('leader', '干部资料库', leaders.length.toLocaleString('zh-CN'), leaderHits || '<p class="search-group-state">本类没有命中。</p>') : ''}
${wantShips ? group('ship', '战舰档案', shipCount, !shipReady ? (navalSearchError ? errorState('战舰档案暂时无法加载。', 'data-retry-warships') : loadingState('正在载入战舰档案……')) : (shipHits ? shipHits + shipMore : '<p class="search-group-state">本类没有命中。</p>')) : ''}`;
  }
  function renderSearch(){
    const view = $('#view');
    view.innerHTML = searchHtml();
    document.title = '检索 — 天华帝国 · 国家综合门户';
    updateSearchResults();
    ensureSearchData();
  }

  /* ---------------- 视图：机构概览 ---------------- */
  function levelHref(depth){
    if (depth === 0) return '#/institutions?level=top';
    if (depth === 1) return '#/institutions?level=major';
    if (depth === 2) return '#/institutions?level=bureau';
    return '#/institutions?level=division';
  }
  function settingsHtml(){
    const current = T.find(t => t.id === state.theme) || T[0];
    const cards = T.map(t => `<button type="button" class="theme-card" data-theme-button="${esc(t.id)}" aria-pressed="${t.id === current.id}" style="--swatch:${esc(t.brand)};--swatch-action:${esc(t.action)};--swatch-accent:${esc(t.accent)}">
  <span class="theme-card-swatch" aria-hidden="true"><i></i><i></i><i></i></span>
  <span class="theme-card-main"><strong>${esc(t.name)}</strong><small>${esc(t.label)}</small></span>
  <span class="theme-card-tag">${esc(t.recommend)}</span>
  <span class="theme-card-check" aria-hidden="true">✓</span>
</button>`).join('');
    return `<div class="wrap settings-page" id="main">
<header class="settings-head">
  <div>
    <div class="settings-kicker"><span>PORTAL SETTINGS</span><span class="settings-local-badge">仅本机</span></div>
    <h1>站点设置</h1>
    <p>调整门户配色，并管理收藏、最近浏览和检索记录。偏好仅保存在当前浏览器，不会随页面地址分享。</p>
  </div>
  <button type="button" class="settings-reset" data-clear-theme>
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
    恢复默认配色
  </button>
</header>
<div class="settings-layout">
  <aside class="settings-side" aria-label="设置分类">
    <div class="settings-side-label">设置分类</div>
    <div class="settings-nav" role="tablist" aria-label="设置分类" aria-orientation="vertical">
      <button type="button" id="settings-tab-appearance" role="tab" data-settings-target="settings-appearance" aria-controls="settings-appearance" aria-selected="true" tabindex="0">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/></svg>
        <span>界面配色</span><span class="settings-nav-arrow" aria-hidden="true">›</span>
      </button>
      <button type="button" id="settings-tab-privacy" role="tab" data-settings-target="settings-privacy" aria-controls="settings-privacy" aria-selected="false" tabindex="-1">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>
        <span>数据与隐私</span><span class="settings-nav-arrow" aria-hidden="true">›</span>
      </button>
      <button type="button" id="settings-tab-about" role="tab" data-settings-target="settings-about" aria-controls="settings-about" aria-selected="false" tabindex="-1">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/></svg>
        <span>关于门户</span><span class="settings-nav-arrow" aria-hidden="true">›</span>
      </button>
    </div>
    <div class="settings-storage">
      <div class="settings-storage-title"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 13h5"/></svg><strong>${canStore ? '本机存储可用' : '本机存储受限'}</strong></div>
      <p>${canStore ? '偏好与查阅进度会在下次打开时恢复。' : '当前浏览器禁止本地存储，本次修改可能无法保留。'}</p>
      <a href="#/favorites">查看收藏与最近浏览 <span aria-hidden="true">→</span></a>
    </div>
  </aside>
  <div class="settings-main">
    <section class="settings-section" id="settings-appearance" data-settings-section="appearance" role="tabpanel" aria-labelledby="settings-tab-appearance" tabindex="0">
      <div class="settings-section-head">
        <div><span class="settings-section-index">01 / APPEARANCE</span><h2>界面配色</h2><p>四套主题共用同一信息结构，仅改变全站颜色与细节；机构名称、职掌与组织关系一律不变。</p></div>
        <span class="settings-current">当前配色 <strong id="settings-current-theme">${esc(current.name)}</strong></span>
      </div>
      <div class="theme-cards" role="group" aria-label="站点配色">${cards}</div>
      <p class="settings-value"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/></svg>选择后立即生效，并自动保存到当前浏览器。</p>
    </section>
    <section class="settings-section" id="settings-privacy" data-settings-section="privacy" role="tabpanel" aria-labelledby="settings-tab-privacy" tabindex="0" hidden>
      <div class="settings-section-head">
        <div><span class="settings-section-index">02 / PRIVACY</span><h2>数据与隐私</h2><p>门户账号、登录状态与主题偏好只保存在本机浏览器，不会上传浏览记录。清除本机数据不会删除门户中的正式设定与机构记录。</p></div>
      </div>
      <div class="settings-privacy-note">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>
        <div><strong>不上传、不跨设备同步</strong><p>下列数据保存在当前浏览器的 localStorage 中；清除浏览器站点数据后同样会消失。检索地址可能包含关键词与筛选条件，分享地址即会分享这些条件。</p>${canStore ? '' : '<p class="settings-storage-warning">当前浏览器禁止本地存储，本次打开期间的修改可能无法保留。</p>'}</div>
      </div>
      <div class="privacy-list">
        <div class="privacy-row">
          <div class="privacy-row-icon"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg></div>
          <div class="privacy-row-main"><h3>收藏与最近浏览</h3><p>收藏保存机构稳定 ID；最近浏览最多保存 12 条机构 ID 与查看时间。可在收藏页逐条移除，或在此清空。</p><small>当前收藏 <b>${favorites.length}</b> 条 · 最近浏览 <b>${recent.length}</b> 条</small></div>
          <div class="privacy-actions"><button type="button" data-clear-favorites ${favorites.length ? '' : 'disabled'}>清空收藏</button><button type="button" data-clear-recent ${recent.length ? '' : 'disabled'}>清空最近浏览</button></div>
        </div>
        <div class="privacy-row">
          <div class="privacy-row-icon"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></div>
          <div class="privacy-row-main"><h3>检索记录</h3><p>首页搜索框最多保留 6 个最近检索词，仅用于本机联想；不会保存检索结果。</p><small>存储键：<code>tiangong.portal.searchRecent</code></small></div>
          <div class="privacy-actions"><button type="button" data-clear-search>清空检索记录</button></div>
        </div>
        <div class="privacy-row">
          <div class="privacy-row-icon"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/></svg></div>
          <div class="privacy-row-main"><h3>界面主题</h3><p>保存当前配色 ID，下次打开时恢复。恢复默认不会更改机构内容或组织关系。</p><small>存储键：<code>tiangong.portal.theme</code></small></div>
          <div class="privacy-actions"><button type="button" data-clear-theme>恢复默认配色</button></div>
        </div>
      </div>
      <p class="privacy-status" id="privacy-status" role="status" aria-live="polite"></p>
    </section>
    <section class="settings-section" id="settings-about" data-settings-section="about" role="tabpanel" aria-labelledby="settings-tab-about" tabindex="0" hidden>
      <div class="settings-section-head">
        <div><span class="settings-section-index">03 / ABOUT</span><h2>关于门户</h2><p>国家信息、制度文本与公共服务的统一入口，保持静态只读与可追溯的数据边界。</p></div>
      </div>
      <div class="settings-about-grid">
        <div><span>站点结构</span><strong>A / B / C</strong><small>首页 · 机构名录 · 制度与专题</small></div>
        <div><span>视觉主题</span><strong>4</strong><small>四套主题，全站一致</small></div>
        <div><span>数据边界</span><strong>本机账号</strong><small>登录态仅存浏览器，不接云端编辑</small></div>
      </div>
      <div class="settings-source"><h3>资料来源</h3><p>机构名称、职掌与组织关系依据《天华帝国党政议机构职责名录》《天华帝国党政议机构名录》；区划名称依据《天华帝国行政区划名录（含辖市）》。未收录的公报、统计发布、负责人及联系资料不设栏目。</p></div>
      <div class="settings-links"><a href="#/institutions">进入机构名录 <span aria-hidden="true">→</span></a><a href="#/search">使用统一检索 <span aria-hidden="true">→</span></a></div>
    </section>
  </div>
</div>
</div>`;
  }
  function selectSettingsTab(tab, moveFocus = false){
    if (!tab) return;
    const panel = document.getElementById(tab.dataset.settingsTarget);
    if (!panel) return;
    $$('[data-settings-target]').forEach(button => {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    $$('[data-settings-section]').forEach(section => { section.hidden = section !== panel; });
    if (moveFocus) tab.focus();
  }
  function updateSettingsPrivacyCounts(){
    const counts = $$('#settings-privacy .privacy-row:first-child small b');
    if (counts[0]) counts[0].textContent = String(favorites.length);
    if (counts[1]) counts[1].textContent = String(recent.length);
    const actions = $$('#settings-privacy .privacy-row:first-child .privacy-actions button');
    if (actions[0]) actions[0].disabled = !favorites.length;
    if (actions[1]) actions[1].disabled = !recent.length;
  }
  function overviewHtml(){
    const o = OV;
    const branchName = { party:'党务体系', government:'政府体系', parliament:'议会体系' };
    const maxDepth = Math.max(...o.depths.map(d => d.count));
    const maxSector = Math.max(...o.government_sectors.map(s => s.count), 1);
    const cards = o.branches.map(b => `<a class="ov-card" href="#/institutions?branch=${b.key}"><span class="ov-num">${b.count.toLocaleString('zh-CN')}</span><h3>${esc(b.name)}</h3><small>进入${esc(b.name)}名录 →</small></a>`).join('');
    const depths = o.depths.map(d => `<a class="ov-row" href="${levelHref(d.depth)}"><span class="ov-label">${esc(d.label)}</span><span class="ov-bar"><i style="width:${Math.round(d.count / maxDepth * 100)}%"></i></span><span class="ov-count">${d.count.toLocaleString('zh-CN')}</span></a>`).join('');
    const sectors = o.government_sectors.map(s => `<a class="ov-row" href="#/institutions?branch=government&sector=${encodeURIComponent(s.name)}"><span class="ov-label">${esc(s.name)}</span><span class="ov-bar"><i style="width:${Math.round(s.count / maxSector * 100)}%"></i></span><span class="ov-count">${s.count.toLocaleString('zh-CN')}</span></a>`).join('');
    const direct = ['party','government','parliament'].map(key => {
      const items = o.direct.filter(d => d.branch === key);
      if (!items.length) return '';
      return `<div class="ov-direct-group"><h3>${esc(branchName[key])}</h3>${items.map(d => `<a class="ov-direct" href="${orgHref(d.id)}"><span>${esc(d.name)}</span><small>直属 ${d.children} 个机构</small></a>`).join('')}</div>`;
    }).join('');
    return `<div class="wrap" id="main">
<div class="search-head ov-head">
  <div class="eyebrow">全站目录</div>
  <h1>机构概览</h1>
  <p class="lead-text">全部计数由两份机构源文档生成，与机构名录同源；每一行都可进入对应筛选结果。</p>
  <div class="ov-total"><span>${o.total.toLocaleString('zh-CN')}</span><small>个机构，党政议三系自帝国级至基层内设</small></div>
</div>
<div class="ov-cards">${cards}</div>
<section class="chapter-block"><div class="chapter-rail"><span class="chapter-number">01</span><h2>目录层级</h2><div class="eyebrow">DEPTH</div></div>
<div class="chapter-body"><div class="ov-rows">${depths}</div>
  <p class="intro-note">司局级、处级与科级合并为「司局级及以下」一档筛选；层级按目录深度计算，不等同于现实行政级别。</p></div></section>
<section class="chapter-block"><div class="chapter-rail"><span class="chapter-number">02</span><h2>政府职能分组</h2><div class="eyebrow">SECTORS</div></div>
<div class="chapter-body"><div class="ov-rows">${sectors}</div>
  <p class="intro-note">仅统计政府体系。深层机构的职能领域沿用最近一级有领域的上级，属浏览分组，不改变机构隶属；党务、议会不套用政府职能分类。</p></div></section>
<section class="chapter-block"><div class="chapter-rail"><span class="chapter-number">03</span><h2>州级机关</h2><div class="eyebrow">DIRECT</div></div>
<div class="chapter-body"><div class="ov-direct">${direct}</div></div></section>
<section class="chapter-block"><div class="chapter-rail"><span class="chapter-number">·</span><h2>资料说明</h2></div>
<div class="chapter-body"><dl class="ov-source">
  <div><dt>机构来源</dt><dd>${esc(o.source.duty)}；层级与顺序以${esc(o.source.names)}交叉校验</dd></div>
  <div><dt>资料标识</dt><dd><code>${esc(o.source.duty_digest)}</code>　<code>${esc(o.source.names_digest)}</code></dd></div>
  <div><dt>收录范围</dt><dd>党政议三系最高机关及其直属、内设机构；数量随源文档变化，不写死为常量</dd></div>
  <div><dt>未设定字段</dt><dd>地区、领导、联系方式与更新时间；页面不展示，也不补写</dd></div>
  <div><dt>校核方式</dt><dd>仓库检查重跑生成器比对输出，并校验层级、引用与计数一致；制度与专题的事实边界仍需人工审阅</dd></div>
</dl>
<p class="reading-source">统计与名录同批生成，口径见 docs/数据维护规范.md。</p>
<a class="reading-back" href="#/institutions">进入机构名录 ${arrow}</a></div></section></div>`;
  }
  function renderOverview(){
    const view = $('#view');
    document.title = '机构概览 — 天华帝国 · 国家综合门户';
    if (OV) { view.innerHTML = overviewHtml(); return; }
    view.innerHTML = `<div class="wrap view-loading" id="main" aria-busy="true"><div class="loading-mark" aria-hidden="true"></div><div class="eyebrow">OVERVIEW</div><h1>机构概览</h1><p>正在载入统计……</p></div>`;
    loadOverview()
      .then(() => { if (state.view === 'overview') render(); })
      .catch(() => {
        if (state.view !== 'overview') return;
        view.innerHTML = `<div class="wrap view-loading" id="main"><div class="eyebrow">OVERVIEW</div><h1>机构统计暂时无法加载</h1><p>请重试。</p><button type="button" class="primary" data-retry-overview>重新加载</button></div>`;
      });
  }

  /* ---------------- 视图：收藏与最近浏览 ---------------- */
  function whenLabel(at){
    const d = new Date(at);
    if (Number.isNaN(d.getTime())) return '';
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return '今天';
    if (d.toDateString() === new Date(today.getTime() - 86400000).toDateString()) return '昨天';
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  }
  function timeAttr(at){
    try { return new Date(at).toISOString(); } catch { return ''; }
  }
  function favoriteRow(id){
    const d = org(id);
    if (!d) return `<li class="fav-row is-missing"><div class="fav-main"><strong>机构已不可用</strong><small>ID「${esc(id)}」不在当前目录中，可能已改名、改隶或合并；此处不自动换成同名机构。</small></div><button type="button" class="fav-remove" data-unfav="${esc(id)}">从列表移除</button></li>`;
    return `<li class="fav-row"><div class="fav-main"><a href="${orgHref(d.id)}"><strong>${esc(d.name)}</strong></a><small>${esc(BRANCH[d.branch])} · ${esc(levelLabel(d))} · ${esc(parentName(d))}</small></div><button type="button" class="fav-remove" data-unfav="${esc(d.id)}">取消收藏</button></li>`;
  }
  function recentRow(item){
    const d = org(item.id);
    const stamp = timeAttr(item.at);
    const when = whenLabel(item.at);
    const clock = when ? `<time datetime="${esc(stamp)}">${esc(when)}</time>` : '';
    if (!d) return `<li class="fav-row is-missing"><div class="fav-main"><strong>机构已不可用</strong><small>ID「${esc(item.id)}」不在当前目录中。</small></div>${clock}</li>`;
    return `<li class="fav-row"><div class="fav-main"><a href="${orgHref(d.id)}"><strong>${esc(d.name)}</strong></a><small>${esc(BRANCH[d.branch])} · ${esc(levelLabel(d))}</small></div>${clock}</li>`;
  }
  function favoritesHtml(){
    const missing = favorites.filter(id => !org(id)).length;
    return `<div class="wrap" id="main">
<div class="search-head">
  <div class="eyebrow">收藏与最近浏览 / SAVED</div>
  <h1>收藏与最近浏览</h1>
  <p class="lead-text">记录只保存在这台设备的浏览器里，不上传、不跨设备同步；清除浏览器数据即会消失。</p>
  ${canStore ? '' : '<p class="notice">当前浏览器禁止使用本地存储（可能处于无痕模式）。下方的记录只在本次打开期间有效，关闭页面后不保留。</p>'}
</div>
<section class="chapter-block" id="fav-saved" data-fav-section="saved"><div class="chapter-rail"><span class="chapter-number">01</span><h2>收藏的机构</h2><div class="eyebrow">SAVED</div></div>
<div class="chapter-body">
  ${favorites.length ? `<ul class="fav-list">${favorites.map(favoriteRow).join('')}</ul>` : '<div class="empty fav-empty"><h3>还没有收藏的机构</h3><p>打开任一机构详情，点击「收藏此机构」，之后可以从这里直接回到该机构。</p><p><a class="text-link" href="#/institutions">进入机构名录 ' + arrow + '</a></p></div>'}
  ${missing ? `<p class="intro-note">其中 ${missing} 个机构已不在当前目录，无法打开；可逐个移除。</p>` : ''}
</div></section>
<section class="chapter-block" id="fav-recent" data-fav-section="recent"><div class="chapter-rail"><span class="chapter-number">02</span><h2>最近查看</h2><div class="eyebrow">RECENT</div></div>
<div class="chapter-body">
  ${recent.length ? `<ul class="fav-list">${recent.map(recentRow).join('')}</ul><p class="fav-actions"><button type="button" class="fav-clear" data-clear-recent>清空最近浏览</button><span class="intro-note">最多保留 ${RECENT_LIMIT} 条，按查看顺序排列。</span></p>` : '<div class="empty fav-empty"><h3>还没有查看记录</h3><p>查阅过机构详情后，这里会按顺序列出最近看过的机构。</p></div>'}
</div></section>
</div>`;
  }
  function renderFavorites(){
    const view = $('#view');
    document.title = '收藏与最近浏览 — 天华帝国 · 国家综合门户';
    if (!DIR && (favorites.length || recent.length)) {
      view.innerHTML = `<div class="wrap view-loading" id="main" aria-busy="true"><div class="loading-mark" aria-hidden="true"></div><div class="eyebrow">SAVED</div><h1>收藏与最近浏览</h1><p>正在载入机构目录……</p></div>`;
      loadDirectory()
        .then(() => { if (state.view === 'favorites') renderFavorites(); })
        .catch(() => {
          if (state.view !== 'favorites') return;
          view.innerHTML = `<div class="wrap" id="main"><div class="eyebrow">SAVED</div><h1>机构名录暂时无法加载</h1><p>请重试。</p><button type="button" class="primary" data-retry-directory>重新加载</button></div>`;
        });
      return;
    }
    view.innerHTML = favoritesHtml();
  }

  function loadColorsModule(){
    if (window.PORTAL_COLORS) return Promise.resolve(window.PORTAL_COLORS);
    if (colorsPromise) return colorsPromise;
    colorsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/colors-react.js?v=20261130d';
      script.async = true;
      script.onload = () => window.PORTAL_COLORS ? resolve(window.PORTAL_COLORS) : reject(new Error('色彩库模块未完成初始化'));
      script.onerror = () => { colorsPromise = null; reject(new Error('色彩库模块加载失败')); };
      document.head.appendChild(script);
    });
    return colorsPromise;
  }

  function resourcesHtml(){
    const data = window.PORTAL_COLORS_DATA || {};
    const colorCount = (Array.isArray(data.colors) ? data.colors : []).length.toLocaleString('zh-CN');
    const familyCount = (Array.isArray(data.families) ? data.families : []).length.toLocaleString('zh-CN');
    return `<div class="rs-hub" id="main">
  <header class="rs-hero"><div class="wrap rs-hero-grid">
    <div>
      <div class="rs-eyebrow"><span>RESOURCE REGISTRY · 资源库</span></div>
      <h1>资源库中转中心</h1>
      <p class="rs-lead">集中提供门户公开的色彩与视觉资源。选择资源后进入对应专题库。</p>
      <div class="rs-hero-meta">
        <span><b>01</b>资源总数</span>
        <span><b>${colorCount}</b>色彩记录</span>
        <span><b>${familyCount}</b>色彩分类</span>
      </div>
    </div>
    <aside class="rs-hero-note">
      <span class="rs-note-label">收录说明</span>
      <p>色彩库提供中国传统色的名称、拼音与 HEX 色值，用于界面设计参考；正式出版色卡以发布机构文本为准。</p>
      <span class="rs-status"><i aria-hidden="true"></i>色彩库已开放</span>
    </aside>
  </div></header>
  <section class="rs-registry wrap" aria-labelledby="resource-registry-title">
    <div class="rs-reg-head">
      <div>
        <div class="rs-eyebrow"><span>REGISTRY INDEX</span></div>
        <h2 id="resource-registry-title">资源目录</h2>
        <p>选择资源，进入对应专题库。</p>
      </div>
      <div class="rs-reg-count"><b>01</b><span>资源库</span></div>
    </div>
    <a class="rs-resource" href="#/resources/colors">
      <span class="rs-resource-no"><b>01</b><small>RS-01</small></span>
      <span class="rs-seal" aria-hidden="true">色</span>
      <span class="rs-resource-main">
        <span class="rs-resource-kicker">TRADITIONAL CHINESE COLORS</span>
        <strong>色彩库</strong>
        <span class="rs-resource-desc">中国传统色名称、拼音与 HEX 色值集中查阅，支持色系筛选、色名检索与色值复制。</span>
        <span class="rs-tags"><i>色名</i><i>拼音</i><i>HEX</i><i>2D 色场</i></span>
      </span>
      <span class="rs-resource-stats">
        <span><b>${colorCount}</b><small>色彩记录</small></span>
        <span><b>${familyCount}</b><small>色彩分类</small></span>
      </span>
      <span class="rs-resource-go"><b>进入色彩库</b><i aria-hidden="true">→</i></span>
    </a>
    <div class="rs-reg-tail"><span>使用说明</span><p>色名与色值用于设计参考；正式出版色卡及规范文件以发布机构文本为准。</p></div>
  </section>
</div>`;
  }

  function loadAccountStyles(){
    if (accountReactStylePromise) return accountReactStylePromise;
    accountReactStylePromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('link[data-account-react-style]');
      if (existing?.sheet) { resolve(); return; }
      const link = existing || document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'assets/account-react.css?v=20261130d';
      link.dataset.accountReactStyle = '';
      link.onload = () => resolve();
      link.onerror = () => {
        link.remove();
        accountReactStylePromise = null;
        reject(new Error('个人中心样式载入失败'));
      };
      if (!existing) document.head.appendChild(link);
    });
    return accountReactStylePromise;
  }

  function loadAccountModule(){
    const styleReady = loadAccountStyles();
    if (window.PORTAL_ACCOUNT_REACT) return styleReady.then(() => window.PORTAL_ACCOUNT_REACT);
    if (accountReactPromise) return Promise.all([accountReactPromise, styleReady]).then(([api]) => api);
    accountReactPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/account-react.js?v=20261130f';
      script.async = true;
      script.onload = () => window.PORTAL_ACCOUNT_REACT ? resolve(window.PORTAL_ACCOUNT_REACT) : reject(new Error('个人中心模块未完成初始化'));
      script.onerror = () => { accountReactPromise = null; reject(new Error('个人中心模块载入失败')); };
      document.head.appendChild(script);
    });
    return Promise.all([accountReactPromise, styleReady]).then(([api]) => api);
  }

  function unloadAccountStyles(){
    document.querySelectorAll('link[data-account-react-style]').forEach(link => link.remove());
    accountReactStylePromise = null;
  }

  /* ---------------- 渲染入口 ---------------- */
  // 三处按需数据的就绪闸门：未就绪先渲染加载态并触发下载，就绪后回到 render()。
  // 返回 false 表示本次没有渲染正文，调用方必须立刻 return。
  function loadingShell(view, eyebrow, title, copy){
    view.innerHTML = `<div class="wrap view-loading" id="main" aria-busy="true"><div class="loading-mark" aria-hidden="true"></div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${copy}</p></div>`;
  }
  function errorShell(view, title, message, retryAttr){
    view.innerHTML = `<div class="wrap" id="main"><h1>${esc(title)}</h1><p>${esc(message)}</p><button type="button" class="primary" ${retryAttr}>重新加载</button></div>`;
  }
  function lawsReadyHtml(view, eyebrow, title){
    if (window.PORTAL_LAWS) return true;
    const views = ['codex'];
    loadingShell(view, eyebrow, title, '正在载入国家法典数据……');
    ensureLawsData()
      .then(() => {
        if (!stillIn(views)) return;
        // 数据到达后整页重渲染，章节锚点与滚动位置沿用上一次的地址
        pendingPosition = true;
        render();
      })
      .catch(err => { if (stillIn(views)) errorShell(view, '国家法典库暂时无法加载', `${err.message}；请检查网络后重试。`, 'data-retry-laws'); });
    return false;
  }
  function codesReadyHtml(view){
    const ready = () => {
      const d = window.PORTAL_CODE_DATA;
      return d && Array.isArray(d.regions) && Array.isArray(d.orgs) && Array.isArray(d.coreOrgs);
    };
    if (ready()) return true;
    loadingShell(view, 'DB-04 · NATIONAL CODE REGISTRY', '代号数据库', '正在载入地区代码与机关代号……');
    ensureCodesData()
      .then(() => { if (stillIn(['codes'])) { pendingPosition = true; render(); } })
      .catch(err => { if (stillIn(['codes'])) errorShell(view, '代号数据库暂时无法加载', `${err.message}；请检查网络后重试。`, 'data-retry-codes'); });
    return false;
  }
  function databaseReadyHtml(view){
    // 中转页要算法典部数/条数与代号条数：两份并行触发，任一份失败只降级那一行统计
    const needLaws = !window.PORTAL_LAWS;
    const needCodes = !window.PORTAL_CODE_DATA;
    if (!needLaws && !needCodes) return true;
    loadingShell(view, 'NATIONAL DATA REGISTRY', '国家数据库中转中心', '正在载入法典与代号统计……');
    const jobs = [];
    if (needLaws) jobs.push(ensureLawsData().catch(err => { lawsError = err.message; }));
    if (needCodes) jobs.push(ensureCodesData().catch(err => { codesError = err.message; }));
    Promise.all(jobs).then(() => { if (stillIn(['database'])) { pendingPosition = true; render(); } });
    return false;
  }
  function renderLoading(){
    const view = $('#view');
    document.body.className = 'layout-b';
    $$('[data-nav]').forEach(a => {
      if (a.dataset.nav === 'institutions') a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    });
    view.innerHTML = `<div class="wrap view-loading" id="main" aria-busy="true"><div class="loading-mark" aria-hidden="true"></div><div class="eyebrow">NATIONAL INSTITUTIONS</div><h1>机构名录</h1><p>正在载入党政议三系机构名录……</p></div>`;
    document.title = '机构名录 — 天华帝国 · 国家综合门户';
  }
  function renderLoadError(){
    const view = $('#view');
    document.body.className = 'layout-b';
    view.innerHTML = `<div class="wrap view-loading" id="main"><div class="eyebrow">NATIONAL INSTITUTIONS</div><h1>机构名录暂时无法加载</h1><p>请重试。</p><button type="button" class="primary" data-retry-directory>重新加载</button></div>`;
    document.title = '机构名录 — 天华帝国 · 国家综合门户';
  }
  function render(){
    readingProgressCleanup();
    const view = $('#view');
    if (window.PORTAL_COLORS?.unmount) window.PORTAL_COLORS.unmount(view);
    if (window.PORTAL_ACCOUNT_REACT?.unmount) window.PORTAL_ACCOUNT_REACT.unmount(view);
    if (state.view !== 'account') unloadAccountStyles();
    const layouts = { home:'layout-a', directory:'layout-b', reading:'layout-c', leader:'layout-c', standards:'layout-c', codes:'layout-c', topics:'layout-c', search:'layout-c', overview:'layout-c', favorites:'layout-c', local:'layout-c', settings:'layout-c', login:'layout-b', register:'layout-b', account:'layout-c', 'navy-command':'layout-c', warships:'layout-c', codex:'layout-c', database:'layout-c', downloads:'layout-c', resources:'layout-c', colors:'layout-c' };
    document.body.className = layouts[state.view];
    const navKey = { home:'home', directory:'institutions', overview:'institutions', favorites:'institutions', local:'institutions', settings:'settings', database:'database', leader:'database', standards:'database', codes:'database', 'navy-command':'institutions', warships:'institutions', reading:'topics', codex:'database', topics:'topics', downloads:'downloads', resources:'resources', colors:'resources' }[state.view];
    $$('[data-nav]').forEach(a => {
      if (a.dataset.nav === navKey) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    });
    requestAnimationFrame(animateNavPill);
    if (window.PORTAL_ACCOUNT) window.PORTAL_ACCOUNT.syncChrome();
    if (state.view === 'home') { view.innerHTML = homeHtml(); document.title = '天华帝国 · 国家综合门户'; }
    else if (state.view === 'settings') { view.innerHTML = settingsHtml(); document.title = '站点设置 — 天华帝国 · 国家综合门户'; }
    else if (state.view === 'login' || state.view === 'register') {
      if (!window.PORTAL_ACCOUNT) { view.innerHTML = `<div class="wrap" id="main"><h1>账号模块未载入</h1><p>请确认 assets/account.js 已随页面加载。</p></div>`; return; }
      document.body.classList.add('auth-surface');
      view.innerHTML = window.PORTAL_ACCOUNT.html[state.view]();
      document.title = (state.view === 'login' ? '登录' : '注册') + ' — 天华帝国 · 国家综合门户';
      window.PORTAL_ACCOUNT.mount(view);
    }
    else if (state.view === 'account') {
      if (!window.PORTAL_ACCOUNT) { view.innerHTML = `<div class="wrap" id="main"><h1>账号模块未载入</h1><p>请确认 assets/account.js 已随页面加载。</p></div>`; return; }
      document.body.classList.add('account-surface');
      view.innerHTML = window.PORTAL_ACCOUNT.html.account(state.accountTab);
      document.title = '个人中心 — 天华帝国 · 国家综合门户';
      if (!window.PORTAL_ACCOUNT.isAuthed()) { window.PORTAL_ACCOUNT.mount(view); return; }
      loadAccountModule().then(api => {
        if (state.view !== 'account' || !view.contains(view.querySelector('[data-account-react-root]'))) return;
        api.mount(view, window.PORTAL_ACCOUNT.reactHost(state.accountTab));
        view.querySelector('[data-account-react-root]')?.removeAttribute('aria-busy');
      }).catch(err => {
        if (state.view !== 'account') return;
        view.innerHTML = `<div class="wrap" id="main"><h1>个人中心暂时无法载入</h1><p>${esc(err.message)}</p><button class="primary" type="button" data-retry-account-react>重新载入</button></div>`;
      });
    }
    else if (state.view === 'directory') {
      if (!DIR) {
        renderLoading();
        loadDirectory()
          .then(() => { if (state.view !== 'directory') return; if (state.org && !org(state.org)) { state.badOrg = state.org; state.org = ''; detailOpen = false; } render(); })
          .catch(err => { if (state.view === 'directory') renderLoadError(); });
        return;
      }
      if (state.org && !org(state.org)) { state.badOrg = state.org; state.org = ''; detailOpen = false; }
      if (state.parent && !org(state.parent)) state.parent = '';
      view.innerHTML = directoryHtml(); document.title = '机构名录 — 天华帝国 · 国家综合门户';
      const mobile = matchMedia('(max-width:720px)').matches;
      const tree = $('#tree-panel'), filter = $('#filter-panel');
      if (tree) tree.open = !mobile;
      if (filter) filter.open = !mobile;
      updateDirectory();
      if (state.parent) revealInTree(state.parent);
      if (state.org) revealInTree(state.org);
      if (state.org) noteVisit(state.org);
    } else if (state.view === 'database') {
      if (!window.PORTAL_DATABASE) { view.innerHTML = `<div class="wrap" id="main"><h1>数据库模块未载入</h1><p>请确认 assets/database.js 已随页面加载。</p></div>`; return; }
      if (!databaseReadyHtml(view)) return;
      view.innerHTML = window.PORTAL_DATABASE.html();
      document.title = '国家数据库中转中心 — 天华帝国 · 国家综合门户';
      window.PORTAL_DATABASE.mount(view);
    } else if (state.view === 'downloads') {
      if (!window.PORTAL_DOWNLOADS) { view.innerHTML = `<div class="wrap" id="main"><h1>下载中心模块未载入</h1><p>请确认 assets/downloads.js 已随页面加载。</p></div>`; return; }
      view.innerHTML = window.PORTAL_DOWNLOADS.html();
      document.title = '下载中心 — 天华帝国 · 国家综合门户';
      window.PORTAL_DOWNLOADS.mount(view);
    } else if (state.view === 'resources') {
      view.innerHTML = resourcesHtml();
      document.title = '资源库中转中心 — 天华帝国 · 国家综合门户';
    } else if (state.view === 'colors') {
      document.title = '色彩库 — 资源库中转中心 — 天华帝国 · 国家综合门户';
      const mountColors = () => {
        if (state.view !== 'colors' || !window.PORTAL_COLORS) return;
        view.innerHTML = window.PORTAL_COLORS.html(state.colorId);
        window.PORTAL_COLORS.mount(view, state.colorId, id => { state.colorId = id; syncUrl(false); });
      };
      if (window.PORTAL_COLORS) { mountColors(); return; }
      view.innerHTML = '<div class="wrap view-loading" id="main" aria-busy="true"><div class="loading-mark" aria-hidden="true"></div><div class="eyebrow">COLOR LAB</div><h1>色彩库</h1><p>正在构建动态色场……</p></div>';
      loadColorsModule().then(mountColors).catch(error => {
        if (state.view !== 'colors') return;
        view.innerHTML = `<div class="wrap" id="main"><h1>色彩库暂时无法加载</h1><p>${esc(error.message)}</p><button class="primary" type="button" data-retry-colors>重新加载</button></div>`;
      });
    } else if (state.view === 'codes') {
      if (!window.PORTAL_CODES) { view.innerHTML = `<div class="wrap" id="main"><h1>代号数据库模块未载入</h1><p>请确认 assets/codes.js 已随页面加载。</p></div>`; return; }
      if (!codesReadyHtml(view)) return;
      view.innerHTML = window.PORTAL_CODES.html(state.codeTab, state.codeId);
      document.title = '代号数据库 — 国家数据库 — 天华帝国 · 国家综合门户';
      window.PORTAL_CODES.mount(view, state.codeTab, state.codeId);
    } else if (state.view === 'reading') {
      const doc = DOCS.topics.find(t => t.slug === state.doc);
      if (!doc) { view.innerHTML = topicsHtml(); document.title = '专题公开 — 天华帝国 · 国家综合门户'; return; }
      view.innerHTML = readingHtml(doc);
      document.title = `${doc.title} — 天华帝国 · 国家综合门户`;
      const toc = $('.reading-toc-list');
      if (toc instanceof HTMLDetailsElement) toc.open = !matchMedia('(max-width:720px)').matches;
      setupReadingProgress(doc);
    } else if (state.view === 'codex') {
      if (!lawsReadyHtml(view, 'CODE OF LAWS', '国家法典库')) return;
      if (!state.law) {
        view.innerHTML = window.codexWorkbenchHtml ? window.codexWorkbenchHtml() : '';
        document.title = '国家法典库 — 国家数据库中转中心 — 天华帝国 · 国家综合门户';
        if (window.codexWorkbenchMount) window.codexWorkbenchMount();
      } else {
        const lawObj = (window.PORTAL_LAWS || []).find(x => x.id === state.law) || (window.PORTAL_LAWS || [])[0];
        view.innerHTML = window.codexReaderHtml ? window.codexReaderHtml(state.law) : '';
        document.title = lawObj ? `《${lawObj.name}》— 法典阅览 — 国家数据库中转中心` : '法典阅览';
        if (window.codexReaderMount) window.codexReaderMount(state.law);
      }
    } else if (state.view === 'leader') {
      const personHtml = state.person ? window.leaderPersonHtml(state.person) : '';
      if (personHtml) {
        view.innerHTML = personHtml;
        document.title = `${window.leaderPersonTitle(state.person)} — 干部资料库 — 天华帝国 · 国家综合门户`;
      } else {
        // 地址里的姓名段已失效时退回总览，不让空页面留在历史里
        state.person = '';
        view.innerHTML = window.leaderHtml();
        document.title = '干部资料库 — 天华帝国 · 国家综合门户';
      }
    } else if (state.view === 'standards') {
      view.innerHTML = window.standardsHtml();
      document.title = '国家文书及计量数据库 — 国家数据库 — 天华帝国 · 国家综合门户';
      if (window.standardsMount) window.standardsMount();
    } else if (state.view === 'search') {
      renderSearch();
    } else if (state.view === 'local') {
      renderLocal();
    } else if (state.view === 'navy-command' || state.view === 'warships') {
      const command = state.view === 'navy-command';
      if (!window.PORTAL_NAVAL.ready()) {
        view.innerHTML = window.PORTAL_NAVAL.loadingHtml(command);
        window.PORTAL_NAVAL.load()
          .then(() => { if (state.view === 'navy-command' || state.view === 'warships') render(); })
          .catch(() => {
            if (state.view === 'navy-command' || state.view === 'warships') {
              view.innerHTML = window.PORTAL_NAVAL.errorHtml(command);
              document.title = (command ? '海军总府' : '战舰档案') + ' — 天华帝国 · 国家综合门户';
            }
          });
        return;
      }
      window.PORTAL_NAVAL.setState(state.naval);
      const commandOrg = command ? org(NAVY_COMMAND_ID) : null;
      window.PORTAL_NAVAL.render(state.naval, { command, org: commandOrg ? { duty: commandOrg.duty, parentName: parentName(commandOrg) } : null });
      document.title = (command ? '海军总府' : '战舰档案') + ' — 天华帝国 · 国家综合门户';
    } else if (state.view === 'overview') {
      renderOverview();
    } else if (state.view === 'favorites') {
      renderFavorites();
    } else {
      view.innerHTML = topicsHtml(); document.title = '专题公开 — 天华帝国 · 国家综合门户';
    }
  }
  function applyRoute(navState){
    const fromState = navState || history.state || null;
    const memoKey = fromState?.key || '';
    const memoByKey = memoKey ? scrollMemo.get(memoKey) || null : null;
    const memoByHash = scrollMemo.get(location.hash || '#/') || null;
    // 条目标识记的是位置，章节锚点写在地址键上；两处互补，优先取带锚点的那份
    const fromMemo = [memoByKey, memoByHash].find(m => m && m.anchor) || memoByKey || memoByHash;
    const saved = fromState && fromState.anchor
      ? fromState
      : (fromMemo && fromMemo.anchor ? fromMemo : (fromState || fromMemo));
    const html = document.documentElement;
    const anchor = html.style.overflowAnchor;
    const behavior = html.style.scrollBehavior;
    html.style.overflowAnchor = 'none';
    html.style.scrollBehavior = 'auto';
    restoring = true;
    readRoute();
    render();
    window.scrollTo({ top:0, behavior:'auto' });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const y = restorePosition(saved);
        window.scrollTo({ top:y, behavior:'auto' });
        // 直接打开某个机构地址（不是从列表点进来）时，把详情标题带到视野，但不抢焦点
        if (!fromState && state.view === 'directory' && state.org && detailOpen && !pendingFocus) revealDetailTitle(false);
        html.style.overflowAnchor = anchor;
        html.style.scrollBehavior = behavior;
        restoring = false;
        window.dispatchEvent(new CustomEvent('portal:route-settled'));
        if (filterPending) { filterPending = false; syncUrl(false); }
        if (pendingFocus) { const target = pendingFocus; pendingFocus = null; focusTarget(target); }
        if (state.view === 'reading' && saved?.anchor?.startsWith('sec:')) {
          document.querySelector(`#${CSS.escape(saved.anchor.slice(4))} h2`)?.focus({ preventScroll: true });
        }
        try { history.replaceState({ scroll:y, anchor: saved?.anchor || '', offset: saved?.offset || 0, key: history.state?.key || newEntryKey() }, '', location.href); } catch {}
      });
    });
  }

  /* ---------------- 详情：可见区域、焦点与返回 ---------------- */
  // 三种档位各有自己的详情容器：≤720 用内联区，721–960 用列表下方的详情，≥961 用右栏。
  // 判定以实际可见为准，不能只看节点是否存在——中间档的内联节点存在但隐藏。
  function isShown(el){
    if (!el || el.hidden) return false;
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
  }
  function visibleDetail(){
    for (const id of ['#inline-detail', '#inspector']) {
      const el = $(id);
      if (isShown(el)) return el;
    }
    return null;
  }
  function focusTarget(target){
    if (target && target.startsWith('org:')) {
      const id = CSS.escape(target.slice(4));
      const row = document.querySelector(`#org-list .org-row[data-org="${id}"]`);
      if (row) { row.focus({ preventScroll: true }); return; }
    }
    const host = visibleDetail();
    const title = host ? host.querySelector('h2, h3') : null;
    if (title) { title.focus({ preventScroll: true }); return; }
    $('#directory .query-input')?.focus({ preventScroll: true });
  }
  function detailTitle(){
    const host = visibleDetail();
    return host ? host.querySelector('h2') : null;
  }
  function revealDetailTitle(focus){
    const host = visibleDetail();
    if (!host) return;
    const title = host.querySelector('h2');
    // 滚到返回条而不是标题本身：让「返回列表」留在视野顶端，标题紧跟其下
    const bar = host.querySelector('.inline-detail-bar, .detail-back-bar');
    const anchorEl = bar || title;
    if (!anchorEl) return;
    // 全局开了平滑滚动，跨档重排时会把位置甩开，这里临时改回即时滚动
    const html = document.documentElement;
    const behavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    anchorEl.scrollIntoView({ block: 'start' });
    html.style.scrollBehavior = behavior;
    if (focus && title) title.focus({ preventScroll: true });
  }
  // 折叠或分屏改变档位后，原焦点控件可能已不可见，交给当前可见的标题
  function moveFocusIfLost(){
    const active = document.activeElement;
    const lost = !active || active === document.body || !active.getClientRects().length;
    if (!lost) return;
    const title = detailTitle();
    if (title) title.focus({ preventScroll: true });
  }
  // 列表地址去掉机构段：返回列表要回到筛选结果本身，而不是停在某个机构上
  function listHash(){
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.branch !== 'all') p.set('branch', state.branch);
    if (state.sector !== '全部领域') p.set('sector', state.sector);
    if (state.level !== 'all') p.set('level', state.level);
    if (state.parent) p.set('parent', state.parent);
    if (state.page > 1) p.set('page', String(state.page));
    if (state.size !== 25) p.set('size', String(state.size));
    if (state.compare.length) p.set('compare', state.compare.join(','));
    return '#/institutions' + (p.size ? '?' + p.toString() : '');
  }
  function recordOrigin(orgId){
    if (listOrigin || state.view !== 'directory') return;
    const here = positionOf();
    listOrigin = {
      hash: listHash(),
      org: orgId,
      scroll: here.scroll,
      anchor: here.anchor || 'org:' + orgId,
      offset: here.offset,
    };
  }
  function backToList(){
    const origin = listOrigin;
    listOrigin = null;
    detailOpen = false;
    state.org = ''; state.badOrg = ''; state.missing = '';
    if (origin && origin.hash.startsWith('#/institutions')) {
      pendingFocus = 'org:' + origin.org;
      try {
        history.pushState({ scroll: origin.scroll || 0, anchor: origin.anchor, offset: origin.offset, key: newEntryKey() }, '', origin.hash);
      } catch { location.hash = origin.hash; return; }
      applyRoute(history.state);
      return;
    }
    updateDetail();
    syncUrl(true);
  }

  /* ---------------- 交互 ---------------- */
  function selectOrg(id, scroll, { fromRow = false } = {}){
    if (!org(id)) return;
    if (id === NAVY_COMMAND_ID) { location.hash = '#/navy-command'; return; }
    if (fromRow) recordOrigin(id);
    state.org = id;
    state.badOrg = '';
    state.missing = '';
    detailOpen = true;
    if (state.view === 'directory') revealInTree(id);
    updateDetail();
    syncUrl(true);
    // ≤960px 详情在列表之外，打开后把标题带进视野并取得焦点。
    // ≥961px 两侧并列，列表不跟着跳；但点靠下的行时页面已滚过，右栏不吸附，
    // 标题会跟着滚出视口——短屏上校正一次，只滚动不抢焦点。
    if (scroll) {
      if (innerWidth <= 960) revealDetailTitle(true);
      else {
        const title = detailTitle();
        const rect = title && title.getBoundingClientRect();
        if (rect && (rect.top < 0 || rect.bottom > innerHeight)) revealDetailTitle(false);
      }
    }
  }
  function reset(){
    Object.assign(state, { branch:'all', sector:'全部领域', level:'all', q:'', page:1, parent:'', badOrg:'', missing:'' });
    $$('.query-input').forEach(i => i.value = '');
    updateDirectory(false, true);
  }
  document.addEventListener('click', e => {
    const confirmed = e.target.closest('[data-org],[data-compare],[data-compare-remove],[data-compare-clear],[data-branch],[data-sector],[data-level],[data-page],[data-tree-parent],[data-clear-org],[data-search-type]');
    const link = e.target.closest('a[href^="#/"]');
    if (confirmed || link) scrollMemo.set(location.hash, positionOf());
    const skip = e.target.closest('[data-skip-content]');
    if (skip) {
      e.preventDefault();
      const main = $('#view');
      main?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start' });
      main?.focus({ preventScroll:true });
      return;
    }
    const themeBtn = e.target.closest('[data-theme-button]');
    if (themeBtn) { applyTheme(themeBtn.dataset.themeButton); return; }
    const anchorBtn = e.target.closest('[data-anchor]');
    if (anchorBtn) {
      e.preventDefault();
      const chapter = document.getElementById(anchorBtn.dataset.anchor);
      const heading = chapter?.querySelector('h2');
      const toc = anchorBtn.closest('.reading-toc')?.querySelector('.reading-toc-list');
      if (toc instanceof HTMLDetailsElement && matchMedia('(max-width:720px)').matches) toc.open = false;
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      chapter?.scrollIntoView({ behavior, block:'start' });
      heading?.focus({ preventScroll:true });
      return;
    }
    const tocReturn = e.target.closest('[data-reading-toc]');
    if (tocReturn) {
      e.preventDefault();
      const toc = $('#reading-toc');
      const heading = toc?.querySelector('h2, summary');
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      toc?.scrollIntoView({ behavior, block:'start' });
      if (toc) {
        if (heading instanceof HTMLDetailsElement || heading?.tagName === 'SUMMARY') {
          const details = heading.tagName === 'SUMMARY' ? heading.parentElement : heading;
          if (details instanceof HTMLDetailsElement) details.open = true;
        }
        toc.setAttribute('tabindex','-1');
        requestAnimationFrame(() => toc.focus({ preventScroll:true }));
      }
      return;
    }
    const retry = e.target.closest('[data-retry-directory]');
    if (retry) {
      dirPromise = null; dirError = '';
      if (state.view === 'search') { updateSearchResults(); ensureSearchData(); } else render();
      return;
    }
    const retryOv = e.target.closest('[data-retry-overview]');
    if (retryOv) { ovPromise = null; OV = null; render(); return; }
    const retryColors = e.target.closest('[data-retry-colors]');
    if (retryColors) { colorsPromise = null; render(); return; }
    const retryAccountReact = e.target.closest('[data-retry-account-react]');
    if (retryAccountReact) { accountReactPromise = null; unloadAccountStyles(); render(); return; }
    const retryLocal = e.target.closest('[data-retry-local]');
    if (retryLocal) {
      localPromise = null; LOCAL = null; localError = '';
      if (state.view === 'search') { updateSearchResults(); ensureSearchData(); } else render();
      return;
    }
    const retryWarships = e.target.closest('[data-retry-warships]');
    if (retryWarships) {
      navalSearchError = '';
      if (state.view === 'search') { updateSearchResults(); ensureSearchData(); } else render();
      return;
    }
    const retryLaws = e.target.closest('[data-retry-laws]');
    if (retryLaws) { lawsPromise = null; lawsError = ''; render(); return; }
    const retryCodes = e.target.closest('[data-retry-codes]');
    if (retryCodes) { codesPromise = null; codesError = ''; render(); return; }

    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.settingsTarget) {
      selectSettingsTab(btn);
      return;
    }
    if (btn.hasAttribute('data-tip-toggle')) {
      const tipsBar = btn.closest('[data-tips]');
      if (!tipsBar) return;
      const paused = tipsBar.dataset.paused !== 'true';
      tipsBar.dataset.paused = String(paused);
      btn.setAttribute('aria-pressed', String(paused));
      btn.setAttribute('aria-label', paused ? '继续提示滚动' : '暂停提示滚动');
      const label = btn.querySelector('[data-tip-toggle-label]');
      if (label) label.textContent = paused ? '继续' : '暂停';
      return;
    }
    if (btn.dataset.unitFilter) {
      const [key, value] = btn.dataset.unitFilter.split(':');
      if (key === 'branch') state.unitBranch = value; else state.unitKind = value;
      applyLocalFilter();
      return;
    }
    if (btn.dataset.drop) {
      const at = $$('#active-scope [data-drop]').indexOf(btn);
      dropCondition(btn.dataset.drop);
      scopeFocus = at >= 0 ? at : 0;
      updateDirectory(false, true);
      return;
    }
    if (btn.dataset.fav) { toggleFavorite(btn.dataset.fav); return; }
    if (btn.dataset.unfav) { toggleFavorite(btn.dataset.unfav); return; }
    if (btn.dataset.compare) { toggleCompare(btn.dataset.compare); return; }
    if (btn.hasAttribute('data-compare-remove')) { removeCompared(btn.dataset.compareRemove); return; }
    if (btn.hasAttribute('data-compare-clear')) {
      state.compare = [];
      state.compareNotice = '';
      updateComparison();
      syncUrl(true);
      document.querySelector('#org-list [data-compare]')?.focus({ preventScroll:true });
      return;
    }
    if (btn.hasAttribute('data-clear-recent')) {
      clearRecent();
      updateSettingsPrivacyCounts();
      const status = $('#privacy-status'); if (status) status.textContent = '最近浏览已清空。';
      return;
    }
    if (btn.hasAttribute('data-clear-favorites')) {
      clearFavorites();
      updateSettingsPrivacyCounts();
      const status = $('#privacy-status'); if (status) status.textContent = '收藏已清空。';
      return;
    }
    if (btn.hasAttribute('data-clear-search')) {
      removeStored('tiangong.portal.searchRecent');
      const status = $('#privacy-status'); if (status) status.textContent = '检索记录已清空。';
      return;
    }
    if (btn.hasAttribute('data-clear-theme')) {
      removeStored('tiangong.portal.theme');
      applyTheme(T[0].id, false);
      const status = $('#privacy-status'); if (status) status.textContent = '已恢复默认配色，并清除已保存的主题偏好。';
      return;
    }
    if (btn.dataset.searchType) { state.searchType = btn.dataset.searchType; syncUrl(true); updateSearchResults(); ensureSearchData(); return; }
    if (btn.hasAttribute('data-reset-search')) {
      state.q = '';
      $$('.query-input').forEach(i => i.value = '');
      syncUrl(true);
      if (state.view === 'search') updateSearchResults(); else updateDirectory(false, true);
      return;
    }
    if (btn.dataset.treeToggle) {
      const id = btn.dataset.treeToggle;
      if (treeOpen.has(id)) treeOpen.delete(id); else treeOpen.add(id);
      updateTree();
      return;
    }
    if (btn.hasAttribute('data-locate')) { if (state.org) revealInTree(state.org, { locate: true }); return; }
    if (btn.hasAttribute('data-clear-org')) { backToList(); return; }
    if (btn.dataset.org) { selectOrg(btn.dataset.org, true, { fromRow: btn.classList.contains('org-row') }); return; }
    if (btn.dataset.branch) { state.branch = btn.dataset.branch; state.parent=''; state.sector='全部领域'; state.level='all'; state.page=1; state.badOrg=''; state.missing=''; updateDirectory(false, true); return; }
    if (btn.dataset.treeParent) {
      const d = org(btn.dataset.treeParent);
      if (d) {
        state.parent = d.id; state.branch = d.branch; state.q = ''; state.sector = '全部领域'; state.level = 'all'; state.page = 1; state.badOrg = ''; state.missing = '';
        $$('.query-input').forEach(i => i.value = '');
        treeOpen.add(d.id);
        updateDirectory(true, false);
        selectOrg(d.id, false);
      }
      return;
    }
    if (btn.dataset.sector) { state.sector = btn.dataset.sector; state.page=1; state.badOrg=''; state.missing=''; updateDirectory(false, true); return; }
    if (btn.dataset.level) { state.level = btn.dataset.level; state.page=1; state.badOrg=''; state.missing=''; updateDirectory(false, true); return; }
    if (state.view === 'directory' && btn.dataset.page && !btn.disabled) { state.page = Number(btn.dataset.page); updateDirectory(true, true); $('#directory')?.scrollIntoView({ behavior:'smooth', block:'start' }); return; }
    if (btn.hasAttribute('data-reset')) { scopeFocus = 0; reset(); return; }
  });
  document.addEventListener('keydown', e => {
    const tab = e.target.closest('[data-settings-target][role="tab"]');
    if (!tab) return;
    const tabs = $$('[data-settings-target][role="tab"]');
    const index = tabs.indexOf(tab);
    let next = index;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else return;
    e.preventDefault();
    selectSettingsTab(tabs[next], true);
  });
  document.addEventListener('submit', e => {
    const form = e.target.closest('[data-search-form]'); if (!form) return;
    e.preventDefault();
    const value = form.querySelector('input').value;
    const kind = form.dataset.searchForm;
    const hint = form.parentElement?.querySelector('[data-form-hint]');
    if (!value.trim()) {
      if (hint) hint.hidden = false;
      form.querySelector('input').focus();
      return;
    }
    if (hint) hint.hidden = true;
    if (kind === 'home') { location.hash = '#/search?q=' + encodeURIComponent(value); return; }
    if (kind === 'global') { state.q = value; syncUrl(true); updateSearchResults(); ensureSearchData(); return; }
    state.q = value; state.page = 1; updateDirectory(false, true);
  });
  document.addEventListener('input', e => {
    // 地方名录只筛当前这一层的名称，不发请求、不写地址
    if (e.target.matches('[data-local-filter]')) {
      state.localQ = e.target.value;
      applyLocalFilter();
      syncUrl(false);
      return;
    }
    if (!e.target.matches('.query-input')) return;
    const hint = e.target.closest('.searchbox')?.parentElement?.querySelector('[data-form-hint]');
    if (hint) hint.hidden = true;
    if (state.view === 'search') { state.q = e.target.value; syncUrl(false); updateSearchResults(); ensureSearchData(); return; }
    if (state.view !== 'directory') return;
    state.q = e.target.value; state.page = 1; updateDirectory(false);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'page-size') { state.size = Number(e.target.value); state.page = 1; updateDirectory(true, true); }
  });
  const mq = matchMedia('(max-width:720px)');
  mq.addEventListener('change', ev => {
    if (state.view !== 'directory') return;
    const tree = $('#tree-panel'), filter = $('#filter-panel');
    if (tree) tree.open = !ev.matches;
    if (filter) filter.open = !ev.matches;
    updateDetail();
    if (detailOpen && state.org) revealDetailTitle(false); else moveFocusIfLost();
  });
  // 折叠与分屏会跨过 960px：详情从右栏换到列表下方，再折回时又换回右栏
  const mqWide = matchMedia('(max-width:960px)');
  mqWide.addEventListener('change', () => {
    if (state.view !== 'directory') return;
    updateDetail();
    if (detailOpen && state.org) revealDetailTitle(false); else moveFocusIfLost();
  });
  matchMedia('(max-width:720px)').addEventListener('change', ev => {
    if (state.view !== 'reading') return;
    const toc = $('.reading-toc-list');
    if (toc instanceof HTMLDetailsElement) toc.open = !ev.matches;
  });
  let routeTick = 0;
  let navState = null;
  function onRouteChange(state){
    if (state) navState = state;
    const tick = ++routeTick;
    requestAnimationFrame(() => {
      if (tick !== routeTick) return;
      const pending = navState;
      navState = null;
      applyRoute(pending);
    });
  }
  let popstateAt = 0;
  window.addEventListener('popstate', e => {
    popstateAt = Date.now();
    onRouteChange(e.state);
  });
  window.addEventListener('hashchange', () => {
    if (Date.now() - popstateAt < 250) return;
    onRouteChange(null);
  });
  let scrollTick = 0;
  window.addEventListener('scroll', () => {
    if (restoring) return;
    if (scrollTick) return;
    scrollTick = requestAnimationFrame(() => {
      scrollTick = 0;
      const key = history.state?.key || location.hash || '#/';
      const known = scrollMemo.get(key);
      scrollMemo.set(key, { scroll: window.scrollY, anchor: known?.anchor || '', offset: known?.offset || 0 });
    });
  }, { passive:true });
  /* 第五主题的浮岛刊头在滚动后收拢：只写一个标记，样式由 graphite.css 门控消费 */
  let scrolledState = false;
  const syncScrolledState = () => {
    const on = window.scrollY > 24;
    if (on === scrolledState) return;
    scrolledState = on;
    document.documentElement.dataset.scrolled = on ? 'on' : 'off';
  };
  window.addEventListener('scroll', syncScrolledState, { passive:true });
  syncScrolledState();

  /* 刊头时刻：整分对齐刷新，别用 1s 轮询吵醒主线程 */
  const clockEl = $('[data-clock]');
  if (clockEl) {
    const weekday = ['周日','周一','周二','周三','周四','周五','周六'];
    const writeClock = () => {
      const now = new Date();
      clockEl.textContent = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
      clockEl.title = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日 ' + weekday[now.getDay()];
      clockEl.setAttribute('datetime', now.toISOString().slice(0,16));
    };
    const scheduleClock = () => {
      writeClock();
      setTimeout(scheduleClock, (60 - new Date().getSeconds()) * 1000 + 80);
    };
    scheduleClock();
  }

  /* 导航文字块量宽：收起态宽度为 0 时用 Range 取文字真实宽度，展开时按它长开 */
  const navLabels = $$('.main-nav .nav-label, .pill-entry .nav-label');
  const sizeNavLabels = () => {
    navLabels.forEach((label) => {
      /* 按当前页的高亮字重（600）量，避免切换页面时展开宽度差一两个像素 */
      const own = label.style.fontWeight;
      label.style.fontWeight = '600';
      const range = document.createRange();
      range.selectNodeContents(label);
      const w = Math.ceil(range.getBoundingClientRect().width) || label.scrollWidth;
      label.style.fontWeight = own;
      if (w) label.style.setProperty('--w', w + 'px');
    });
  };
  if (navLabels.length) {
    sizeNavLabels();
    if (document.fonts?.ready) document.fonts.ready.then(sizeNavLabels);
    let sizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(sizeTimer);
      sizeTimer = setTimeout(sizeNavLabels, 160);
    }, { passive:true });
  }

  const mainNav = $('.main-nav');
  const navPill = $('.nav-active-pill');
  let navPillFrame = 0;
  let navPillInitializing = false;
  const navPillRect = () => ({
    x: parseFloat(navPill.style.getPropertyValue('--nav-pill-x')) || 0,
    y: parseFloat(navPill.style.getPropertyValue('--nav-pill-y')) || 0,
    width: parseFloat(navPill.style.getPropertyValue('--nav-pill-w')) || 0,
    height: parseFloat(navPill.style.getPropertyValue('--nav-pill-h')) || 0,
  });
  const measureNavPill = () => {
    const active = mainNav.querySelector('a[aria-current="page"]');
    return active ? { x:active.offsetLeft, y:active.offsetTop, width:active.offsetWidth, height:active.offsetHeight } : null;
  };
  const applyNavPill = rect => {
    navPill.style.setProperty('--nav-pill-x', `${rect.x}px`);
    navPill.style.setProperty('--nav-pill-y', `${rect.y}px`);
    navPill.style.setProperty('--nav-pill-w', `${rect.width}px`);
    navPill.style.setProperty('--nav-pill-h', `${rect.height}px`);
  };
  function positionNavPill(){
    if (!mainNav || !navPill) return;
    const rect = measureNavPill();
    if (!rect) { navPill.classList.remove('is-ready'); return; }
    applyNavPill(rect);
    if (!navPill.classList.contains('is-ready') && !navPillInitializing) {
      navPillInitializing = true;
      trackNavPill(460, () => {
        positionNavPill();
        navPill.classList.add('is-ready');
        navPillInitializing = false;
      });
    }
  }
  function animateNavPill(){
    if (!mainNav || !navPill || navPillInitializing) return;
    cancelAnimationFrame(navPillFrame);
    navPillFrame = 0;
    navPill.classList.remove('is-tracking');
    const target = measureNavPill();
    if (!target) { positionNavPill(); return; }
    const start = navPillRect();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !navPill.classList.contains('is-ready') || !start.width) {
      positionNavPill();
      return;
    }
    navPill.classList.add('is-tracking');
    const started = performance.now();
    const tick = now => {
      const currentTarget = measureNavPill() || target;
      const progress = Math.min(1, (now - started) / 460);
      const eased = 1 - Math.pow(1 - progress, 4);
      applyNavPill({
        x:start.x + (currentTarget.x - start.x) * eased,
        y:start.y + (currentTarget.y - start.y) * eased,
        width:start.width + (currentTarget.width - start.width) * eased,
        height:start.height + (currentTarget.height - start.height) * eased,
      });
      if (progress < 1) navPillFrame = requestAnimationFrame(tick);
      else { applyNavPill(currentTarget); navPill.classList.remove('is-tracking'); navPillFrame = 0; }
    };
    navPillFrame = requestAnimationFrame(tick);
  }
  function trackNavPill(duration = 460, onComplete){
    if (!mainNav || !navPill || (navPillInitializing && !onComplete)) return;
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration;
    cancelAnimationFrame(navPillFrame);
    navPill.classList.add('is-tracking');
    const start = performance.now();
    const tick = now => {
      positionNavPill();
      if (now - start < ms) navPillFrame = requestAnimationFrame(tick);
      else {
        navPill.classList.remove('is-tracking');
        navPillFrame = 0;
        onComplete?.();
      }
    };
    navPillFrame = requestAnimationFrame(tick);
  }
  if (mainNav && navPill) {
    positionNavPill();
    const pill = mainNav.closest('.pill');
    pill?.addEventListener('pointerenter', () => trackNavPill());
    pill?.addEventListener('pointerleave', () => trackNavPill());
    pill?.addEventListener('focusin', () => trackNavPill());
    pill?.addEventListener('focusout', () => trackNavPill());
    window.addEventListener('resize', () => trackNavPill(0), { passive:true });
    if (document.fonts?.ready) document.fonts.ready.then(() => trackNavPill(0));
  }

  /* 首页搜索框的联想下拉：本机机构与栏目做即时猜测，行为对齐浏览器地址栏 */
  const SUG_RECENT_KEY = 'tiangong.portal.searchRecent';
  const SUG_PAGES = [
    ['机构名录', '#/institutions', '党政议三系机构与职责'],
    ['机构概览', '#/overview', '数量、分支与部门分布'],
    ['国家文书及计量数据库', '#/database/standards', '文书格式 · 计量 · 历法 · 符号'],
    ['代号数据库', '#/database/codes', '地区代码 · 机关代号 · 核心机关'],
    ['国家数据库', '#/database', '法典、干部、文书计量与代号四库入口'],
    ['干部资料库', '#/database/leaders', '干部履历与各机关首长'],
    ['专题公开', '#/topics', '专题文章与关联机构'],
    ['地方政府', '#/local-government', '各州区划与地方机构'],
    ['收藏与最近', '#/favorites', '收藏的机构与最近浏览'],
    ['设置', '#/settings', '主题与显示偏好']
  ];
  const SUG_ICON = {
    search: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.9" cy="6.9" r="4.3"/><path d="M10.1 10.1 13.6 13.6"/></svg>',
    org: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="6.2" y="2" width="3.6" height="3.2" rx=".9"/><rect x="2" y="10.6" width="3.6" height="3.2" rx=".9"/><rect x="10.4" y="10.6" width="3.6" height="3.2" rx=".9"/><path d="M8 5.2v2.6M3.8 10.6V7.8h8.4v2.8"/></svg>',
    page: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8h8.2M8.4 4.4 12 8l-3.6 3.6"/></svg>'
  };
  function setupSearchSuggest() {
    const enabled = () => document.documentElement.getAttribute('data-theme') === '05-graphite';
    const boxOf = el => (el && el.closest ? el.closest('[data-search-form="home"]') : null);
    const ORGS = (window.PORTAL_DATA || []).map(o => ({
      id: o.id,
      label: o.name,
      short: o.short || o.abbr || '',
      note: [o.type, o.sector].filter(Boolean).join(' · ') || '机构'
    }));
    const readRecent = () => {
      try {
        const v = JSON.parse(localStorage.getItem(SUG_RECENT_KEY) || '[]');
        return Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()).slice(0, 5) : [];
      } catch (err) { return []; }
    };
    const pushRecent = q => {
      try {
        const list = [q].concat(readRecent().filter(x => x !== q)).slice(0, 6);
        localStorage.setItem(SUG_RECENT_KEY, JSON.stringify(list));
      } catch (err) { /* 隐私模式或存储受限时静默 */ }
    };
    let layer = null, anchor = null, rows = [], active = -1, opened = false, hideTimer = 0;

    const ensureLayer = () => {
      if (layer) return layer;
      layer = document.createElement('div');
      layer.className = 'search-sug';
      layer.id = 'search-sug-layer';
      layer.setAttribute('role', 'listbox');
      layer.setAttribute('aria-label', '搜索建议');
      layer.hidden = true;
      layer.addEventListener('mousedown', e => e.preventDefault());
      layer.addEventListener('mousemove', e => {
        const row = e.target.closest && e.target.closest('.sug-row');
        if (!row) return;
        const i = Number(row.dataset.i);
        if (i !== active) { active = i; paintActive(); }
      });
      layer.addEventListener('click', e => {
        const row = e.target.closest && e.target.closest('.sug-row');
        if (row) run(Number(row.dataset.i));
      });
      document.body.appendChild(layer);
      return layer;
    };
    const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const mark = (text, q) => {
      const raw = String(text), needle = (q || '').trim();
      const at = needle ? raw.toLowerCase().indexOf(needle.toLowerCase()) : -1;
      if (at < 0) return escape(raw);
      return escape(raw.slice(0, at)) + '<mark>' + escape(raw.slice(at, at + needle.length)) + '</mark>' + escape(raw.slice(at + needle.length));
    };
    const build = q => {
      const needle = q.trim();
      if (!needle) {
        const list = readRecent().map(t => ({ kind: 'search', label: t, note: '最近搜索' }));
        SUG_PAGES.slice(0, 5).forEach(([t, href, note]) => list.push({ kind: 'page', label: t, href, note }));
        return list;
      }
      const lower = needle.toLowerCase();
      const score = text => {
        const i = (text || '').toLowerCase().indexOf(lower);
        return i < 0 ? -1 : (i === 0 ? 0 : 1);
      };
      const hits = [];
      ORGS.forEach(o => {
        /* 全称命中优先，简称只作兜底；否则「议会」会把议会常委会排到议会前面 */
        const byName = score(o.label);
        const byShort = score(o.short);
        if (byName < 0 && byShort < 0) return;
        hits.push({
          kind: 'org',
          id: o.id,
          label: o.label,
          note: o.note,
          rank: byName >= 0 ? byName : byShort + 1,
          tail: o.label.endsWith(needle) ? 0 : 1,
          len: o.label.length
        });
      });
      hits.sort((a, b) => a.rank - b.rank || a.tail - b.tail || a.len - b.len);
      const list = [{ kind: 'search', label: needle, note: '全站搜索' }].concat(hits.slice(0, 6));
      SUG_PAGES.forEach(([t, href, note]) => {
        if (t.indexOf(needle) >= 0) list.push({ kind: 'page', label: t, href, note });
      });
      return list.slice(0, 8);
    };
    const boxRect = () => {
      const box = (anchor && anchor.closest('.searchbox')) || anchor;
      return box.getBoundingClientRect();
    };
    const place = () => {
      if (!anchor || !layer) return;
      const r = boxRect();
      layer.style.left = Math.round(r.left) + 'px';
      layer.style.width = Math.round(r.width) + 'px';
      layer.style.top = Math.round(r.bottom + 8) + 'px';
    };
    const show = () => {
      const el = ensureLayer();
      el.hidden = false;
      place();
      const r = boxRect();
      const h = el.offsetHeight;
      const flip = r.bottom + 8 + h > window.innerHeight - 12 && r.top - 8 - h > 12;
      el.classList.toggle('is-up', flip);
      el.style.top = Math.round(flip ? r.top - 8 - h : r.bottom + 8) + 'px';
      opened = true;
      anchor.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => { if (opened && layer) layer.classList.add('is-open'); });
    };
    const close = () => {
      if (!layer || layer.hidden) return;
      opened = false;
      active = -1;
      layer.classList.remove('is-open');
      if (anchor) {
        anchor.setAttribute('aria-expanded', 'false');
        anchor.removeAttribute('aria-activedescendant');
      }
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { if (!opened && layer) layer.hidden = true; }, 180);
    };
    const render = q => {
      if (!enabled() || !anchor) return;
      rows = build(q);
      if (!rows.length) { close(); return; }
      const el = ensureLayer();
      active = -1;
      el.innerHTML = rows.map((r, i) =>
        '<div class="sug-row" role="option" id="sug-opt-' + i + '" data-i="' + i + '" data-kind="' + r.kind + '" aria-selected="false" style="--i:' + i + '">' +
          '<span class="sug-ico">' + (SUG_ICON[r.kind] || SUG_ICON.page) + '</span>' +
          '<span class="sug-main"><b>' + mark(r.label, r.kind === 'search' ? '' : q) + '</b><small>' + escape(r.note || '') + '</small></span>' +
          '<span class="sug-kind">' + (r.kind === 'org' ? '机构' : r.kind === 'page' ? '页面' : '搜索') + '</span>' +
        '</div>'
      ).join('') + '<div class="sug-foot">↑↓ 选择 · ENTER 打开 · ESC 关闭</div>';
      if (opened) { place(); } else { show(); }
    };
    const paintActive = () => {
      if (!layer) return;
      const nodes = layer.querySelectorAll('.sug-row');
      nodes.forEach((node, i) => {
        node.classList.toggle('is-active', i === active);
        node.setAttribute('aria-selected', String(i === active));
      });
      const cur = layer.querySelector('.sug-row.is-active');
      if (cur && anchor) anchor.setAttribute('aria-activedescendant', cur.id);
      else if (anchor) anchor.removeAttribute('aria-activedescendant');
      if (cur) cur.scrollIntoView({ block: 'nearest' });
    };
    const run = i => {
      const row = rows[i];
      if (!row) return;
      const input = anchor;
      close();
      if (row.kind === 'org') { location.hash = orgHref(row.id); return; }
      if (row.kind === 'page') { location.hash = row.href; return; }
      if (!input) return;
      input.value = row.label;
      pushRecent(row.label);
      const form = input.closest('[data-search-form="home"]');
      if (!form) return;
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    };

    document.addEventListener('focusin', e => {
      if (!enabled()) return;
      const input = e.target;
      if (!input.classList || !input.classList.contains('query-input') || !boxOf(input)) return;
      anchor = input;
      anchor.setAttribute('aria-expanded', 'false');
      render(input.value);
    });
    document.addEventListener('input', e => {
      if (!enabled()) return;
      const input = e.target;
      if (!input.classList || !input.classList.contains('query-input') || !boxOf(input)) return;
      anchor = input;
      render(input.value);
    });
    document.addEventListener('focusout', e => {
      if (!boxOf(e.target)) return;
      const next = e.relatedTarget;
      if (next && layer && layer.contains(next)) return;
      setTimeout(close, 80);
    });
    document.addEventListener('pointerdown', e => {
      if (!layer || layer.hidden) return;
      if (layer.contains(e.target) || boxOf(e.target)) return;
      close();
    });
    document.addEventListener('keydown', e => {
      if (!opened || !anchor || !boxOf(e.target)) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!rows.length) return;
        e.preventDefault();
        active = e.key === 'ArrowDown' ? (active + 1) % rows.length : (active <= 0 ? rows.length - 1 : active - 1);
        paintActive();
        return;
      }
      if (e.key === 'Enter') {
        if (active >= 0) { e.preventDefault(); e.stopPropagation(); run(active); }
        return;
      }
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') close();
    });
    document.addEventListener('submit', e => {
      const form = e.target.closest && e.target.closest('[data-search-form="home"]');
      if (!form) return;
      const v = (form.querySelector('input').value || '').trim();
      if (v) pushRecent(v);
      close();
    });
    window.addEventListener('scroll', () => { if (opened) place(); }, { passive: true, capture: true });
    window.addEventListener('resize', () => { if (opened) place(); }, { passive: true });
    window.addEventListener('hashchange', close);
  }

  /* 浮岛里的搜索入口：回到首页并聚焦首屏搜索框，不新增第二套检索逻辑 */
  const pillSearch = $('[data-pill-search]');
  if (pillSearch) {
    pillSearch.addEventListener('click', () => {
      const focusHeroSearch = () => {
        const input = $('[data-search-form="home"] .query-input');
        if (input) { input.focus({ preventScroll:true }); input.select?.(); }
      };
      if (state.view === 'home') {
        window.scrollTo({ top:0, behavior:'smooth' });
        focusHeroSearch();
      } else {
        window.scrollTo({ top:0 });
        location.hash = '#/';
        setTimeout(focusHeroSearch, 90);
      }
    });
  }
  setupSearchSuggest();

  /* 海军档案：路由解析与渲染都在 naval.js，这里只把 URL 同步函数交给它 */
  if (window.PORTAL_NAVAL) window.PORTAL_NAVAL.connect(syncUrl);
  /* 账号层：换会话、清数据后要求整页重排时回到这里 */
  if (window.PORTAL_ACCOUNT) {
    window.PORTAL_ACCOUNT.refresh = () => applyRoute();
  }
  applyTheme(store.get('tiangong.portal.theme') || T[0].id);
  applyRoute();
})();
