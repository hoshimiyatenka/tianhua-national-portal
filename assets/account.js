/* 天华帝国 · 国家综合门户 —— 账号层
   路由：#/login、#/register、#/account（可带 /profile 等段）
   只做本机静态演示：登录态、注册账号与账户类别存 localStorage，不连服务器。 */
(() => {
  'use strict';

  const SESSION_KEY = 'tiangong.portal.account.session';
  const ACCOUNTS_KEY = 'tiangong.portal.account.accounts';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

  /* ---------------- 角色上下文（对齐《门户用户角色与权限划分》） ---------------- */
  const ROLES = {
    citizen: {
      key:'citizen', code:'甲-02', name:'本国公民', short:'公民',
      person:'沈砚清', no:'TH-2026-0871', initial:'沈',
      cred:'IC-CI', credName:'公众访问凭证', sec:'Sec-Public', state:'正常',
      acts:['阅','录'], scope:'公开栏目 · 本人事项',
      duty:'查阅公开内容，提交实名投书、订阅公报并查看本人回执。',
      limits:['查阅他人信息','修改他人信息','发布信息'],
      stats:[{k:'待处理事项',v:3,u:'件'},{k:'未读消息',v:5,u:'条'},{k:'收藏条目',v:18,u:'项'},{k:'本月访问',v:32,u:'次'}],
      todos:[
        {t:'实名投书回执待查收',m:'内务部 · 投书编号 TS-2026-0431',time:'11-26',kind:'事务'},
        {t:'公报订阅已更新至第 47 期',m:'宣传部 · 公报公开栏',time:'11-24',kind:'订阅'},
        {t:'户籍摘要信息年度核对',m:'内务部 · 每年一次，本人确认',time:'11-20',kind:'提醒'}
      ],
      domains:[
        {n:'机构名录与职责',lv:'public'},{n:'国家制度与律令',lv:'public'},{n:'专题与公报',lv:'public'},
        {n:'统计与数据',lv:'public'},{n:'地方区划与地方政府',lv:'public'},{n:'户籍与民政',lv:'self'},
        {n:'人事与干部档案',lv:'none'},{n:'财政与审计',lv:'none'},{n:'外事与出入境',lv:'none'},
        {n:'军事与国防',lv:'none'},{n:'机要文书',lv:'none'},{n:'系统与账号',lv:'self'}
      ]
    },
    clerk: {
      key:'clerk', code:'丙-07', name:'承办科员', short:'承办科员',
      person:'陆知白', no:'TH-2024-1256', initial:'陆',
      cred:'IC-GO', credName:'公务访问凭证', sec:'Sec-Con-Basic', state:'正常',
      acts:['阅','录'], scope:'本司局 · 经办事项',
      duty:'起草、录入本司局经办文书，查阅 Sec-Con-Basic 级材料。',
      limits:['校核','签发','发布','跨司局调阅'],
      stats:[{k:'待处理文稿',v:3,u:'件'},{k:'未读消息',v:3,u:'条'},{k:'本周录入',v:14,u:'件'},{k:'退回修改',v:1,u:'件'}],
      todos:[
        {t:'《州治年报摘要》初稿待提交校核',m:'本司局 · 截止 11-30',time:'11-27',kind:'文稿'},
        {t:'统计表第 3 季度补录',m:'计委统计口径 · 已派单',time:'11-26',kind:'派单'},
        {t:'上期退回修改意见已回复',m:'处室负责人 · 丙-06',time:'11-25',kind:'校核'}
      ],
      domains:[
        {n:'机构名录与职责',lv:'public'},{n:'国家制度与律令',lv:'public'},{n:'专题与公报',lv:'public'},
        {n:'统计与数据',lv:'internal'},{n:'地方区划与地方政府',lv:'public'},{n:'人事与干部档案',lv:'none'},
        {n:'财政与审计',lv:'none'},{n:'外事与出入境',lv:'none'},{n:'军事与国防',lv:'none'},
        {n:'机要文书',lv:'none'},{n:'户籍与民政',lv:'none'},{n:'系统与账号',lv:'self'}
      ]
    },
    admin: {
      key:'admin', code:'己-06', name:'系统管理员', short:'系统管理员',
      person:'程观澜', no:'TH-2023-0007', initial:'程',
      cred:'IC-CO2', credName:'高级管理凭证', sec:'限运维工单', state:'正常',
      acts:['授'], scope:'账号与权限工单 · 必要运维记录',
      duty:'执行已批准的账号和权限工单，查看必要运维记录。',
      limits:['自行授予或停用权限','查看业务内容','删改日志','自我授权'],
      stats:[{k:'待处理工单',v:3,u:'单'},{k:'本周已完成',v:23,u:'单'},{k:'应急冻结',v:1,u:'次'},{k:'待复核',v:2,u:'单'}],
      todos:[
        {t:'工单 WO-2026-1187：新入职人员 IC-GO 登记',m:'组织部核准 · 需独立审核人签字',time:'11-28',kind:'工单'},
        {t:'工单 WO-2026-1190：离任人员旧会话终止',m:'人事变动 · 已附任免文件',time:'11-27',kind:'工单'},
        {t:'应急冻结 ZT-2026-03 待有权人员审核',m:'安全告警 · 24 小时内补充审核',time:'11-27',kind:'复核'}
      ],
      domains:[
        {n:'系统与账号',lv:'ticket'},{n:'机构名录与职责',lv:'public'},{n:'国家制度与律令',lv:'public'},
        {n:'专题与公报',lv:'public'},{n:'统计与数据',lv:'public'},{n:'地方区划与地方政府',lv:'public'},
        {n:'户籍与民政',lv:'none'},{n:'人事与干部档案',lv:'none'},{n:'财政与审计',lv:'none'},
        {n:'外事与出入境',lv:'none'},{n:'军事与国防',lv:'none'},{n:'机要文书',lv:'none'}
      ]
    }
  };

  const TABS = [
    { id:'overview', label:'概览' },
    { id:'profile', label:'个人资料' },
    { id:'security', label:'账号安全' },
    { id:'permission', label:'访问权限' },
    { id:'message', label:'消息通知' },
    { id:'favorite', label:'收藏内容' }
  ];
  const TAB_IDS = TABS.map(t => t.id);

  const ICONS = {
    overview:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.2" y="2.2" width="5" height="5"/><rect x="8.8" y="2.2" width="5" height="5"/><rect x="2.2" y="8.8" width="5" height="5"/><rect x="8.8" y="8.8" width="5" height="5"/></svg>',
    profile:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5.4" r="2.6"/><path d="M3 13.4c.4-2.4 2.4-3.8 5-3.8s4.6 1.4 5 3.8"/></svg>',
    security:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.9 13 3.7v4.4c0 2.9-2 4.8-5 5.9-3-1.1-5-3-5-5.9V3.7Z"/><path d="m5.7 8 1.6 1.6 3-3.2"/></svg>',
    permission:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8 13 4v7.9L8 14.2 3 11.9V4Z"/><path d="M8 5.2v3.2"/><circle cx="8" cy="10.6" r=".7" fill="currentColor" stroke="none"/></svg>',
    message:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.2h11v8.2h-6.7L3.6 13v-1.6H2.5Z"/><path d="M5 6.2h6M5 8.6h4"/></svg>',
    favorite:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 2.4 1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.3l-3.5 1.8.8-3.9L2.4 6.5l3.9-.5Z"/></svg>'
  };

  /* ---------------- 存取 ---------------- */
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      const v = raw ? JSON.parse(raw) : fallback;
      return v ?? fallback;
    } catch { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
  function getSession() {
    const s = readJSON(SESSION_KEY, null);
    return s && typeof s === 'object' && s.person ? s : null;
  }
  function setSession(s) { writeJSON(SESSION_KEY, s); }
  function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch {} }
  function getAccounts() { return readJSON(ACCOUNTS_KEY, {}); }
  function roleOf(s) { return ROLES[s?.roleKey] || ROLES.citizen; }
  function isPending(s) { return s?.state === '待核' || s?.state === '待审核'; }
  function sessionFromAccount(a) {
    return {
      roleKey:a.roleKey || 'citizen', person:a.person, no:a.no,
      state:a.state || '待审核', phone:a.phone || '',
      identityStatus:a.identityStatus || (isPending(a) ? '待审核' : '已通过'),
      identityReceipt:a.identityReceipt || a.receipt || '',
      identity:a.identity || null, at:Date.now()
    };
  }
  function reviewReceipt() {
    return 'HD-' + new Date().getFullYear() + '-' + String(Math.floor(Math.random() * 900000) + 100000);
  }
  function stateLabel(state) { return state === '待核' || state === '待审核' ? '待审核' : '正常'; }
  function stateTagClass(state) { return state === '待核' || state === '待审核' ? 'acct-tag acct-tag-gold' : 'acct-tag acct-tag-ok'; }

  let toastTimer = 0;
  function toast(msg) {
    let el = document.querySelector('.acct-toast');
    if (!el) { el = document.createElement('div'); el.className = 'acct-toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 2600);
  }

  /* ---------------- 登录品牌面：问候 / 时间·地点·天气 / 公开入口 ---------------- */
  const AB_ICONS = {
    clock:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6"/><path d="M8 5v3.2l2.1 1.3"/></svg>',
    pin:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14s4.4-4.1 4.4-7a4.4 4.4 0 1 0-8.8 0C3.6 9.9 8 14 8 14Z"/><circle cx="8" cy="6.9" r="1.6"/></svg>',
    sun:'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.8"/><path d="M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M12.5 3.5l-1.1 1.1M4.6 11.4l-1.1 1.1"/></svg>',
    org:'<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="6.2" y="2" width="3.6" height="3.2" rx=".8"/><rect x="2" y="10.6" width="3.6" height="3.2" rx=".8"/><rect x="10.4" y="10.6" width="3.6" height="3.2" rx=".8"/><path d="M8 5.2v2.6M3.8 10.6V7.8h8.4v2.8"/></svg>',
    db:'<svg viewBox="0 0 16 16" aria-hidden="true"><ellipse cx="8" cy="3.6" rx="5" ry="2"/><path d="M3 3.6v4.3c0 1.1 2.2 2 5 2s5-.9 5-2V3.6"/><path d="M3 7.9v4.3c0 1.1 2.2 2 5 2s5-.9 5-2V7.9"/></svg>',
    doc:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.4h5.2L12 5.2v8.4H4Z"/><path d="M9.2 2.4v2.9H12"/><path d="M6.1 8h3.8M6.1 10.4h3.8"/></svg>'
  };
  /* 地点与天气为静态演示值；接入定位 / 天气接口后替换这两项 */
  const AB_PLACE = '天京市';
  const AB_WEATHER = '晴 12°C';

  function clockText(date = new Date()) {
    return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
  }
  function greetingName() {
    const s = getSession();
    return (s && s.person) || ROLES.citizen.person;
  }

  function loginBrandPanel() {
    return `<aside class="auth-brand auth-brand-login">
      <div class="ab-brand">
        <span class="ab-emblem-slot" title="国徽预留位">国徽</span>
        <div>
          <strong>天华帝国</strong>
          <small>NATIONAL PORTAL · IDENTITY</small>
        </div>
      </div>
      <div class="ab-body">
        <div class="ab-kicker">TH · IDENTITY SERVICE</div>
        <h2 class="ab-greet"><span>统一身份认证</span><br><span class="ab-name">${esc(greetingName())}</span></h2>
        <div class="ab-meta" aria-label="当前时间、地点与天气">
          <span class="ab-meta-item">${AB_ICONS.clock}<b data-ab-clock>${clockText()}</b></span>
          <i class="ab-meta-sep" aria-hidden="true"></i>
          <span class="ab-meta-item">${AB_ICONS.pin}<b>${AB_PLACE}</b></span>
          <i class="ab-meta-sep" aria-hidden="true"></i>
          <span class="ab-meta-item">${AB_ICONS.sun}<b>${AB_WEATHER}</b></span>
        </div>
      </div>
      <div class="ab-services">
        <a class="ab-service" href="#/institutions">${AB_ICONS.org}<span><b>机构名录</b><small>党政议机构</small></span></a>
        <a class="ab-service" href="#/database">${AB_ICONS.db}<span><b>国家数据库</b><small>法典与标准</small></span></a>
        <a class="ab-service" href="#/topics">${AB_ICONS.doc}<span><b>专题公开</b><small>公报与专题</small></span></a>
      </div>
      <div class="ab-foot"><span>账号操作依规留痕</span><span>静态演示</span></div>
      <div class="ab-ghost" aria-hidden="true"></div>
    </aside>`;
  }

  /* ---------------- 登录 / 注册 页面 ---------------- */
  const AUTH_META = {
    login: {
      title:'登录', kicker:'TH · IDENTITY SERVICE',
      h:'统一身份认证',
      lead:'通过统一身份验证，访问机构名录、国家制度、专题公报及个人事务。',
      points:[
        '公众与公务人员分类准入，查阅范围依授权确定。',
        '账号状态与访问凭证共同决定服务范围。',
        '登录与访问操作均记录操作者、时间及结果。'
      ]
    },
    register: {
      title:'注册', kicker:'TH · ACCOUNT REGISTRATION',
      h:'门户账号登记',
      lead:'登记个人账号，用于门户身份核验及授权服务。',
      points:[
        '账号仅用于识别个人，身份与职务信息另行核验。',
        '登记完成后进入待审核状态，审核通过后转为正常。',
        '账号访问权限按访问凭证与账户类别确定。'
      ]
    }
  };

  function themeSwatches() {
    const T = window.PORTAL_THEMES || [];
    const current = document.documentElement.getAttribute('data-theme') || '01-navy';
    return `<div class="auth-themes" role="group" aria-label="站点配色">${T.map(t => `
      <button type="button" data-theme-button="${esc(t.id)}" aria-pressed="${t.id === current}" title="${esc(t.name)}">
        <i style="--sw:${esc(t.brand)}" aria-hidden="true"></i><span>${esc(t.name.split(' · ')[0])}</span>
      </button>`).join('')}</div>`;
  }

  function brandPanel(mode) {
    const m = AUTH_META[mode];
    return `<aside class="auth-brand">
      <div class="ab-brand">
        <span class="ab-emblem-slot" title="国徽预留位">国徽</span>
        <div>
          <strong>天华帝国</strong>
          <small>NATIONAL PORTAL · ${mode === 'login' ? 'IDENTITY' : 'REGISTRATION'}</small>
        </div>
      </div>
      <div class="ab-body">
        <div class="ab-kicker">${m.kicker}</div>
        <h2>${m.h}</h2>
        <p>${m.lead}</p>
        <ul class="ab-list">${m.points.map(p => `<li>${p}</li>`).join('')}</ul>
      </div>
      <div class="ab-foot"><span>账号操作依规留痕</span><span>静态演示 · 不连接服务器</span></div>
      <div class="ab-ghost" aria-hidden="true"><span>国徽预留位</span></div>
    </aside>`;
  }

  function loginHtml() {
    return `<div class="wrap auth-page" id="main">
<div class="auth-shell">
  ${loginBrandPanel()}
  <section class="auth-main">
    <div class="auth-topline">
      <div class="auth-top-left"><a class="auth-back" href="#/"><span aria-hidden="true">←</span>返回门户</a><span class="auth-status"><i aria-hidden="true"></i>官方认证入口</span></div>
      <div class="auth-top-right">${themeSwatches()}<a class="auth-help" href="#/" data-demo-alert="帮助中心暂未开放。">帮助与支持</a></div>
    </div>
    <form class="auth-form" data-auth-form="login" novalidate>
      <div class="auth-eyebrow">身份核验</div>
      <h1>登录门户</h1>
      <p class="auth-sub">统一身份 · 授权访问</p>
      <div class="auth-tabs" role="tablist" aria-label="登录方式">
        <button class="auth-tab" type="button" role="tab" data-auth-tab="pwd" aria-selected="true">账号密码</button>
        <button class="auth-tab" type="button" role="tab" data-auth-tab="sms" aria-selected="false">短信验证</button>
      </div>
      <div class="auth-panels">
      <div data-auth-panel="pwd">
        <div class="auth-field">
          <label for="al-account">账号 / 手机号 <a class="field-link" href="#" data-demo-alert="访问凭证号为五段十九位，格式为「丙｜03｜WZB001｜00001234｜K7」。">凭证号说明</a></label>
          <input id="al-account" name="account" type="text" autocomplete="username" placeholder="TH-2026-0871，或 138 0000 6620">
        </div>
        <div class="auth-field">
          <label for="al-password">密码</label>
          <div class="auth-input-group">
            <input id="al-password" name="password" type="password" autocomplete="current-password" placeholder="请输入登录密码">
            <button class="group-btn" type="button" data-toggle-eye>显示</button>
          </div>
        </div>
        <div class="auth-row-between">
          <label class="auth-check"><input type="checkbox" id="al-remember"> 保持登录状态</label>
          <a href="#/account" data-demo-alert="密码找回须经身份复核，当前暂未开放。">忘记密码</a>
        </div>
      </div>
      <div data-auth-panel="sms" hidden>
        <div class="auth-field">
          <label for="al-phone">手机号</label>
          <input id="al-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="请输入 11 位手机号">
        </div>
        <div class="auth-field">
          <label for="al-code">短信验证码</label>
          <div class="auth-input-group">
            <input id="al-code" type="text" inputmode="numeric" maxlength="6" placeholder="请输入 6 位验证码">
            <button class="group-btn" type="button" data-send-code>获取验证码</button>
          </div>
        </div>
      </div>
      </div>
      <p class="auth-error" role="alert"></p>
      <button class="acct-btn acct-btn-primary acct-btn-block" type="submit">登录</button>
      <button class="acct-btn acct-btn-quiet acct-btn-block auth-demo-btn" type="button" data-demo-login style="margin-top:9px">
        <span>使用示例账号登录</span><span class="auth-demo-chip">TH-2026-0871</span>
      </button>
      <div class="auth-divider"><span>其他方式</span></div>
      <button class="acct-btn acct-btn-ghost acct-btn-block" type="button" data-demo-alert="政务统一身份认证暂未接入。">政务统一身份认证</button>
      <p class="auth-foot">尚无账号？<a href="#/register">注册账号</a></p>
    </form>
    <div class="auth-public">
      <span>公示信息无需登录即可查阅</span>
      <a href="#/">访客访问<span aria-hidden="true">↗</span></a>
      <span>演示数据仅存于本机</span>
    </div>
  </section>
</div></div>`;
  }

  function registerHtml() {
    return `<div class="wrap auth-page" id="main">
<div class="auth-shell">
  ${brandPanel('register')}
  <section class="auth-main">
    <div class="auth-topline">
      <div class="auth-top-left"><a class="auth-back" href="#/"><span aria-hidden="true">←</span>返回门户</a><span>账号登记 · 静态演示</span></div>
      <div class="auth-top-right">${themeSwatches()}<span>已有账号？<a href="#/login">返回登录</a></span></div>
    </div>
    <form class="auth-form" data-auth-form="register" novalidate>
      <div class="auth-eyebrow">账号登记</div>
      <h1>创建门户账号</h1>
      <p class="auth-sub">请按步骤完成账号登记。</p>
      <div class="auth-steps">
        <div class="auth-step is-active"><span class="dot">1</span><span class="txt">账号信息</span></div>
        <i class="auth-step-line"></i>
        <div class="auth-step"><span class="dot">2</span><span class="txt">身份核验</span></div>
        <i class="auth-step-line"></i>
        <div class="auth-step"><span class="dot">3</span><span class="txt">完成登记</span></div>
      </div>
      <div class="auth-panel is-active" data-reg-panel="0">
        <div class="auth-field">
          <label for="rg-phone">手机号</label>
          <input id="rg-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="用于核验通知与账号找回">
          <span class="err"></span>
        </div>
        <div class="auth-field">
          <label for="rg-password">设置密码</label>
          <div class="auth-input-group">
            <input id="rg-password" type="password" autocomplete="new-password" placeholder="至少 6 位">
            <button class="group-btn" type="button" data-toggle-eye>显示</button>
          </div>
          <div class="auth-meter" data-score="0"><i></i><i></i><i></i><i></i></div>
          <span class="auth-meter-label">至少 6 位</span>
          <span class="err"></span>
        </div>
        <div class="auth-field">
          <label for="rg-password2">确认密码</label>
          <input id="rg-password2" type="password" autocomplete="new-password" placeholder="请再次输入密码">
          <span class="err"></span>
        </div>
        <button class="acct-btn acct-btn-primary acct-btn-block" type="button" data-reg-next>下一步：身份核验</button>
      </div>
      <div class="auth-panel" data-reg-panel="1">
        <div class="auth-field">
          <label for="rg-name">真实姓名</label>
          <input id="rg-name" type="text" placeholder="请输入登记姓名">
          <span class="err"></span>
        </div>
        <div class="auth-field">
          <label for="rg-id">身份核验号 <span class="opt">或户籍编号</span></label>
          <input id="rg-id" type="text" placeholder="请输入身份核验号或户籍编号">
          <span class="hint">身份核验以户籍或领事登记为准；学籍、工籍、侨居按主管名册核验。</span>
          <span class="err"></span>
        </div>
        <div class="auth-field">
          <label for="rg-region">所属辖区</label>
          <input id="rg-region" type="text" placeholder="请输入所属辖区">
          <span class="err"></span>
        </div>
        <div class="auth-field">
          <label for="rg-captcha">图形验证码</label>
          <div class="auth-captcha-row">
            <input id="rg-captcha" type="text" maxlength="4" autocomplete="off" placeholder="请输入四位验证码">
            <div class="auth-captcha" role="img" aria-label="点击刷新验证码" title="点击刷新">AB12</div>
          </div>
          <span class="err"></span>
        </div>
        <label class="auth-check" style="margin:0 0 16px">
          <input type="checkbox" id="rg-agree">
          <span>我已阅读并同意《门户服务条款》与《个人信息处理告知》，知悉账号状态与授权范围以审核结果为准。</span>
        </label>
        <div style="display:flex;gap:9px">
          <button class="acct-btn acct-btn-ghost" type="button" data-reg-prev>上一步</button>
          <button class="acct-btn acct-btn-primary" type="submit" style="flex:1">提交登记</button>
        </div>
      </div>
      <div class="auth-panel" data-reg-panel="2">
        <div class="auth-done">
          <div class="done-mark">✓</div>
          <h2>登记已提交</h2>
          <p><b data-done-name>—</b>，该账号已进入待审核状态。<br>审核通过后转为正常，期间可查阅公开内容。</p>
          <div class="auth-ticket">
            <div><span>账号编号</span><b data-done-no>—</b></div>
            <div style="text-align:right"><span>审核回执编号</span><b data-done-receipt>—</b></div>
          </div>
          <button class="acct-btn acct-btn-primary acct-btn-block" type="button" data-reg-enter>进入个人中心</button>
          <p style="font-size:10px;color:var(--acct-faint);margin-top:12px">当前为静态演示，不发送实际通知；回执编号仅用于展示。</p>
        </div>
      </div>
      <p class="auth-note"><b>判权提示：</b>同一自然人换账号、换身份或代办时，仍须遵守回避与分权规则；账号不共用、不转借。</p>
    </form>
  </section>
</div></div>`;
  }

  /* ---------------- 个人中心 ---------------- */
  function gateHtml() {
    return `<div class="wrap acct-page" id="main">
<header class="acct-head">
  <div>
    <div class="acct-kicker"><span>PORTAL ACCOUNT</span><span class="acct-badge">静态演示 · 数据仅存本机</span></div>
    <h1>个人中心</h1>
    <p>账号标识个人，身份与职务分开记录。登录后可查看本人事项、访问权限与安全记录。</p>
  </div>
</header>
<div class="acct-gate">
  <div class="gate-mark" aria-hidden="true">户</div>
  <h2>尚未登录</h2>
  <p>登录后可查看本人事项、访问权限及安全记录。静态演示可使用示例账户进入。</p>
  <div class="actions">
    <a class="acct-btn acct-btn-primary" href="#/login">前往登录</a>
    <button class="acct-btn acct-btn-quiet" type="button" data-demo-enter>使用示例账户登录</button>
    <a class="acct-btn acct-btn-ghost" href="#/register">注册账号</a>
  </div>
</div></div>`;
  }

  function sideHtml(s, tab) {
    const r = roleOf(s);
    const pending = isPending(s);
    const unread = pending ? 2 : Number((r.stats.find(x => x.k.indexOf('未读') === 0) || {}).v || 0);
    return `<aside class="acct-side">
  <div class="acct-user">
    <div class="acct-avatar" data-bind="initial">${esc((s.person || '?').slice(0, 1))}</div>
    <div>
      <b data-bind="person">${esc(s.person)}</b>
      <small>账号 <span data-bind="no">${esc(s.no)}</span></small>
      <span class="${stateTagClass(s.state)}" data-bind="state">${esc(stateLabel(s.state))}</span>
    </div>
  </div>
  <div class="acct-context">
    <p>演示环境 · 切换账户类别</p>
    <div class="acct-switch" role="group" aria-label="切换演示账户类别">
      ${Object.values(ROLES).map(x => `<button type="button" data-role-switch="${x.key}" aria-pressed="${x.key === r.key}">${esc(x.short)}</button>`).join('')}
    </div>
  </div>
  <nav class="acct-nav" aria-label="个人中心导航">
    ${TABS.map(t => `<a href="#/account${t.id === 'overview' ? '' : '/' + t.id}" data-acct-tab="${t.id}"${t.id === tab ? ' aria-current="page"' : ''}>
      ${ICONS[t.id]}<span>${t.label}</span>${t.id === 'message' ? `<span class="count" data-bind="unread"${unread ? '' : ' hidden'}>${unread}</span>` : ''}
    </a>`).join('')}
  </nav>
  <div class="acct-side-foot">
    本机演示数据，不含真实个人信息。<br>
    <button type="button" data-acct-logout>退出登录</button>
    <span aria-hidden="true"> · </span>
    <button type="button" data-acct-reset>清除本机数据</button>
  </div>
</aside>`;
  }

  function statsHtml(list, pending) {
    return `<div class="acct-stats">${list.map((x, i) => `
      <div class="acct-stat${i === 0 ? ' is-accent' : ''}">
        <div class="k">${esc(x.k)}</div>
        <div class="v">${x.v}<small>${esc(x.u)}</small></div>
        <div class="t">${pending ? (i === 0 ? '需补充身份核验材料' : '待审核账号仅显示公开内容') : '按当前账户类别统计'}</div>
      </div>`).join('')}</div>`;
  }

  function rowsHtml(list) {
    return list.map(x => `<div class="acct-row">
      <div><div class="ttl">${esc(x.t)}</div><div class="meta">${esc(x.m)}</div></div>
      <div class="right"><span class="acct-tag">${esc(x.kind)}</span><span>${esc(x.time)}</span></div>
    </div>`).join('');
  }

  function panelOverview(s, r) {
    const pending = isPending(s);
    const stats = pending
      ? [{k:'待处理事项',v:1,u:'件'},{k:'未读消息',v:2,u:'条'},{k:'收藏条目',v:0,u:'项'},{k:'本月访问',v:0,u:'次'}]
      : r.stats;
    const todos = pending
      ? [{t:'补充身份核验材料',m:'内务部 · 提交户籍或领事登记核验材料',time:'今日',kind:'核验'}]
      : r.todos;
    return `<div class="acct-greet">
      <div><h2><span data-bind="person">${esc(s.person)}</span>，您好</h2>
        <p>当前账户类别：<span data-bind="role">${esc(r.code)} · ${esc(r.name)}</span> · 访问凭证 <span data-bind="cred">${esc(r.cred)}</span></p></div>
      <div class="date" data-bind="lastlogin">${pending ? '首次登录 · 本机' : '最近登录 2026-11-27 21:14 · 本机'}</div>
    </div>
    ${statsHtml(stats, pending)}
    <div class="acct-cols">
      <div class="acct-col">
        <section class="acct-card">
          <div class="acct-card-head"><div><div class="acct-card-title">待处理事项</div><div class="acct-card-desc">按当前账户类别汇总，逾期未处理事项将同步推送至消息栏。</div></div><span class="acct-tag acct-tag-action">${todos.length} 项</span></div>
          <div class="acct-card-body tight">${rowsHtml(todos)}</div>
        </section>
        <section class="acct-card">
          <div class="acct-card-head"><div><div class="acct-card-title">最近访问</div><div class="acct-card-desc">仅记录标题与时间，不记录正文；收藏与最近浏览可在本机清除。</div></div><span class="acct-tag">近 7 天</span></div>
          <div class="acct-card-body tight">${pending ? '<div class="acct-empty">待审核期间暂无访问记录</div>' : `
            <div class="acct-row"><div><div class="ttl">中央政府委员会 · 主要职责</div><div class="meta">机构名录 / 中枢</div></div><div class="right"><span>11-27 21:20</span></div></div>
            <div class="acct-row"><div><div class="ttl">《地方机构编制通则》公开版本</div><div class="meta">国家制度与律令 / 已颁布</div></div><div class="right"><span>11-26 09:42</span></div></div>
            <div class="acct-row"><div><div class="ttl">第 47 期国家公报</div><div class="meta">专题与公报 / 已签发</div></div><div class="right"><span>11-24 16:05</span></div></div>`}
          </div>
        </section>
      </div>
      <div class="acct-col">
        <section class="acct-card">
          <div class="acct-card-head"><div><div class="acct-card-title">账号安全</div><div class="acct-card-desc">登录、二次验证与凭据变更均留痕。</div></div></div>
          <div class="acct-card-body">
            <div class="acct-score"><div class="acct-ring"><span>78</span></div><div><b>安全评估：良好</b><p>建议启用登录二次验证，并核对最近登录设备。</p></div></div>
            <div class="acct-row"><div><div class="ttl">登录二次验证</div><div class="meta">高风险操作前再次核验</div></div><div class="right"><span class="acct-tag acct-tag-red">未启用</span></div></div>
            <div class="acct-row"><div><div class="ttl">当前设备</div><div class="meta">已认证设备 1 台</div></div><div class="right"><span class="acct-tag acct-tag-ok">正常</span></div></div>
            <a class="acct-btn acct-btn-ghost acct-btn-sm acct-btn-block" href="#/account/security" style="margin-top:12px">查看账号安全</a>
          </div>
        </section>
        <section class="acct-card">
          <div class="acct-card-head"><div><div class="acct-card-title">当前授权</div><div class="acct-card-desc">操作类型、信息密级与数据范围均以当前授权为准。</div></div></div>
          <div class="acct-card-body">
            <dl class="acct-kv">
              <div class="acct-kv-row"><dt>账号状态</dt><dd><span class="${stateTagClass(s.state)}">${esc(stateLabel(s.state))}</span></dd></div>
              <div class="acct-kv-row"><dt>访问凭证</dt><dd data-bind="cred">${esc(r.cred)} · ${esc(r.credName)}</dd></div>
              <div class="acct-kv-row"><dt>密级上限</dt><dd data-bind="sec">${esc(r.sec)}</dd></div>
              <div class="acct-kv-row"><dt>授权范围</dt><dd data-bind="scope">${esc(r.scope)}</dd></div>
            </dl>
          </div>
        </section>
      </div>
    </div>`;
  }

  function panelProfile(s) {
    return `<div class="acct-greet"><div><h2>个人资料</h2><p>姓名与身份核验号以权威记录为准，变更须提交复核。</p></div></div>
    <section class="acct-card">
      <div class="acct-card-head"><div><div class="acct-card-title">基本信息</div><div class="acct-card-desc">标注为不可修改的字段须由有权经办审核后更新。</div></div><span class="acct-tag acct-tag-gold">部分字段不可修改</span></div>
      <div class="acct-card-body">
        <form class="acct-form" data-profile-form>
          <div class="acct-field"><label for="pf-name">姓名</label><input id="pf-name" type="text" value="${esc(s.person)}"></div>
          <div class="acct-field"><label for="pf-nick">常用称呼 <span class="opt">选填</span></label><input id="pf-nick" type="text" placeholder="请输入常用称呼"></div>
          <div class="acct-field"><label for="pf-gender">性别</label><select id="pf-gender"><option>男</option><option selected>女</option><option>不便告知</option></select></div>
          <div class="acct-field"><label for="pf-birth">出生日期</label><input id="pf-birth" type="date" value="1996-04-12"></div>
          <div class="acct-field"><label for="pf-region">所属辖区</label><input id="pf-region" type="text" value="天京市"></div>
          <div class="acct-field"><label for="pf-org">所属单位 <span class="opt">选填</span></label><input id="pf-org" type="text" placeholder="无固定单位时可不填"></div>
          <div class="acct-field"><label for="pf-phone">手机号 <span class="opt">只读</span></label><input id="pf-phone" type="tel" value="138****6620" disabled><span class="hint">更换手机号需通过原认证强度复核，并注销旧会话。</span></div>
          <div class="acct-field"><label for="pf-mail">电子邮箱</label><input id="pf-mail" type="email" value="shen.yanqing@th.example"></div>
          <div class="acct-field full"><label for="pf-addr">通讯地址 <span class="opt">选填</span></label><input id="pf-addr" type="text" placeholder="仅用于本人事项回执寄送"></div>
          <div class="acct-form-actions full"><button class="acct-btn acct-btn-ghost acct-btn-sm" type="reset">重置</button><button class="acct-btn acct-btn-primary acct-btn-sm" type="submit">保存</button></div>
        </form>
      </div>
    </section>
    <section class="acct-card">
      <div class="acct-card-head"><div><div class="acct-card-title">身份信息</div><div class="acct-card-desc">账号标识个人；身份记录国籍与居留类别，职业单独记录。</div></div></div>
      <div class="acct-card-body">
        <dl class="acct-kv">
          <div class="acct-kv-row"><dt>账号编号</dt><dd>${esc(s.no)}</dd></div>
          <div class="acct-kv-row"><dt>身份类别</dt><dd>本国公民</dd></div>
          <div class="acct-kv-row"><dt>身份核验</dt><dd>${isPending(s) ? '待补充核验' : '已核验 · 2026-03-02'}</dd></div>
          <div class="acct-kv-row"><dt>访问凭证</dt><dd>${esc(roleOf(s).cred)} · ${esc(roleOf(s).credName)}</dd></div>
          <div class="acct-kv-row"><dt>职业状态</dt><dd>在职</dd></div>
          <div class="acct-kv-row"><dt>核验周期</dt><dd>每年一次</dd></div>
        </dl>
      </div>
    </section>`;
  }

  function panelSecurity() {
    return `<div class="acct-greet"><div><h2>账号安全</h2><p>凭据变更、二次验证与设备管理。异常登录会触发限速与安全告警。</p></div></div>
    <section class="acct-card">
      <div class="acct-card-head"><div><div class="acct-card-title">登录凭据</div><div class="acct-card-desc">工号、证号与审批记录不能充当登录第二因子。</div></div></div>
      <div class="acct-card-body tight">
        <div class="acct-device"><div class="d-ico">密</div><div><b>登录密码</b><span>上次修改 2026-08-14 · 建议每 180 天更换</span></div><div class="right"><button class="acct-btn acct-btn-ghost acct-btn-sm" type="button" data-demo-alert="演示环境：此处进入密码重置流程。">修改</button></div></div>
        <div class="acct-device"><div class="d-ico">机</div><div><b>手机号</b><span>138****6620 · 已绑定，用于接收核验通知</span></div><div class="right"><span class="acct-tag acct-tag-ok">已绑定</span></div></div>
        <div class="acct-device"><div class="d-ico">邮</div><div><b>电子邮箱</b><span>shen.yanqing@th.example · 未验证</span></div><div class="right"><button class="acct-btn acct-btn-ghost acct-btn-sm" type="button" data-demo-alert="演示环境：发送验证邮件。">验证</button></div></div>
        <div class="acct-device"><div class="d-ico">验</div><div><b>登录二次验证</b><span>签发、批量导出、变更授权等操作前再次核验</span></div><div class="right"><label class="acct-switch-toggle"><input type="checkbox" data-2fa aria-label="启用登录二次验证"><span class="track"></span></label></div></div>
      </div>
    </section>
    <section class="acct-card">
      <div class="acct-card-head"><div><div class="acct-card-title">登录设备</div><div class="acct-card-desc">离任、转任或凭证挂失时，应停用旧权限并终止相关会话。</div></div><button class="acct-btn acct-btn-ghost acct-btn-sm" type="button" data-demo-alert="演示环境：已终止其他设备会话。">终止其他设备会话</button></div>
      <div class="acct-card-body tight">
        <div class="acct-device"><div class="d-ico">本</div><div><b>Windows · Edge</b><span>天京市 · 当前设备 · 2026-11-27 21:14</span></div><div class="right"><span class="acct-tag acct-tag-ok">当前</span></div></div>
        <div class="acct-device"><div class="d-ico">移</div><div><b>手机 · 门户应用</b><span>天京市 · 2026-11-21 08:36</span></div><div class="right"><button class="acct-btn acct-btn-ghost acct-btn-sm" type="button" data-demo-alert="演示环境：该设备会话已终止。">终止会话</button></div></div>
      </div>
    </section>
    <section class="acct-card">
      <div class="acct-card-head"><div><div class="acct-card-title">登录记录</div><div class="acct-card-desc">记录包含时间、方式、来源与结果；拒绝记录同样留痕。</div></div><span class="acct-tag">近 30 天</span></div>
      <div class="acct-card-body tight">
        <div class="acct-row"><div><div class="ttl">密码登录</div><div class="meta">Windows · Edge · 天京市</div></div><div class="right"><span class="acct-tag acct-tag-ok">成功</span><span>11-27 21:14</span></div></div>
        <div class="acct-row"><div><div class="ttl">短信验证登录</div><div class="meta">手机 · 门户应用 · 天京市</div></div><div class="right"><span class="acct-tag acct-tag-ok">成功</span><span>11-21 08:36</span></div></div>
        <div class="acct-row"><div><div class="ttl">密码登录</div><div class="meta">未知设备 · 境外地址</div></div><div class="right"><span class="acct-tag acct-tag-red">已拒绝 · 已限速</span><span>11-18 02:07</span></div></div>
      </div>
    </section>`;
  }

  function permChips(r) {
    return ['阅','录','校','签','发','封','稽','授'].map(a => {
      const on = r.acts.includes(a);
      return `<span class="acct-tag${on ? ' acct-tag-brand' : ''}"${on ? '' : ' style="opacity:.45"'}>${a}</span>`;
    }).join('');
  }
  function domainChips(r) {
    const label = { public:'公开可阅', internal:'经办可阅', self:'本人可办', ticket:'依工单', none:'无权' };
    const cls = { public:'acct-tag-action', internal:'acct-tag-gold', self:'acct-tag-brand', ticket:'acct-tag-slate', none:'' };
    return r.domains.map(d => `<span class="acct-tag ${cls[d.lv]}"${d.lv === 'none' ? ' style="opacity:.45"' : ''} title="${label[d.lv]}">${esc(d.n)} · ${label[d.lv]}</span>`).join('');
  }

  function panelPermission(s, r) {
    return `<div class="acct-greet"><div><h2>访问权限</h2><p>账户类别列明可申请的权限；实际授权须逐项注明范围、期限与依据。</p></div></div>
    <div class="acct-role-card">
      <div><div class="rc-k">CURRENT ACCOUNT · 当前账户类别</div><h3>${esc(r.code)} · ${esc(r.name)}</h3><p>${esc(r.duty)}</p></div>
      <div class="rc-right"><b>${esc(r.cred)}</b><span>访问凭证 · 密级上限 ${esc(r.sec)}</span></div>
    </div>
    <section class="acct-card">
      <div class="acct-card-head"><div><div class="acct-card-title">可执行操作</div><div class="acct-card-desc">八类操作逐项授权：阅、录、校、签、发、封、稽、授。</div></div></div>
      <div class="acct-card-body"><div class="acct-chips">${permChips(r)}</div>
        <p class="acct-note">未启用的操作当前不可用。<b>阅</b>不含下载、打印、复制、转发与导出，这些须另行授权。</p>
      </div>
    </section>
    <section class="acct-card">
      <div class="acct-card-head"><div><div class="acct-card-title">资源范围</div><div class="acct-card-desc">十二个资源范围，公开可阅、经办可阅、本人可办、依工单与无权分别标注。</div></div></div>
      <div class="acct-card-body"><div class="acct-chips">${domainChips(r)}</div>
        <div class="acct-legend">
          <span><i class="acct-legend-dot is-public"></i> 公开可阅</span>
          <span><i class="acct-legend-dot is-internal"></i> 经办可阅</span>
          <span><i class="acct-legend-dot is-self"></i> 本人可办</span>
          <span><i class="acct-legend-dot is-ticket"></i> 依工单</span>
          <span><i class="acct-legend-dot is-none"></i> 无权</span>
        </div>
      </div>
    </section>
    <div class="acct-cols">
      <section class="acct-card">
        <div class="acct-card-head"><div><div class="acct-card-title">禁止操作</div><div class="acct-card-desc">禁止项优先于一般允许或临时授权。</div></div></div>
        <div class="acct-card-body"><div class="acct-chips">${r.limits.map(x => `<span class="acct-tag acct-tag-red">${esc(x)}</span>`).join('')}</div>
          ${r.key === 'admin' ? '<div class="acct-notice" style="margin-top:14px"><div><b>运维权限说明：</b>系统管理员仅执行已批准的账号与权限工单，不得查看业务内容、自行授予或停用权限，也不得删改日志。</div></div>' : ''}
        </div>
      </section>
      <section class="acct-card">
        <div class="acct-card-head"><div><div class="acct-card-title">数据范围</div><div class="acct-card-desc">同一动作在不同范围下的授权彼此独立。</div></div></div>
        <div class="acct-card-body">
          <dl class="acct-kv">
            <div class="acct-kv-row"><dt>本人</dt><dd>本人事项与回执</dd></div>
            <div class="acct-kv-row"><dt>本机构</dt><dd>未获授权</dd></div>
            <div class="acct-kv-row"><dt>本辖区</dt><dd>未获授权</dd></div>
            <div class="acct-kv-row"><dt>全域</dt><dd>未获授权</dd></div>
          </dl>
          <button class="acct-btn acct-btn-quiet acct-btn-block acct-btn-sm" type="button" style="margin-top:12px" data-demo-alert="演示环境：申请单需写明目的、范围、期限与依据，由资源主管方核准。">申请变更授权</button>
        </div>
      </section>
    </div>`;
  }

  function panelMessage() {
    const items = [
      { t:'实名投书回执已生成', p:'投书编号 TS-2026-0431 已受理，回执可在「概览 · 待处理事项」中查看。经办机关：内务部民政司。', time:'11-26 10:22', kind:'事务', unread:true },
      { t:'账号安全提示：异地登录已拒绝', p:'11-18 02:07 有一次来自境外地址的登录尝试，已按规则限速并拒绝。如非本人操作，请检查设备与密码。', time:'11-18 02:09', kind:'系统', unread:true },
      { t:'第 47 期国家公报已公开', p:'您订阅的「国家公报」栏目有新一期发布，可在专题与公报中查阅已签发版本。', time:'11-24 16:00', kind:'事务', unread:false },
      { t:'年度信息核对提醒', p:'户籍摘要信息每年需本人确认一次，请在 12 月 31 日前完成核对，逾期账号将转为待审核。', time:'11-20 09:00', kind:'系统', unread:true },
      { t:'收藏内容已更新', p:'您收藏的「地方机构编制通则」已发布 2026 年修订版，原版本继续保留供查阅。', time:'11-15 14:31', kind:'事务', unread:false }
    ];
    return `<div class="acct-greet"><div><h2>消息通知</h2><p>事务回执、待处理提醒与安全告警。涉密事项不在此栏推送正文。</p></div><button class="acct-btn acct-btn-ghost acct-btn-sm" type="button" data-demo-alert="演示环境：已全部标记为已读。">全部标记为已读</button></div>
    <section class="acct-card">
      <div class="acct-msg-tabs" role="tablist">
        <button class="is-active" type="button" data-msg-filter="all">全部</button>
        <button type="button" data-msg-filter="unread">未读</button>
        <button type="button" data-msg-filter="事务">事务</button>
        <button type="button" data-msg-filter="系统">系统</button>
      </div>
      <div>${items.map(x => `<article class="acct-msg${x.unread ? ' is-unread' : ''}" data-msg="${x.kind}"${x.unread ? ' data-unread="1"' : ''}>
        <span class="m-kind" aria-hidden="true"></span>
        <div><h4>${esc(x.t)}</h4><p>${esc(x.p)}</p></div>
        <span class="m-time">${x.time}</span>
      </article>`).join('')}</div>
    </section>`;
  }

  function panelFavorite(s) {
    if (isPending(s)) {
      return `<div class="acct-greet"><div><h2>收藏内容</h2><p>收藏数据仅存于本机，可按浏览记录清除；受限内容不可收藏。</p></div><span class="acct-tag">0 项</span></div>
      <section class="acct-card"><div class="acct-card-body"><div class="acct-empty">待审核期间收藏不可用，审核通过后恢复。</div></div></section>`;
    }
    const favs = [
      { k:'机构名录', t:'中央政府委员会 · 主要职责', p:'中枢 · 最高机关。含下属机构、平级关系与职责说明。', d:'添加于 11-27', c:'访问 6 次', cls:'acct-tag-action' },
      { k:'国家制度', t:'地方机构编制通则（2026 修订）', p:'已颁布版本，附修订说明与旧版对照。', d:'添加于 11-26', c:'访问 3 次', cls:'acct-tag-action' },
      { k:'专题公报', t:'第 47 期国家公报', p:'宣传部签发 · 公开版本。含任免、机构调整与律令公布。', d:'添加于 11-24', c:'访问 2 次', cls:'acct-tag-gold' },
      { k:'地方区划', t:'天京市 · 辖区与机关', p:'首都辖区名录，含市、县两级机关与驻地。', d:'添加于 11-19', c:'访问 9 次', cls:'acct-tag-action' }
    ];
    return `<div class="acct-greet"><div><h2>收藏内容</h2><p>收藏数据仅存于本机，可按浏览记录清除；受限内容不可收藏。</p></div><span class="acct-tag">18 项</span></div>
    <div class="acct-favs">${favs.map(f => `<article class="acct-fav">
      <span class="acct-tag ${f.cls}">${f.k}</span><h4>${esc(f.t)}</h4><p>${esc(f.p)}</p>
      <div class="foot"><span>${f.d}</span><span>${f.c}</span></div>
    </article>`).join('')}</div>`;
  }

  function panelBody(tab, s, r) {
    if (tab === 'profile') return panelProfile(s);
    if (tab === 'security') return panelSecurity();
    if (tab === 'permission') return panelPermission(s, r);
    if (tab === 'message') return panelMessage();
    if (tab === 'favorite') return panelFavorite(s);
    return panelOverview(s, r);
  }

  function accountHtml(tab) {
    const s = getSession();
    if (!s) return gateHtml();
    const clean = TAB_IDS.includes(tab) ? tab : 'overview';
    return `<div class="wrap acct-page acct-react-page" id="main" data-acct-tab="${clean}" data-account-react-root aria-busy="true">
      <div class="acct-react-loading" role="status"><span aria-hidden="true"></span><b>正在载入个人中心</b><small>身份与授权信息载入中</small></div>
    </div>`;
  }

  /* ---------------- 交互挂载 ---------------- */
  function fieldError(input, msg) {
    if (!input) return !msg;
    const field = input.closest('.auth-field');
    if (!field) return !msg;
    field.classList.toggle('has-err', Boolean(msg));
    const box = field.querySelector('.err');
    if (box) box.textContent = msg || '';
    return !msg;
  }

  let authClockTimer = 0;
  function startAuthClock(page) {
    clearInterval(authClockTimer);
    const tick = () => {
      if (!page.isConnected) { clearInterval(authClockTimer); return; }
      const clock = page.querySelector('[data-ab-clock]');
      if (!clock) { clearInterval(authClockTimer); return; }
      clock.textContent = clockText(new Date());
    };
    tick();
    authClockTimer = setInterval(tick, 30000);
  }

  function mountAuth(page) {
    const form = page.querySelector('[data-auth-form]');
    if (!form) return;
    const mode = form.dataset.authForm;
    if (mode === 'login') startAuthClock(page);

    page.querySelectorAll('[data-demo-alert]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); toast(el.dataset.demoAlert); });
    });

    /* 显示 / 隐藏密码 */
    page.querySelectorAll('[data-toggle-eye]').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = btn.closest('.auth-input-group')?.querySelector('input');
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.textContent = show ? '隐藏' : '显示';
      });
    });

    if (mode === 'login') {
      const tabs = [...page.querySelectorAll('[data-auth-tab]')];
      const panels = { pwd: page.querySelector('[data-auth-panel="pwd"]'), sms: page.querySelector('[data-auth-panel="sms"]') };
      const panelWrap = form.querySelector('.auth-panels');
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      let panelTransition = 0;
      let activeAuthTab = 'pwd';
      tabs.forEach(tab => tab.addEventListener('click', () => {
        const key = tab.dataset.authTab;
        if (activeAuthTab === key) return;
        const next = panels[key];
        const current = panels[activeAuthTab];
        activeAuthTab = key;
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
        errorBox('');
        if (!panelWrap || reducedMotion.matches) {
          panels.pwd.hidden = key !== 'pwd';
          panels.sms.hidden = key !== 'sms';
          return;
        }
        const transition = ++panelTransition;
        const fromHeight = panelWrap.getBoundingClientRect().height;
        Object.values(panels).forEach(panel => panel.classList.remove('is-switching-in', 'is-switching-out'));
        current.classList.add('is-switching-out');
        next.hidden = false;
        next.classList.add('is-switching-in');
        panelWrap.style.height = fromHeight + 'px';
        const toHeight = next.getBoundingClientRect().height;
        requestAnimationFrame(() => {
          if (transition !== panelTransition) return;
          current.hidden = true;
          current.classList.remove('is-switching-out');
          panelWrap.style.height = toHeight + 'px';
        });
        setTimeout(() => {
          if (transition !== panelTransition) return;
          next.classList.remove('is-switching-in');
          panelWrap.style.height = '';
        }, 380);
      }));

      const errorBox = msg => {
        const box = form.querySelector('.auth-error');
        box.textContent = msg;
        box.classList.toggle('is-on', Boolean(msg));
      };

      const codeBtn = page.querySelector('[data-send-code]');
      if (codeBtn) codeBtn.addEventListener('click', () => {
        const phone = page.querySelector('#al-phone').value.trim();
        if (!/^1\d{10}$/.test(phone)) { errorBox('请先填写 11 位手机号。'); return; }
        let left = 60;
        codeBtn.disabled = true;
        codeBtn.textContent = left + ' 秒后重发';
        const timer = setInterval(() => {
          left -= 1;
          if (left <= 0) { clearInterval(timer); codeBtn.disabled = false; codeBtn.textContent = '获取验证码'; }
          else codeBtn.textContent = left + ' 秒后重发';
        }, 1000);
        errorBox('演示验证码为 000000。');
      });

      const enter = (session, msg) => {
        setSession(session);
        syncChrome();
        toast(msg || ('登录成功，' + session.person));
        if (location.hash === '#/account') refreshRoute();
        else location.hash = '#/account';
      };

      page.querySelector('[data-demo-login]')?.addEventListener('click', () => {
        page.querySelector('#al-account').value = 'TH-2026-0871';
        page.querySelector('#al-password').value = 'thdemo2026';
        enter({ roleKey:'citizen', person:'沈砚清', no:'TH-2026-0871', state:'正常', demo:true, at:Date.now() }, '示例账号登录成功');
      });

      form.addEventListener('submit', e => {
        e.preventDefault();
        const sms = !panels.sms.hidden;
        if (!sms) {
          const acc = page.querySelector('#al-account').value.trim();
          const pwd = page.querySelector('#al-password').value;
          if (!acc) return errorBox('请填写账号、手机号或访问凭证号。');
          if (pwd.length < 6) return errorBox('密码长度不得少于 6 位。');
          const accounts = getAccounts();
          const hitKey = Object.keys(accounts).find(k => k === acc || accounts[k].no === acc);
          if (hitKey) {
            const a = accounts[hitKey];
            if (a.password !== pwd) return errorBox('账号或密码不正确。');
            return enter(sessionFromAccount(a),
              isPending(a) ? '账号待审核，当前仅可查阅公开内容' : '登录成功，' + a.person);
          }
          return errorBox('未查询到该账号。请核对信息，或先办理账号登记。');
        }
        const phone = page.querySelector('#al-phone').value.trim();
        const code = page.querySelector('#al-code').value.trim();
        if (!/^1\d{10}$/.test(phone)) return errorBox('请填写 11 位手机号。');
        if (code !== '000000') return errorBox('验证码不正确。演示验证码为 000000。');
        const account = getAccounts()[phone];
        if (!account) return errorBox('该手机号尚未登记，请先注册账号。');
        enter(sessionFromAccount(account), isPending(account) ? '账号待审核，当前仅可查阅公开内容' : '登录成功，' + account.person);
      });
      return;
    }

    /* ---- 注册 ---- */
    const panels = [...page.querySelectorAll('[data-reg-panel]')];
    const steps = [...page.querySelectorAll('.auth-step')];
    const bar = page.querySelector('.auth-steps');
    let step = 0;

    const show = i => {
      step = i;
      panels.forEach((p, idx) => p.classList.toggle('is-active', idx === i));
      steps.forEach((s, idx) => {
        s.classList.toggle('is-active', idx === i);
        s.classList.toggle('is-done', idx < i);
      });
      if (bar) bar.hidden = i === 2;
      form.querySelectorAll('.auth-note').forEach(n => { n.hidden = i === 2; });
    };

    const captcha = page.querySelector('.auth-captcha');
    const pool = 'ABCDEFGHJKLMNPQRSTUVWXY3456789';
    let captchaCode = '';
    const newCaptcha = () => {
      captchaCode = '';
      for (let i = 0; i < 4; i += 1) captchaCode += pool[Math.floor(Math.random() * pool.length)];
      if (captcha) captcha.textContent = captchaCode;
    };
    newCaptcha();
    captcha?.addEventListener('click', newCaptcha);

    const pw = page.querySelector('#rg-password');
    const meter = page.querySelector('.auth-meter');
    const meterLabel = page.querySelector('.auth-meter-label');
    pw?.addEventListener('input', () => {
      const v = pw.value;
      let score = 0;
      if (v.length >= 6) score += 1;
      if (v.length >= 10) score += 1;
      if (/[A-Za-z]/.test(v) && /\d/.test(v)) score += 1;
      if (/[^A-Za-z0-9]/.test(v)) score += 1;
      score = Math.min(score, 4);
      meter.dataset.score = String(score);
      meterLabel.textContent = ['至少 6 位','强度较弱','强度一般','强度良好','强度充分'][score];
    });

    const validate = i => {
      if (i === 0) {
        const phone = page.querySelector('#rg-phone').value.trim();
        const p1 = page.querySelector('#rg-password').value;
        const p2 = page.querySelector('#rg-password2').value;
        let ok = fieldError(page.querySelector('#rg-phone'), /^1\d{10}$/.test(phone) ? '' : '请输入 11 位手机号，用于核验通知。');
        ok = fieldError(page.querySelector('#rg-password'), p1.length >= 6 ? '' : '密码长度不得少于 6 位。') && ok;
        ok = fieldError(page.querySelector('#rg-password2'), p1 && p1 === p2 ? '' : '两次输入的密码不一致。') && ok;
        return ok;
      }
      if (i === 1) {
        const name = page.querySelector('#rg-name').value.trim();
        const idno = page.querySelector('#rg-id').value.trim();
        const region = page.querySelector('#rg-region').value.trim();
        const cap = page.querySelector('#rg-captcha').value.trim();
        let ok = fieldError(page.querySelector('#rg-name'), name.length >= 2 ? '' : '请填写与户籍登记一致的姓名。');
        ok = fieldError(page.querySelector('#rg-id'), idno.length >= 8 ? '' : '请填写身份核验号或户籍编号。') && ok;
        ok = fieldError(page.querySelector('#rg-region'), region ? '' : '请填写所属辖区，例如：天京市。') && ok;
        ok = fieldError(page.querySelector('#rg-captcha'), cap.toUpperCase() === captchaCode ? '' : '验证码不正确，请点击图形刷新。') && ok;
        return ok;
      }
      return true;
    };

    page.querySelector('[data-reg-next]')?.addEventListener('click', () => {
      if (!validate(0)) return;
      show(1);
      page.querySelector('#rg-name')?.focus({ preventScroll: true });
    });
    page.querySelector('[data-reg-prev]')?.addEventListener('click', () => { if (step > 0) show(step - 1); });

    let pendingSession = null;

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!validate(0) || !validate(1)) return;
      const agree = page.querySelector('#rg-agree');
      if (!agree.checked) { toast('请先阅读并同意服务条款与个人信息处理告知'); return; }
      const phone = page.querySelector('#rg-phone').value.trim();
      const person = page.querySelector('#rg-name').value.trim();
      const year = new Date().getFullYear();
      const no = 'TH-' + year + '-' + String(Math.floor(Math.random() * 9000) + 1000);
      const receipt = 'HD-' + year + '-' + String(Math.floor(Math.random() * 900000) + 100000);
      const accounts = getAccounts();
      accounts[phone] = {
        person, password:page.querySelector('#rg-password').value, roleKey:'citizen',
        state:'待审核', no, receipt, phone,
        identityStatus:'待审核', identityReceipt:receipt,
        identity:{ name:person, idNo:page.querySelector('#rg-id').value.trim(), region:page.querySelector('#rg-region').value.trim(), submittedAt:Date.now() }
      };
      writeJSON(ACCOUNTS_KEY, accounts);
      pendingSession = sessionFromAccount(accounts[phone]);
      page.querySelector('[data-done-no]').textContent = no;
      page.querySelector('[data-done-receipt]').textContent = receipt;
      page.querySelector('[data-done-name]').textContent = person;
      show(2);
    });

    page.querySelector('[data-reg-enter]')?.addEventListener('click', () => {
      if (pendingSession) setSession(pendingSession);
      syncChrome();
      if (location.hash === '#/account') refreshRoute();
      else location.hash = '#/account';
    });
  }

  function mountAccount(page) {
    const tab = page.dataset.acctTab || 'overview';
    page.querySelectorAll('[data-demo-alert]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); toast(el.dataset.demoAlert); });
    });

    page.querySelector('[data-demo-enter]')?.addEventListener('click', () => {
      setSession({ roleKey:'citizen', person:'沈砚清', no:'TH-2026-0871', state:'正常', demo:true, at:Date.now() });
      syncChrome();
      refreshRoute();
      toast('示例账户登录成功');
    });

    page.querySelector('[data-acct-logout]')?.addEventListener('click', () => {
      clearSession();
      syncChrome();
      toast('已退出账号');
      location.hash = '#/login';
    });

    page.querySelector('[data-acct-reset]')?.addEventListener('click', () => {
      clearSession();
      try { localStorage.removeItem(ACCOUNTS_KEY); } catch {}
      toast('本机演示数据已清除');
      syncChrome();
      setTimeout(() => { location.hash = '#/login'; }, 500);
    });

    /* 身份切换：只换内容，不跳地址 */
    page.querySelectorAll('[data-role-switch]').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = getSession();
        if (!s) return;
        const next = ROLES[btn.dataset.roleSwitch];
        if (!next) return;
        const updated = { roleKey:next.key, person:next.person, no:next.no, state:next.state, at:Date.now() };
        setSession(updated);
        remountAccount(page);
        syncChrome();
        toast('已切换为 ' + next.code + ' ' + next.name);
      });
    });

    page.querySelectorAll('[data-msg-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        page.querySelectorAll('[data-msg-filter]').forEach(b => b.classList.toggle('is-active', b === btn));
        const f = btn.dataset.msgFilter;
        page.querySelectorAll('[data-msg]').forEach(item => {
          const unread = item.classList.contains('is-unread');
          item.hidden = !(f === 'all' || (f === 'unread' && unread) || item.dataset.msg === f);
        });
      });
    });

    page.querySelectorAll('[data-2fa]').forEach(input => {
      input.addEventListener('change', () => toast(input.checked ? '已启用登录二次验证（演示）' : '已停用登录二次验证（演示）'));
    });

    const profileForm = page.querySelector('[data-profile-form]');
    profileForm?.addEventListener('submit', e => {
      e.preventDefault();
      const name = page.querySelector('#pf-name').value.trim();
      if (!name) { toast('姓名不得为空'); return; }
      const s = getSession();
      if (s) { s.person = name; setSession(s); }
      page.querySelectorAll('[data-bind="person"]').forEach(el => { el.textContent = name; });
      page.querySelectorAll('[data-bind="initial"]').forEach(el => { el.textContent = name.slice(0, 1); });
      syncChrome();
      toast('资料已保存（演示数据仅存于本机）');
    });
  }

  function remountAccount(page) {
    const tab = page.dataset.acctTab || 'overview';
    const fresh = htmlToNode(accountHtml(tab));
    if (!fresh) return;
    page.replaceWith(fresh);
    mountAccount(fresh);
  }

  function htmlToNode(str) {
    const tpl = document.createElement('template');
    tpl.innerHTML = str.trim();
    return tpl.content.firstElementChild;
  }

  /* ---------------- 页头账号位 ---------------- */
  function syncChrome() {
    const s = getSession();
    document.querySelectorAll('[data-account-entry]').forEach(a => {
      a.textContent = s ? '个人中心' : '登录 / 注册';
      a.setAttribute('aria-label', s ? '进入个人中心' : '登录或注册门户账号');
    });
    document.querySelectorAll('[data-pill-user]').forEach(el => {
      el.setAttribute('aria-label', s ? (s.person + ' · 个人中心') : '登录或注册');
      el.classList.toggle('is-user', Boolean(s));
      if (s) {
        // 记下原始图标节点本身，不序列化成字符串：避免把静态外壳 HTML 再解析一遍
        if (!el._originNodes) el._originNodes = [...el.childNodes].map(node => node.cloneNode(true));
        el.textContent = (s.person || '?').slice(0, 1);
        el.style.fontFamily = 'var(--acct-serif, serif)';
        el.style.fontSize = '13px';
      } else if (el._originNodes) {
        el.replaceChildren(...el._originNodes.map(node => node.cloneNode(true)));
        el.style.fontFamily = '';
        el.style.fontSize = '';
      }
    });
  }

  function refreshRoute() {
    if (window.PORTAL_ACCOUNT?.refresh) window.PORTAL_ACCOUNT.refresh();
  }

  function reactHost(tab) {
    const update = patch => {
      const current = getSession();
      if (!current) return null;
      const next = { ...current, ...patch, at:Date.now() };
      setSession(next);
      const accounts = getAccounts();
      const key = current.phone || Object.keys(accounts).find(k => accounts[k].no === current.no);
      if (key && accounts[key]) {
        accounts[key] = { ...accounts[key], ...patch };
        writeJSON(ACCOUNTS_KEY, accounts);
      }
      syncChrome();
      return next;
    };
    return {
      session: getSession(),
      initialTab: TAB_IDS.includes(tab) ? tab : 'overview',
      onRoleSwitch(key) {
        if (!getSession()?.demo) return;
        const next = ROLES[key];
        if (next) update({ roleKey:key, person:next.person, no:next.no, state:next.state });
      },
      onIdentitySubmit(payload) {
        const current = getSession();
        if (!current) return { ok:false, message:'登录状态已失效，请重新登录' };
        if (current.identityStatus === '已通过') return { ok:false, message:'实名信息已通过核验，不能重复提交' };
        const name = String(payload?.name || '').trim();
        const idNo = String(payload?.idNo || '').trim();
        const region = String(payload?.region || '').trim();
        if (name.length < 2) return { ok:false, message:'请填写与户籍登记一致的姓名' };
        if (idNo.length < 8) return { ok:false, message:'请填写有效的身份核验号或户籍编号' };
        if (!region) return { ok:false, message:'请填写所属辖区' };
        const receipt = current.identityStatus === '待审核' && current.identityReceipt ? current.identityReceipt : reviewReceipt();
        const session = update({
          person:name, state:'待审核', identityStatus:'待审核', identityReceipt:receipt,
          identity:{ name, idNo, region, submittedAt:Date.now() }
        });
        return { ok:true, session, message:'实名信息已提交，审核结果生成前账号保持待审核状态' };
      },
      onSaveProfile(name) {
        update({ person:name });
      },
      onLogout() {
        clearSession();
        syncChrome();
        window.location.hash = '#/login';
      },
      onReset() {
        clearSession();
        try { localStorage.removeItem(ACCOUNTS_KEY); } catch {}
        syncChrome();
        window.location.hash = '#/login';
      },
    };
  }

  window.PORTAL_ACCOUNT = {
    html: { login: loginHtml, register: registerHtml, account: accountHtml },
    mount(view) {
      const auth = view.querySelector('.auth-page');
      if (auth) mountAuth(auth);
      const acct = view.querySelector('.acct-page');
      if (acct) mountAccount(acct);
      syncChrome();
    },
    syncChrome,
    reactHost,
    isAuthed: () => Boolean(getSession()),
    refresh: null,
    toast
  };
})();
