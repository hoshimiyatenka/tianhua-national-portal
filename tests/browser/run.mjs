#!/usr/bin/env node
/**
 * 浏览器回归验证（零第三方依赖）。
 *
 * 用法：
 *   node tests/browser/run.mjs              运行全部用例
 *   node tests/browser/run.mjs search       只跑名称匹配的用例
 *
 * 浏览器：优先读 PORTAL_BROWSER，其次在常见路径中查找 Edge / Chrome。
 * 输出：控制台逐条结果；失败时截图与状态写入 tests/browser/artifacts/。
 *
 * 用例只验证已实现的行为。新增功能时同步补用例，不改动被测页面。
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEVICES } from './devices.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEVICE = Object.fromEntries(DEVICES.map(device => [device.key, device]));
const viewportOf = key => DEVICE[key].viewport;
const ROOT = path.resolve(HERE, '../..');
const ARTIFACTS = path.join(HERE, 'artifacts');
const HTTP_PORT = Number(process.env.PORTAL_TEST_PORT || 8140 + Math.floor(Math.random() * 40));
const DEBUG_PORT = HTTP_PORT + 100;
const BASE = `http://127.0.0.1:${HTTP_PORT}`;
const FILTER = process.argv[2] || '';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function findBrowser() {
  if (process.env.PORTAL_BROWSER) return process.env.PORTAL_BROWSER;
  const candidates = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  const found = candidates.find(candidate => existsSync(candidate));
  if (!found) throw new Error('找不到浏览器，请设置 PORTAL_BROWSER');
  return found;
}

async function waitFor(check, { timeout = 10000, interval = 80, label = 'condition' } = {}) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try {
      last = await check();
      if (last) return last;
    } catch (error) {
      last = error.message;
    }
    await sleep(interval);
  }
  throw new Error(`等待超时：${label}（最后结果：${JSON.stringify(last)}）`);
}

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.errors = [];
    this.sessionId = null;
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', event => this.onMessage(event.data));
  }

  onMessage(raw) {
    const message = JSON.parse(raw);
    if (message.id && this.pending.has(message.id)) {
      const { resolve, reject } = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params.exceptionDetails;
      this.errors.push(detail.exception?.description || detail.text || 'script error');
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      this.errors.push(message.params.args.map(arg => arg.value ?? arg.description).join(' '));
    }
  }

  send(method, params = {}, sessionId = this.sessionId) {
    const id = ++this.nextId;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    const promise = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
    this.ws.send(JSON.stringify(payload));
    return promise;
  }

  async attach() {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    this.sessionId = sessionId;
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    return targetId;
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(`页面脚本错误：${result.exceptionDetails.exception?.description || result.exceptionDetails.text}`);
    }
    return result.result.value;
  }

  async viewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: width < 720,
    });
  }

  async open_(hash, { ready = '#view' } = {}) {
    this.errors.length = 0;
    await this.send('Page.navigate', { url: `${BASE}/${hash}` });
    await waitFor(() => this.evaluate(`(() => {
      const want = ${JSON.stringify(hash)};
      const now = location.hash;
      return now === want || now.startsWith(want + '/') || now.startsWith(want + '?');
    })()`), { label: `hash ${hash}` });
    await waitFor(() => this.evaluate(`(() => {
      const view = document.querySelector(${JSON.stringify(ready)});
      if (!view || !view.textContent.trim()) return false;
      if (document.querySelector('.view-loading')) return false;
      if (location.hash.indexOf('institutions') >= 0 && !document.querySelector('#org-list, .naval-command-page')) return false;
      return true;
    })()`), { label: `render ${hash}` });
    await sleep(120);
  }

  async rect(selector) {
    return this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, top: r.top, bottom: r.bottom };
    })()`);
  }

  async click(selector) {
    const box = await this.rect(selector);
    if (!box) throw new Error(`找不到可点击元素：${selector}`);
    const x = box.x + box.width / 2;
    const y = box.y + Math.min(box.height / 2, 20);
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(180);
  }

  async wheel(deltaY, selector = 'body') {
    const box = await this.rect(selector);
    const x = box ? box.x + Math.min(box.width / 2, 200) : 200;
    const y = box ? box.y + 100 : 120;
    await this.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY });
    await sleep(240);
  }

  async scrollTo(y) {
    await this.evaluate(`window.scrollTo(0, ${y})`);
    await sleep(160);
  }

  // 就地改地址：用于验证「无效组合被清掉后地址也跟着改」这类会重写 hash 的场景
  async setHash(hash) {
    await this.evaluate(`location.hash = ${JSON.stringify(hash)}`);
    await sleep(220);
  }

  async screenshot(name) {
    const result = await this.send('Page.captureScreenshot', { format: 'png' });
    mkdirSync(ARTIFACTS, { recursive: true });
    writeFileSync(path.join(ARTIFACTS, `${name}.png`), Buffer.from(result.data, 'base64'));
  }
}

async function startServer() {
  const server = spawn(process.env.PYTHON || 'python', ['-m', 'http.server', String(HTTP_PORT), '--bind', '127.0.0.1'], {
    cwd: ROOT, stdio: 'ignore', windowsHide: true,
  });
  await waitFor(async () => {
    try {
      const response = await fetch(`${BASE}/index.html`);
      return response.ok;
    } catch {
      return false;
    }
  }, { label: 'local http server', timeout: 15000 });
  return server;
}

async function startBrowser() {
  const profile = mkdtempSync(path.join(tmpdir(), 'portal-browser-'));
  const process_ = spawn(findBrowser(), [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${profile}`, `--remote-debugging-port=${DEBUG_PORT}`, 'about:blank',
  ], { stdio: 'ignore', windowsHide: true });
  const version = await waitFor(async () => {
    try {
      const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      return response.ok ? response.json() : false;
    } catch {
      return false;
    }
  }, { label: 'browser devtools', timeout: 20000 });
  const client = new Cdp(version.webSocketDebuggerUrl);
  await client.open();
  await client.attach();
  return { client, process: process_ };
}

const results = [];
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}（实际 ${JSON.stringify(actual)}，期望 ${JSON.stringify(expected)}）`);
}
function assertIncludes(text, needle, message) {
  if (!String(text).includes(needle)) throw new Error(`${message}（实际：${String(text).slice(0, 160)}）`);
}
function assertExcludes(text, needle, message) {
  if (String(text).includes(needle)) throw new Error(`${message}（实际：${String(text).slice(0, 160)}）`);
}

// 先滚到目标再点。页面开了平滑滚动，必须临时改回即时滚动再取坐标，
// 否则动画没停下来时量到的位置已经过期，点击会落到相邻行或空白处。
async function tap(cdp, selector) {
  await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const html = document.documentElement;
    const behavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    el.scrollIntoView({ block: 'center' });
    html.style.scrollBehavior = behavior;
    return true;
  })()`);
  await sleep(200);
  await cdp.click(selector);
}

async function fill(cdp, selector, value) {
  await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('找不到输入框：' + ${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(120);
}

async function assertAccountButtonReset(cdp, label) {
  const native = await cdp.evaluate(`(() => {
    const buttons = Array.from(document.querySelectorAll('.th-root button')).filter(el => el.getClientRects().length > 0);
    return buttons.map(el => {
      const style = getComputedStyle(el);
      return {
        text: el.textContent.replace(/\\s+/g, ' ').trim().slice(0, 40),
        appearance: style.appearance,
        background: style.backgroundColor,
        borderStyle: style.borderTopStyle,
      };
    }).filter(item => item.appearance !== 'none'
      || item.borderStyle === 'outset'
      || item.borderStyle === 'inset'
      || item.background === 'rgb(240, 240, 240)');
  })()`);
  assertEqual(native.length, 0, `${label}不得残留浏览器默认按钮样式：${JSON.stringify(native)}`);
}

async function waitForAccount(cdp, tab = 'overview', phrase = '') {
  const hash = tab === 'overview' ? '#/account' : `#/account/${tab}`;
  await waitFor(() => cdp.evaluate(`(() => {
    const root = document.querySelector('[data-account-react-root] .th-account-root');
    const active = document.querySelector('button[data-acct-tab="${tab}"]');
    const state = {
      hash: location.hash,
      root: !!root,
      current: active?.getAttribute('aria-current') || null,
      tabs: [...document.querySelectorAll('[data-acct-tab]')].map(el => ({ tab: el.dataset.acctTab, current: el.getAttribute('aria-current'), html: el.outerHTML.slice(0, 180) })),
      phrase: !!root && (!${JSON.stringify(phrase)} || root.textContent.includes(${JSON.stringify(phrase)})),
      api: !!window.PORTAL_ACCOUNT_REACT,
      host: !!window.PORTAL_ACCOUNT?.reactHost,
      authed: window.PORTAL_ACCOUNT?.isAuthed(),
      text: document.querySelector('#view')?.textContent.slice(0, 100),
    };
    if (state.hash === ${JSON.stringify(hash)} && state.root && state.current === 'page' && state.phrase) return state;
    throw new Error(JSON.stringify(state));
  })()`), { label: `React 个人中心 ${tab}` });
}

const cases = [
  {
    name: 'accessibility/skip-content-preserves-route',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      for (const route of ['#/institutions', '#/standards']) {
        await cdp.open_(route);
        const before = await cdp.evaluate('location.hash');
        await cdp.scrollTo(600);
        await cdp.evaluate(`document.querySelector('.skip').focus()`);
        await cdp.send('Input.dispatchKeyEvent', { type:'keyDown', key:'Enter', code:'Enter', windowsVirtualKeyCode:13 });
        await cdp.send('Input.dispatchKeyEvent', { type:'keyUp', key:'Enter', code:'Enter', windowsVirtualKeyCode:13 });
        await sleep(180);
        assertEqual(await cdp.evaluate('location.hash'), before, '跳到正文不得改写当前路由');
        assertEqual(await cdp.evaluate('document.activeElement.id'), 'view', '跳到正文后应聚焦正文容器');
      }
    },
  },
  {
    name: 'account/login-visual-layout',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/login');
      await sleep(800);
      const loginCopy = await cdp.evaluate(`document.querySelector('#view').textContent`);
      assertIncludes(loginCopy, '统一身份认证', '登录页应使用正式身份认证标题');
      assertIncludes(loginCopy, '授权访问', '登录页应说明授权访问用途');
      assertExcludes(loginCopy, '一键体验', '登录页不得保留口语化体验措辞');
      const desktop = await cdp.evaluate(`(() => {
        const brand = document.querySelector('.auth-brand').getBoundingClientRect();
        const main = document.querySelector('.auth-main').getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          split: brand.right <= main.left + 1 && brand.width > 400,
          fullHeight: document.querySelector('.auth-shell').getBoundingClientRect().height >= innerHeight,
          hiddenChrome: getComputedStyle(document.querySelector('.masthead')).display === 'none',
          glow: getComputedStyle(document.querySelector('.auth-brand'), '::before').animationName,
          indicator: getComputedStyle(document.querySelector('.auth-tabs'), '::before').transitionProperty,
        };
      })()`);
      assert(desktop.split, '桌面登录页应保留全屏双栏');
      assert(desktop.fullHeight, '桌面登录页应铺满视口高度');
      assert(desktop.hiddenChrome, '登录页应隐藏门户页头');
      assert(desktop.overflow <= 1, `桌面登录页不应横向溢出：${JSON.stringify(desktop)}`);
      assertEqual(desktop.glow, 'authGlow', '登录页应启用柔和的品牌光晕动效');
      assertIncludes(desktop.indicator, 'transform', '登录方式指示条应使用平滑位移动画');
      await cdp.screenshot('login-desktop');

      await tap(cdp, '[data-auth-tab="sms"]');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-auth-panel="sms"]').hidden === false && document.querySelector('[data-auth-panel="pwd"]').hidden === true`), { label: '短信登录面板' });
      await sleep(420);
      assertEqual(await cdp.evaluate(`document.querySelector('[data-auth-tab="sms"]').getAttribute('aria-selected')`), 'true', '短信验证标签应处于选中状态');
      assertEqual(await cdp.evaluate(`document.querySelector('.auth-panels').style.height`), '', '面板切换结束后应恢复自适应高度');
      await cdp.evaluate(`document.querySelector('[data-auth-tab="sms"]').click(); document.querySelector('[data-auth-tab="pwd"]').click(); document.querySelector('[data-auth-tab="sms"]').click()`);
      await sleep(450);
      assertEqual(await cdp.evaluate(`document.querySelector('[data-auth-panel="sms"]').hidden`), false, '快速切换后应保留最终选中的面板');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-auth-panel="pwd"]').hidden`), true, '快速切换后应隐藏另一个面板');
      await tap(cdp, '[data-auth-tab="pwd"]');
      await sleep(420);
      await tap(cdp, '[data-toggle-eye]');
      assertEqual(await cdp.evaluate(`document.querySelector('#al-password').type`), 'text', '密码显示按钮应切换输入类型');
      await tap(cdp, '[data-toggle-eye]');
      assertEqual(await cdp.evaluate(`document.querySelector('#al-password').type`), 'password', '密码显示按钮应可恢复隐藏');
      await tap(cdp, '[data-demo-login]');
      await waitForAccount(cdp, 'overview', '沈砚清');
      await tap(cdp, '[data-acct-logout]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/login' && !!document.querySelector('[data-auth-form="login"]')`), { label: '退出后返回登录页' });
      await sleep(500);

      const themeColors = [];
      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await tap(cdp, `[data-theme-button="${theme}"]`);
        const state = await cdp.evaluate(`(() => ({
          theme: document.documentElement.dataset.theme,
          overflow: document.documentElement.scrollWidth - innerWidth,
          color: getComputedStyle(document.querySelector('.auth-brand')).backgroundColor,
        }))()`);
        assertEqual(state.theme, theme, `登录页应切换到 ${theme} 主题`);
        assert(state.overflow <= 1, `${theme} 主题登录页不应横向溢出`);
        themeColors.push(state.color);
        await cdp.screenshot(`login-theme-${theme}`);
      }
      assertEqual(new Set(themeColors).size, 4, '四套主题应在登录页呈现不同品牌色');

      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await cdp.open_('#/login');
      const reduced = await cdp.evaluate(`(() => ({
        glow: getComputedStyle(document.querySelector('.auth-brand'), '::before').animationName,
        enter: getComputedStyle(document.querySelector('.ab-brand')).animationName,
        transition: getComputedStyle(document.querySelector('.auth-tabs'), '::before').transitionDuration,
      }))()`);
      assertEqual(reduced.glow, 'none', '减少动态效果时应关闭背景光晕');
      assertEqual(reduced.enter, 'none', '减少动态效果时应关闭入场动画');
      await tap(cdp, '[data-auth-tab="sms"]');
      assertEqual(await cdp.evaluate(`document.querySelector('.auth-panels').style.height`), '', '减少动态效果时不应执行面板高度动画');
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });

      await cdp.open_('#/register');
      await sleep(800);
      const registerCopy = await cdp.evaluate(`document.querySelector('#view').textContent`);
      assertIncludes(registerCopy, '门户账号登记', '注册页应使用正式账号登记标题');
      assertIncludes(registerCopy, '身份与职务信息另行核验', '注册页应明确身份与职务核验要求');
      assertExcludes(registerCopy, '认的是同一个人', '注册页不得保留文艺化表述');
      assertExcludes(registerCopy, '约需两分钟', '注册页不得保留非正式时长承诺');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-reg-panel]').length`), 3, '注册页应保留原有三步流程');
      await cdp.screenshot('register-desktop');

      await cdp.viewport(390, 844);
      await cdp.open_('#/login');
      await sleep(800);
      const mobile = await cdp.evaluate(`(() => {
        const brand = document.querySelector('.auth-brand').getBoundingClientRect();
        const main = document.querySelector('.auth-main').getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          stacked: brand.bottom <= main.top + 1,
          formWidth: document.querySelector('.auth-form').getBoundingClientRect().width,
          brandHeight: brand.height,
        };
      })()`);
      assert(mobile.stacked, '手机登录页应改为上下布局');
      assert(mobile.formWidth > 300, '手机登录表单应保留足够宽度');
      assert(mobile.brandHeight < 260, `手机品牌面板应保持紧凑：${mobile.brandHeight}px`);
      assert(mobile.overflow <= 1, `手机登录页不应横向溢出：${JSON.stringify(mobile)}`);
      await cdp.screenshot('login-mobile');
      await tap(cdp, '[data-auth-tab="sms"]');
      await sleep(420);
      assertEqual(await cdp.evaluate(`document.querySelector('[data-auth-panel="sms"]').hidden`), false, '手机端登录方式切换应正常工作');

      await cdp.viewport(320, 700);
      await cdp.open_('#/login');
      await sleep(700);
      assert((await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`)) <= 1, '320px 窄屏登录页不应横向溢出');
      await cdp.screenshot('login-mobile-compact');
      await cdp.open_('#/register');
      await sleep(700);
      assert((await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`)) <= 1, '320px 窄屏注册页不应横向溢出');
      await cdp.screenshot('register-mobile-compact');
      await cdp.open_('#/settings');
      await tap(cdp, '[data-theme-button="01-navy"]');
    },
  },
  {
    name: 'account/react-personal-center',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/login');
      await tap(cdp, '[data-demo-login]');
      await waitForAccount(cdp, 'overview', '沈砚清');
      const overview = await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`);
      assertIncludes(overview, '沈砚清，您好', '个人中心应使用正式问候');
      assertIncludes(overview, '当前账户类别', '个人中心应使用账户类别表述');
      assertIncludes(overview, '待处理事项', '个人中心应使用待处理事项表述');
      assertIncludes(overview, '当前授权概览', '个人中心应保留当前授权模块');
      assertIncludes(overview, '公众访问凭证', '个人中心应使用现代访问凭证名称');
      assertExcludes(overview, '在册', '个人中心不得保留在册表述');
      assertExcludes(overview, '待核', '个人中心不得保留待核表述');
      assertExcludes(overview, '你好', '个人中心不得保留口语化问候');
      assertExcludes(overview, '演示身份', '个人中心不得保留演示身份表述');
      assertExcludes(overview, '当前上下文', '个人中心不得保留当前上下文表述');
      const mounted = await cdp.evaluate(`(() => ({
        css: !!document.querySelector('link[data-account-react-style]'),
        grid: getComputedStyle(document.querySelector('.th-account-root .grid')).display,
        mainCount: document.querySelectorAll('main').length,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }))()`);
      assert(mounted.css, '个人中心样式应按需加载');
      assertEqual(mounted.grid, 'grid', 'Tailwind 布局样式必须进入生产产物');
      assertEqual(mounted.mainCount, 1, '个人中心不得嵌套第二个主内容 landmark');
      assert(mounted.overflow <= 1, `桌面个人中心不应横向溢出：${JSON.stringify(mounted)}`);
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.th-account-root [data-theme-button]').length`), 0, '个人中心不得提供原型主题预览工具条');
      await assertAccountButtonReset(cdp, '个人中心概览');
      const accountNo = await cdp.evaluate(`(() => {
        const el = document.querySelector('[data-account-no]');
        const style = getComputedStyle(el);
        return {
          text: el.textContent.trim(),
          background: style.backgroundColor,
          border: style.borderTopWidth,
          padding: style.paddingTop,
          color: style.color,
        };
      })()`);
      assertEqual(accountNo.text, 'TH-2026-0871', '身份卡应显示真实账号编号');
      assertEqual(accountNo.background, 'rgba(0, 0, 0, 0)', '账号编号不得呈现灰色禁用输入背景');
      assertEqual(accountNo.border, '0px', '账号编号不得保留按钮边框');
      assertEqual(accountNo.padding, '0px', '账号编号应保持文本按钮外观');
      assertEqual(accountNo.color, 'rgb(255, 255, 255)', '账号编号在身份卡上应清晰可读');
      await tap(cdp, '[data-account-no]');
      await waitFor(() => cdp.evaluate(`document.querySelector('.th-toast')?.textContent.includes('TH-2026-0871')`), { label: '复制账号编号提示' });
      await cdp.screenshot('account-personal-center-desktop');

      const todoList = await cdp.evaluate(`(() => {
        const items = Array.from(document.querySelectorAll('[data-todo-item]'));
        const firstStyle = getComputedStyle(items[0]);
        const secondStyle = getComputedStyle(items[1]);
        return {
          count: items.length,
          background: firstStyle.backgroundColor,
          borderWidth: firstStyle.borderTopWidth,
          borderStyle: firstStyle.borderTopStyle,
          separatorWidth: secondStyle.borderTopWidth,
          separatorColor: secondStyle.borderTopColor,
          cardBorderColor: getComputedStyle(items[0].closest('.th-card')).borderTopColor,
        };
      })()`);
      assertEqual(todoList.count, 3, '待处理事项应保留三条演示记录');
      assertEqual(todoList.background, 'rgba(0, 0, 0, 0)', '待办条目不得继承浏览器灰色背景');
      assertEqual(todoList.borderWidth, '0px', '待办条目不得保留浏览器凸起边框');
      assertEqual(todoList.borderStyle, 'none', '待办条目应使用无边框列表样式');
      assertEqual(todoList.separatorWidth, '1px', '待办条目之间应使用细线分隔');
      assertEqual(todoList.separatorColor, todoList.cardBorderColor, '待办分隔线应继承主题卡片边框色');
      await tap(cdp, '[data-todo-item]');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-todo-item]').getAttribute('aria-pressed') === 'true'`), { label: '标记待办已办结' });
      assertIncludes(await cdp.evaluate(`getComputedStyle(document.querySelector('[data-todo-item] .line-through')).textDecorationLine`), 'line-through', '已办结待办应保留删除线状态');
      await tap(cdp, '[data-todo-item]');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-todo-item]').getAttribute('aria-pressed') === 'false'`), { label: '恢复待办未办结' });

      const themeColors = [];
      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await cdp.open_('#/settings');
        await tap(cdp, `.theme-card[data-theme-button="${theme}"]`);
        await cdp.open_('#/account');
        await waitForAccount(cdp, 'overview', '沈砚清');
        const state = await cdp.evaluate(`({
          theme: document.documentElement.dataset.theme,
          saved: localStorage.getItem('tiangong.portal.theme'),
          brand: getComputedStyle(document.querySelector('.th-account-root')).getPropertyValue('--p-brand').trim().toLowerCase(),
          expected: window.PORTAL_THEMES.find((item) => item.id === document.documentElement.dataset.theme).brand.toLowerCase(),
          previews: document.querySelectorAll('.th-account-root [data-theme-button]').length,
          overflow: document.documentElement.scrollWidth - innerWidth,
        })`);
        assertEqual(state.theme, theme, `个人中心应消费设置页选中的 ${theme} 主题`);
        assertEqual(state.saved, theme, `${theme} 主题应写入本机偏好`);
        assertEqual(state.brand, state.expected, `${theme} 主题应直接继承正式门户主题变量`);
        assertEqual(state.previews, 0, `${theme} 主题下不得出现原型主题预览工具条`);
        assert(state.overflow <= 1, `${theme} 主题个人中心不应横向溢出`);
        themeColors.push(state.brand);
        await cdp.screenshot(`account-theme-${theme}`);
      }
      assertEqual(new Set(themeColors).size, 4, '四套主题应在个人中心呈现不同品牌色');
      await cdp.open_('#/settings');
      await tap(cdp, '.theme-card[data-theme-button="01-navy"]');
      await cdp.open_('#/account');
      await waitForAccount(cdp, 'overview', '沈砚清');

      const tabChecks = [
        ['profile', '权威身份信息'],
        ['security', '登录凭据'],
        ['permission', '可执行操作'],
        ['message', '消息通知'],
        ['favorite', '收藏内容'],
        ['overview', '待处理事项'],
      ];
      for (const [tab, phrase] of tabChecks) {
        await tap(cdp, `button[data-acct-tab="${tab}"]`);
        await waitForAccount(cdp, tab, phrase);
        await assertAccountButtonReset(cdp, `个人中心${tab}页签`);
      }

      await tap(cdp, 'button[data-acct-tab="permission"]');
      await waitForAccount(cdp, 'permission', '可执行操作');
      const permission = await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`);
      for (const phrase of ['访问权限', '当前账户类别', '可执行操作', '资源范围', '明确禁止操作']) {
        assertIncludes(permission, phrase, `权限页应保留${phrase}模块`);
      }
      await cdp.evaluate(`Array.from(document.querySelectorAll('.th-root button')).find(el => el.textContent.trim() === '申请变更授权').click()`);
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.th-modal')`), { label: '申请变更授权弹窗' });
      await assertAccountButtonReset(cdp, '申请变更授权弹窗');
      await cdp.evaluate(`Array.from(document.querySelectorAll('.th-modal button')).find(el => el.textContent.trim() === '取消').click()`);
      await waitFor(() => cdp.evaluate(`!document.querySelector('.th-modal')`), { label: '关闭申请变更授权弹窗' });

      await tap(cdp, '[data-role-switch="clerk"]');
      await waitForAccount(cdp, 'permission', '陆知白');
      assertEqual(await cdp.evaluate(`JSON.parse(localStorage.getItem('tiangong.portal.account.session')).roleKey`), 'clerk', '角色切换应同步登录态');
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`), '承办科员', '承办科员账户名称应保留');

      await tap(cdp, 'button[data-acct-tab="profile"]');
      await waitForAccount(cdp, 'profile', '权威身份信息');
      const profile = await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`);
      assertIncludes(profile, '承办科员', '身份信息应使用当前账户类别表述');
      assertIncludes(profile, '职业状态', '个人资料应使用职业状态字段');
      assertExcludes(profile, '在业人员', '个人资料不得保留在业人员表述');
      await fill(cdp, '[data-profile-form] input[type="text"]', '陆知白·测试');
      await tap(cdp, '[data-profile-form] button[type="submit"]');
      await waitFor(() => cdp.evaluate(`JSON.parse(localStorage.getItem('tiangong.portal.account.session')).person === '陆知白·测试'`), { label: '保存个人资料' });
      await cdp.open_('#/account/profile');
      await waitForAccount(cdp, 'profile', '陆知白·测试');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-profile-form] input[type="text"]').value`), '陆知白·测试', '姓名保存后应在重新载入时恢复');
      await fill(cdp, '[data-profile-form] input[type="text"]', '陆知白');
      await tap(cdp, '[data-profile-form] button[type="submit"]');

      await tap(cdp, 'button[data-acct-tab="security"]');
      await waitForAccount(cdp, 'security', '登录凭据');
      const twoFAInitial = await cdp.evaluate(`(() => {
        const input = document.querySelector('[data-2fa]');
        return {
          role: input.getAttribute('role'),
          checked: input.checked,
          stars: document.querySelectorAll('.th-2fa-star').length,
          clouds: document.querySelectorAll('.th-2fa-cloud').length,
          cloudAnimation: getComputedStyle(document.querySelector('.th-2fa-cloud')).animationName,
        };
      })()`);
      assertEqual(twoFAInitial.role, 'switch', '二次验证应保留可访问的开关语义');
      assertEqual(twoFAInitial.checked, false, '二次验证初始状态应为关闭');
      assertEqual(twoFAInitial.stars, 4, '二次验证开关应保留四颗星光元素');
      assertEqual(twoFAInitial.clouds, 6, '二次验证开关应保留六朵云元素');
      assertEqual(twoFAInitial.cloudAnimation, 'th2faCloudMove', '二次验证开关应保留云朵循环动效');
      await tap(cdp, '[data-2fa]');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-2fa]').checked && getComputedStyle(document.querySelector('.th-2fa-stars')).opacity === '1'`), { label: '二次验证开启动效' });
      const twoFAEnabled = await cdp.evaluate(`(() => ({
        checked: document.querySelector('[data-2fa]').checked,
        ariaChecked: document.querySelector('[data-2fa]').getAttribute('aria-checked'),
        animation: getComputedStyle(document.querySelector('.th-2fa-sun-moon')).animationName,
        starAnimation: getComputedStyle(document.querySelector('.th-2fa-star')).animationName,
      }))()`);
      assertEqual(twoFAEnabled.checked, true, '登录二次验证开关应可开启');
      assertEqual(twoFAEnabled.ariaChecked, 'true', '二次验证开启状态应同步到可访问性属性');
      assertEqual(twoFAEnabled.animation, 'th2faRotateCenter', '开启时应播放日夜旋转动效');
      assertEqual(twoFAEnabled.starAnimation, 'th2faStarTwinkle', '开启后星光应继续闪烁');
      await tap(cdp, '[data-2fa]');
      await waitFor(() => cdp.evaluate(`!document.querySelector('[data-2fa]').checked && getComputedStyle(document.querySelector('.th-2fa-stars')).opacity === '0'`), { label: '二次验证关闭动效' });
      assertEqual(await cdp.evaluate(`document.querySelector('[data-2fa]').getAttribute('aria-checked')`), 'false', '二次验证关闭状态应同步到可访问性属性');
      await cdp.evaluate(`Array.from(document.querySelectorAll('.th-root button')).find(el => el.textContent.trim() === '修改密码').click()`);
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.th-modal')`), { label: '修改密码弹窗' });
      await assertAccountButtonReset(cdp, '修改密码弹窗');
      await cdp.evaluate(`Array.from(document.querySelectorAll('.th-modal button')).find(el => el.textContent.trim() === '取消').click()`);
      await waitFor(() => cdp.evaluate(`!document.querySelector('.th-modal')`), { label: '关闭修改密码弹窗' });

      await tap(cdp, 'button[data-acct-tab="message"]');
      await waitForAccount(cdp, 'message', '消息通知');
      await fill(cdp, '[data-message-search]', '安全');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('[data-message-item]').length === 1`), { label: '消息检索' });
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-message-item]').textContent`), '账号安全提示', '消息检索应命中安全通知');
      await fill(cdp, '[data-message-search]', '');
      await tap(cdp, '[data-message-filter="系统"]');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-message-item]').length`), 2, '系统消息筛选应保留两条记录');

      await tap(cdp, 'button[data-acct-tab="favorite"]');
      await waitForAccount(cdp, 'favorite', '收藏内容');
      await fill(cdp, '[data-favorite-search]', '公报');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('[data-favorite-item]').length === 1`), { label: '收藏检索' });
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-favorite-item]').textContent`), '第 47 期国家公报', '收藏检索应命中公报条目');

      await tap(cdp, 'button[data-acct-tab="profile"]');
      await waitForAccount(cdp, 'profile', '权威身份信息');
      await tap(cdp, 'button[data-acct-tab="security"]');
      await waitForAccount(cdp, 'security', '登录凭据');
      await cdp.evaluate(`history.back()`);
      await waitForAccount(cdp, 'profile', '权威身份信息');
      assertEqual(await cdp.evaluate(`location.hash`), '#/account/profile', '浏览器后退应恢复个人资料页签');

      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-acct-pending]')`), false, '个人中心不得提供待审核状态预览开关');

      await cdp.viewport(390, 844);
      await cdp.open_('#/account');
      await waitForAccount(cdp, 'overview', '陆知白');
      assert((await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`)) <= 1, '手机个人中心不应横向溢出');
      await cdp.screenshot('account-personal-center-mobile');
      await tap(cdp, '[data-acct-menu]');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-acct-menu]').getAttribute('aria-expanded')`), 'true', '手机端个人中心菜单应可展开');
      await assertAccountButtonReset(cdp, '手机端个人中心菜单');
      const sidebar = await cdp.evaluate(`(() => {
        const role = document.querySelector('[data-role-switch="citizen"]');
        const admin = document.querySelector('[data-role-switch="admin"]');
        const tab = document.querySelector('button[data-acct-tab="overview"]');
        return {
          roleFont: getComputedStyle(role).fontSize,
          roleBorder: parseFloat(getComputedStyle(role).borderTopWidth),
          roleHeight: role.getBoundingClientRect().height,
          adminHeight: admin.getBoundingClientRect().height,
          tabFont: getComputedStyle(tab).fontSize,
          tabBorder: parseFloat(getComputedStyle(tab).borderTopWidth),
          tabHeight: tab.getBoundingClientRect().height,
        };
      })()`);
      assertEqual(sidebar.roleFont, '12px', '角色切换应使用目标稿的 12px 字号');
      assertEqual(sidebar.roleBorder, 0, '角色切换不得保留浏览器边框');
      assert(sidebar.roleHeight <= 32, `角色切换按钮应保持紧凑高度：${JSON.stringify(sidebar)}`);
      assert(Math.abs(sidebar.adminHeight - sidebar.roleHeight) <= 1, '系统管理员角色标签不得换行');
      assertEqual(sidebar.tabFont, '14px', '侧栏导航应使用目标稿的 14px 字号');
      assertEqual(sidebar.tabBorder, 0, '侧栏导航不得保留浏览器边框');
      assert(sidebar.tabHeight <= 44, `侧栏导航应保持目标稿高度：${JSON.stringify(sidebar)}`);
      await cdp.screenshot('account-mobile-menu');

      await cdp.viewport(320, 720);
      for (const tab of ['profile', 'security', 'permission', 'message', 'favorite', 'overview']) {
        if (await cdp.evaluate(`document.querySelector('[data-acct-menu]').getAttribute('aria-expanded') !== 'true'`)) {
          await tap(cdp, '[data-acct-menu]');
        }
        await tap(cdp, `button[data-acct-tab="${tab}"]`);
        await waitForAccount(cdp, tab);
        assert((await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`)) <= 1, `320px 手机个人中心 ${tab} 页签不应横向溢出`);
      }
      await tap(cdp, '[data-acct-menu]');
      await tap(cdp, '[data-acct-logout]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/login' && !!document.querySelector('[data-auth-form="login"]')`), { label: '退出个人中心' });
      assertEqual(await cdp.evaluate(`!!document.querySelector('link[data-account-react-style]')`), false, '离开个人中心后应卸载专属样式');

      await cdp.evaluate(`localStorage.setItem('tiangong.portal.account.session', JSON.stringify({ roleKey:'citizen', person:'沈砚清', no:'TH-2026-0871', state:'待核', at:Date.now() }))`);
      await cdp.open_('#/account');
      await waitForAccount(cdp, 'overview', '账号待审核');
      const pending = await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`);
      assertIncludes(pending, '账号待审核', '旧待核状态应显示为账号待审核');
      assertIncludes(pending, '待审核期间暂无访问记录', '待审核空状态应使用规范表述');
      assertExcludes(pending, '在册', '待审核页面不得保留在册表述');
      assertExcludes(pending, '待核', '旧状态值不得直接显示给用户');
      await cdp.screenshot('account-pending-mobile');

      await cdp.viewport(1440, 900);
      await cdp.open_('#/login');
      await tap(cdp, '[data-demo-login]');
      await waitForAccount(cdp, 'overview', '沈砚清');
      await tap(cdp, '[data-acct-reset]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/login' && !localStorage.getItem('tiangong.portal.account.session') && !localStorage.getItem('tiangong.portal.account.accounts')`), { label: '重置本机演示数据' });
    },
  },
  {
    name: 'account/identity-review-lifecycle',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/login');
      await cdp.evaluate(`localStorage.removeItem('tiangong.portal.account.session'); localStorage.removeItem('tiangong.portal.account.accounts')`);
      await cdp.open_('#/login');
      await fill(cdp, '#al-account', '13900001111');
      await fill(cdp, '#al-password', 'thdemo2026');
      await tap(cdp, '[data-auth-form="login"] button[type="submit"]');
      await waitFor(() => cdp.evaluate(`document.querySelector('.auth-error').textContent.includes('未查询到该账号')`), { label: '未登记账号拒绝登录' });
      assertEqual(await cdp.evaluate(`!!localStorage.getItem('tiangong.portal.account.session')`), false, '登录失败不得创建正常会话');

      await cdp.open_('#/register');
      await fill(cdp, '#rg-phone', '13800138000');
      await fill(cdp, '#rg-password', 'thdemo2026');
      await fill(cdp, '#rg-password2', 'thdemo2026');
      await tap(cdp, '[data-reg-next]');
      await fill(cdp, '#rg-name', '林砚舟');
      await fill(cdp, '#rg-id', 'TJ-2026-110093');
      await fill(cdp, '#rg-region', '天京市东城区');
      await fill(cdp, '#rg-captcha', await cdp.evaluate(`document.querySelector('.auth-captcha').textContent`));
      await tap(cdp, '#rg-agree');
      await tap(cdp, '[data-auth-form="register"] button[type="submit"]');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-done-name]')?.textContent === '林砚舟'`), { label: '登记完成' });

      const registered = await cdp.evaluate(`(() => {
        const account = JSON.parse(localStorage.getItem('tiangong.portal.account.accounts'))['13800138000'];
        return { ...account, displayedReceipt: document.querySelector('[data-done-receipt]').textContent };
      })()`);
      assertEqual(registered.state, '待审核', '新注册账号必须处于待审核状态');
      assertEqual(registered.identityStatus, '待审核', '注册实名材料必须进入审核流程');
      assertEqual(registered.identity.name, '林砚舟', '注册姓名必须持久化');
      assertEqual(registered.identity.idNo, 'TJ-2026-110093', '注册身份核验号必须持久化');
      assertEqual(registered.identity.region, '天京市东城区', '注册所属辖区必须持久化');
      assertIncludes(registered.identityReceipt, 'HD-2026-', '实名材料必须生成审核回执');
      assertEqual(registered.displayedReceipt, registered.identityReceipt, '完成页应显示真实审核回执');

      await tap(cdp, '[data-reg-enter]');
      await waitForAccount(cdp, 'overview', '林砚舟');
      const pendingOverview = await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`);
      assertIncludes(pendingOverview, '账号待审核', '注册后个人中心应显示待审核');
      assertIncludes(pendingOverview, '访问凭证未签发', '待审核账号不得显示已签发凭证');
      assertIncludes(pendingOverview, '实名信息审核中', '待处理事项应反映实名材料审核状态');
      assertIncludes(pendingOverview, registered.identityReceipt, '待处理事项应显示审核回执');
      assertExcludes(pendingOverview, 'IC-CI', '待审核账号不得显示公众业务凭证');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-role-switch]')`), false, '真实注册账号不得切换演示角色');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-acct-pending]')`), false, '真实账号不得使用状态预览开关');

      await tap(cdp, 'button[data-acct-tab="profile"]');
      await waitForAccount(cdp, 'profile', '实名身份核验');
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-identity-review]').textContent`), registered.identityReceipt, '个人资料应显示实名审核回执');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-identity-form]')`), false, '已提交实名材料不得重复提交');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-profile-form] input[type="tel"]').value`), '138****8000', '个人资料应使用真实注册手机号脱敏显示');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-identity-detail="所属辖区"]').textContent.includes('天京市东城区')`), true, '个人资料应显示真实登记辖区');

      await tap(cdp, '[data-acct-logout]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/login' && !!document.querySelector('[data-auth-form="login"]')`), { label: '退出待审核账号' });
      await fill(cdp, '#al-account', registered.no);
      await fill(cdp, '#al-password', 'thdemo2026');
      await tap(cdp, '[data-auth-form="login"] button[type="submit"]');
      await waitForAccount(cdp, 'overview', '林砚舟');
      const restored = await cdp.evaluate(`JSON.parse(localStorage.getItem('tiangong.portal.account.session'))`);
      assertEqual(restored.state, '待审核', '重新登录必须恢复待审核状态');
      assertEqual(restored.identityStatus, '待审核', '重新登录必须恢复实名审核状态');
      assertEqual(restored.identityReceipt, registered.identityReceipt, '重新登录必须恢复原审核回执');
      assertEqual(restored.identity.idNo, registered.identity.idNo, '重新登录必须恢复已提交身份材料');

      await tap(cdp, 'button[data-acct-tab="permission"]');
      await waitForAccount(cdp, 'permission', '可执行操作');
      const pendingPermission = await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`);
      assertIncludes(pendingPermission, '未签发', '权限页不得显示已签发凭证');
      assertIncludes(pendingPermission, '仅公开内容', '待审核账号密级上限应为仅公开内容');
      assertExcludes(pendingPermission, '已授权', '待审核账号不得具有业务操作授权');
      const domainStates = await cdp.evaluate(`[...document.querySelectorAll('[data-domain-status]')].map(el => el.textContent.trim())`);
      assertEqual(domainStates.filter(label => label === '公开可阅').length, 5, '待审核账号仅可访问五个公开资源范围');
      assert(domainStates.every(label => label === '公开可阅' || label === '无权'), `待审核账号不得保留业务范围权限：${domainStates.join('、')}`);
      const operationStates = await cdp.evaluate(`[...document.querySelectorAll('[data-operation-status]')].map(el => el.textContent.trim())`);
      assertEqual(operationStates.length, 8, '权限页应完整列出八类操作');
      assert(operationStates.every(label => label === '未启用'), '待审核账号八类业务操作均不得启用');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-auth-request]')`), false, '待审核账号不得申请变更授权');
      await cdp.screenshot('account-registered-pending');

      await tap(cdp, 'button[data-acct-tab="favorite"]');
      await waitForAccount(cdp, 'favorite', '待审核期间收藏功能暂不可用');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-favorite-item]').length`), 0, '待审核账号不得访问演示收藏数据');

      await cdp.evaluate(`(() => {
        const accountKey = 'tiangong.portal.account.accounts';
        const sessionKey = 'tiangong.portal.account.session';
        const accounts = JSON.parse(localStorage.getItem(accountKey));
        const session = JSON.parse(localStorage.getItem(sessionKey));
        accounts['13800138000'] = { ...accounts['13800138000'], state:'正常', identityStatus:'已通过', reviewedAt:Date.now() };
        localStorage.setItem(accountKey, JSON.stringify(accounts));
        localStorage.setItem(sessionKey, JSON.stringify({ ...session, state:'正常', identityStatus:'已通过', reviewedAt:Date.now() }));
      })()`);
      await cdp.open_('#/account/profile');
      await waitForAccount(cdp, 'profile', '权威身份信息');
      const approved = await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`);
      assertIncludes(approved, '已通过', '外部审核通过后应显示实名已通过');
      assertExcludes(approved, '账号待审核', '审核通过后应移除待审核横幅');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-identity-review]')`), false, '审核通过后不再显示待审核核验卡');
      await tap(cdp, 'button[data-acct-tab="permission"]');
      await waitForAccount(cdp, 'permission', '可执行操作');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-auth-request]')`), true, '审核通过后应允许申请变更授权');
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-account-react-root]').textContent`), 'IC-CI', '审核通过后应恢复公民访问凭证');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-role-switch]')`), false, '审核通过不得把真实账号变成演示账号');

      await cdp.evaluate(`localStorage.setItem('tiangong.portal.account.session', JSON.stringify({ roleKey:'citizen', person:'沈砚清', no:'TH-2026-0871', state:'待核', at:Date.now() }))`);
      await cdp.open_('#/account/profile');
      await waitForAccount(cdp, 'profile', '实名身份核验');
      assertEqual(await cdp.evaluate(`!!document.querySelector('[data-identity-form]')`), true, '历史待核会话应能补充实名材料');
      await fill(cdp, '[data-identity-name]', '沈砚清');
      await fill(cdp, '[data-identity-id]', 'short');
      await fill(cdp, '[data-identity-region]', '天京市');
      await tap(cdp, '[data-identity-submit]');
      await waitFor(() => cdp.evaluate(`document.querySelector('.th-toast')?.textContent.includes('有效的身份核验号')`), { label: '实名材料边界校验' });
      assertEqual(await cdp.evaluate(`JSON.parse(localStorage.getItem('tiangong.portal.account.session')).identityStatus || '未提交'`), '未提交', '无效材料不得进入审核');
      await fill(cdp, '[data-identity-id]', 'TH-HU-2026-0871');
      await tap(cdp, '[data-identity-submit]');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-identity-detail="审核回执编号"]')?.textContent.includes('HD-2026-')`), { label: '实名材料提交回执' });
      const submitted = await cdp.evaluate(`JSON.parse(localStorage.getItem('tiangong.portal.account.session'))`);
      assertEqual(submitted.state, '待审核', '历史待核会话提交后应规范为待审核');
      assertEqual(submitted.identityStatus, '待审核', '实名提交应进入审核中而非自动通过');
      assertEqual(submitted.identity.idNo, 'TH-HU-2026-0871', '补充实名材料应持久化到会话');
      assertIncludes(submitted.identityReceipt, 'HD-2026-', '补充实名材料应生成审核回执');
      await cdp.open_('#/account/profile');
      await waitForAccount(cdp, 'profile', '实名身份核验');
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-identity-review]').textContent`), submitted.identityReceipt, '刷新后应恢复实名审核回执');
      await cdp.screenshot('account-identity-submitted');
    },
  },
  {
    name: 'standards/tianyuan-effective-date',
    async run(cdp) {
      await cdp.open_('#/standards');
      const text = await cdp.evaluate(`document.querySelector('#view').textContent`);
      assertIncludes(text, '天元元年 1 月 1 日', '标准封面应显示天元纪元施行日期');
      assertIncludes(text, '本标准自天元元年 1 月 1 日起施行', '施行条款应使用同一日期');
      assertIncludes(text, '自天元元年一月一日起', '样张说明应同步施行日期');
      assertExcludes(text, '2026 年 12 月 1 日', '不得保留旧施行日期');
      assertExcludes(text, '自本年十二月一日起', '样张不得保留旧相对日期');
    },
  },
  {
    name: 'publications/new-layout',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/standards');
      const standard = await cdp.evaluate(`(() => {
        const toc = document.querySelector('.std-toc').getBoundingClientRect();
        const article = document.querySelector('.std-article').getBoundingClientRect();
        const clauses = [...document.querySelectorAll('.std-clause')];
        const tabs = document.querySelector('.publication-tabs .wrap');
        return {
          title: document.querySelector('.std-cover-card h1').textContent.trim(),
          fields: document.querySelectorAll('.std-cover-card .publication-meta dt').length,
          tabs: document.querySelectorAll('.std-plate').length,
          clauses: clauses.length,
          containedClauses: clauses.filter(el => el.parentElement.classList.contains('std-article')).length,
          visibleClauses: clauses.filter(el => el.getClientRects().length && getComputedStyle(el).display !== 'none').length,
          separate: toc.right < article.left,
          tabDisplay: getComputedStyle(tabs).display,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      })()`);
      assertEqual(standard.title, '天华帝国国家标准公开库', '国家标准应使用新版公开库标题');
      assertEqual(standard.fields, 5, '标准封面应保留五项元数据');
      assertEqual(standard.tabs, 4, '标准分册应保留四个横向入口');
      assertEqual(standard.clauses, 8, '文书格式应保留八条连续正文');
      assertEqual(standard.containedClauses, 8, '全部条款必须留在标准正文容器内');
      assertEqual(standard.visibleClauses, 8, '八条正文应同时可见，不再逐条切换');
      assert(standard.separate, '桌面标准目录应位于正文左侧');
      assertEqual(standard.tabDisplay, 'flex', '标准分册应横向排列');
      assert(standard.overflow <= 1, `标准桌面页横向溢出 ${standard.overflow}px`);
      await cdp.screenshot('publication-standards-desktop');

      await cdp.open_('#/standards/clause-3');
      await waitFor(() => cdp.evaluate(`location.hash === '#/standards/clause-3' && document.querySelector('.std-clause.is-on')?.id === 'clause-3'`), { label: '标准第三条深链接' });
      await sleep(500);
      const clauseTop = await cdp.evaluate(`Math.round(document.querySelector('#clause-3').getBoundingClientRect().top)`);
      assert(clauseTop >= 0 && clauseTop < 220, `标准深链接未滚动到目标条款：${clauseTop}`);
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.std-clause').length`), 8, '深链接不应隐藏其他条款');

      await cdp.open_('#/standards/measure');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-cover-number]')?.textContent === 'TH/GB 002' && document.querySelector('.book-head h2')?.textContent.includes('计量')`), { label: '待编计量分册' });
      assertEqual(await cdp.evaluate(`document.querySelector('[data-cover-status]').textContent`), '编制中', '待编分册封面状态应同步');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-cover-date]').textContent`), '尚未公布', '待编分册不得虚构施行日期');

      await cdp.viewport(390, 844);
      await cdp.open_('#/standards');
      const mobile = await cdp.evaluate(`(() => {
        const tabs = document.querySelector('.publication-tabs .wrap');
        const article = document.querySelector('.std-article').getBoundingClientRect();
        const sample = document.querySelector('#clause-7 .specimen').getBoundingClientRect();
        return { overflow: document.documentElement.scrollWidth - innerWidth, scrollable: tabs.scrollWidth > tabs.clientWidth, containment: getComputedStyle(tabs).overflowX, sampleContained: sample.left >= article.left && sample.right <= article.right + 1 };
      })()`);
      assert(mobile.scrollable, '手机标准分册应在自身容器内横向滚动');
      assertEqual(mobile.containment, 'auto', '手机标准分册应启用容器内滚动');
      assert(mobile.sampleContained, `手机文书样张不得溢出正文容器：${JSON.stringify(mobile)}`);
      assert(mobile.overflow <= 1, `标准手机页不应整页横向溢出：${JSON.stringify(mobile)}`);
      await cdp.screenshot('publication-standards-mobile');
      await cdp.open_('#/standards/clause-7');
      await sleep(500);
      await cdp.screenshot('publication-standards-clause-7-mobile');

      await cdp.viewport(1440, 900);
      await cdp.open_('#/governance');
      const governance = await cdp.evaluate(`(() => {
        const toc = document.querySelector('.governance-layout .reading-toc').getBoundingClientRect();
        const article = document.querySelector('.governance-article').getBoundingClientRect();
        return {
          title: document.querySelector('.governance-cover h1').textContent.trim(),
          fields: document.querySelectorAll('.governance-cover .publication-meta dt').length,
          tabs: document.querySelectorAll('.governance-tab').length,
          chapters: document.querySelectorAll('.governance-article .chapter-block[id]').length,
          progress: document.querySelectorAll('.governance-reading .reading-progress').length,
          separate: toc.right < article.left,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      })()`);
      assertEqual(governance.title, '天华帝国国家制度概览', '国家制度应使用新版公开库标题');
      assertEqual(governance.fields, 5, '国家制度封面应展示五项元数据');
      assertEqual(governance.tabs, 7, '国家制度应保留七个章节入口');
      assertEqual(governance.chapters, 7, '国家制度应保留七章连续正文');
      assertEqual(governance.progress, 1, '国家制度应保留一条阅读进度');
      assert(governance.separate, '桌面国家制度目录应位于正文左侧');
      assert(governance.overflow <= 1, `国家制度桌面页横向溢出 ${governance.overflow}px`);
      await cdp.screenshot('publication-governance-desktop');

      await cdp.viewport(390, 844);
      await cdp.open_('#/governance');
      const mobileGovernance = await cdp.evaluate(`(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        tocTop: document.querySelector('.governance-layout .reading-toc').getBoundingClientRect().top,
        articleTop: document.querySelector('.governance-article').getBoundingClientRect().top,
      }))()`);
      assert(mobileGovernance.tocTop < mobileGovernance.articleTop, '手机国家制度目录应位于正文上方');
      assert(mobileGovernance.overflow <= 1, `国家制度手机页横向溢出 ${mobileGovernance.overflow}px`);
      await cdp.screenshot('publication-governance-mobile');

      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await cdp.open_('#/settings');
        await tap(cdp, `[data-theme-button="${theme}"]`);
        for (const route of ['#/governance', '#/standards']) {
          await cdp.open_(route);
          assertEqual(await cdp.evaluate('document.documentElement.dataset.theme'), theme, `${route} 应保留 ${theme} 主题`);
          assert((await cdp.evaluate('document.documentElement.scrollWidth - innerWidth')) <= 1, `${route} 在 ${theme} 主题不应横向溢出`);
        }
      }
      await cdp.open_('#/settings');
      await tap(cdp, '[data-theme-button="01-navy"]');
    },
  },
  {
    name: 'content/state-council-title',
    async run(cdp) {
      await cdp.open_('#/institutions/state-council');
      const summary = await cdp.evaluate(`document.querySelector('#detail-content .duty-summary').textContent`);
      assertIncludes(summary, '国务院总理', '国务院摘要应写明首长职务');
      assertExcludes(summary, '尚未', '国务院摘要不得含待定表述');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('#detail-content .editorial-notes').length`), 0, '已确认的首长职务不得再标为资料待明确');
      await cdp.open_('#/topics/administration');
      const text = await cdp.evaluate(`document.querySelector('#main').textContent`);
      assertIncludes(text, '国务院首长为国务院总理', '专题应同步已确认的首长职务');
    },
  },
  {
    name: 'content/topic-entries',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      const slugs = [
        'three-bodies', 'leader', 'party-system', 'parliament-system', 'administration', 'agencies',
        'military', 'judiciary', 'fiscal', 'finance-trade', 'rites', 'statistics', 'livelihood',
      ];
      for (const slug of slugs) {
        await cdp.open_('#/topics/' + slug);
        const stats = await cdp.evaluate(`(() => ({
          links: document.querySelectorAll('.related-orgs a').length,
          blocks: document.querySelectorAll('.chapter-body .doc-item, .chapter-body ul li, .chapter-body > p').length,
        }))()`);
        assert(stats.links >= 3, `${slug} 应有至少三个机构入口（实际 ${stats.links}）`);
        assert(stats.blocks >= 2, `${slug} 应有可读正文（实际 ${stats.blocks} 块）`);
      }
    },
  },
  {
    name: 'content/related-topics',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      const expected = {
        'three-bodies': 3, leader: 2, 'party-system': 2, 'parliament-system': 2, administration: 2,
        agencies: 2, military: 2, judiciary: 2, fiscal: 3, 'finance-trade': 2, rites: 2,
        statistics: 2, livelihood: 2,
      };
      for (const [slug, count] of Object.entries(expected)) {
        await cdp.open_('#/topics/' + slug);
        const hrefs = await cdp.evaluate(`[...document.querySelectorAll('.chapter-block a.detail-child')]
          .map(a => a.getAttribute('href')).filter(h => h.includes('/topics/'))`);
        assertEqual(hrefs.length, count, `${slug} 的延伸阅读应有 ${count} 篇（实际 ${hrefs.length}）`);
        assert(!hrefs.some(h => h.endsWith('/' + slug)), `${slug} 不得推荐自身`);
      }
    },
  },
  {
    name: 'content/topic-answers',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      const checks = [
        ['three-bodies', '彼此平级'],
        ['leader', '议长由议会代表互选产生'],
        ['party-system', '闭会期间由常务委员会行使职权'],
        ['parliament-system', '法律案由法制委员会统一审议'],
        ['administration', '不列入部委序列'],
        ['military', '互不统属'],
      ];
      for (const [slug, phrase] of checks) {
        await cdp.open_('#/topics/' + slug);
        const text = await cdp.evaluate(`document.querySelector('#main').textContent`);
        assertIncludes(text, phrase, `${slug} 应正面回答该专题的问题`);
      }
    },
  },
  {
    name: 'content/statistics-summary',
    async run(cdp) {
      await cdp.open_('#/institutions/statistics');
      const summary = await cdp.evaluate(`document.querySelector('#detail-content .duty-summary').textContent`);
      assertIncludes(summary, '统计调查', '统计局摘要应写统计调查');
      assertExcludes(summary, '标准与计量', '统计局摘要不应保留旧口径');
      const raw = await cdp.evaluate(`document.querySelector('#detail-content .duty-text').textContent`);
      assertIncludes(raw, '统计执法', '原始职责应可访问');
    },
  },
  {
    name: 'content/procuratorate-scope',
    async run(cdp) {
      await cdp.open_('#/institutions/procuratorate');
      const summary = await cdp.evaluate(`document.querySelector('#detail-content .duty-summary').textContent`);
      assertIncludes(summary, '法律监督', '检察院摘要应写法律监督');
      assertExcludes(summary, '纠劾百官', '检察院摘要不应保留监察表述');
    },
  },
  {
    name: 'mobile/nav-complete',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/institutions');
      const links = await cdp.evaluate(`[...document.querySelectorAll('.main-nav a')].filter(a => a.offsetParent !== null).map(a => a.textContent)`);
      assertEqual(links.length, 7, '窄屏主导航应保留七项');
      for (const label of ['首页', '机构名录', '国家数据库', '资源库', '专题公开', '下载中心', '设置']) {
        assert(links.includes(label), `窄屏主导航缺少${label}`);
      }
      assert(!links.includes('战舰档案'), '战舰档案不应放在主导航');
    },
  },
  {
    name: 'content/cadre-library-name',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/');
      const home = await cdp.evaluate(`(() => ({
        nav: document.querySelector('.main-nav [data-nav="leader"] .nav-label')?.textContent.trim(),
        quick: document.querySelector('.quick-links a[href="#/leader"]')?.textContent.trim(),
        footer: document.querySelector('.footer-links a[href="#/leader"]')?.textContent.trim(),
        oldName: document.body.textContent.includes('国家领导层')
      }))()`);
      assertEqual(home.nav, '干部资料库', '主导航应显示干部资料库');
      assertEqual(home.quick, '干部资料库', '首页快捷入口应显示干部资料库');
      assertEqual(home.footer, '干部资料库', '页脚入口应显示干部资料库');
      assert(!home.oldName, '首页不应保留旧名称国家领导层');
      await cdp.screenshot('cadre-library-home-desktop');

      await cdp.open_('#/leader');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.lp-crumb b')`), { label: '干部资料库总览' });
      const library = await cdp.evaluate(`(() => ({
        crumb: document.querySelector('.lp-crumb b')?.textContent.trim(),
        title: document.title,
        hash: location.hash,
        oldName: document.body.textContent.includes('国家领导层')
      }))()`);
      assertEqual(library.crumb, '干部资料库', '资料库面包屑应使用新名称');
      assertIncludes(library.title, '干部资料库', '资料库浏览器标题应使用新名称');
      assertEqual(library.hash, '#/leader', '总览路由应保持 #/leader');
      assert(!library.oldName, '资料库正文不应保留旧名称');

      await cdp.open_('#/leader/sovereign');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.lp-back')`), { label: '干部简历页' });
      const person = await cdp.evaluate(`(() => ({
        back: document.querySelector('.lp-back')?.textContent.trim(),
        title: document.title,
        hash: location.hash
      }))()`);
      assertEqual(person.back, '← 返回干部资料库', '简历页返回入口应使用新名称');
      assertIncludes(person.title, '干部资料库', '简历页浏览器标题应使用新名称');
      assertEqual(person.hash, '#/leader/sovereign', '人物深链接应保持稳定');

      await cdp.open_('#/search?q=%E9%83%91%E5%A4%A9%E8%8C%89&type=leader');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('[data-search-group="leader"] .search-hit')`), { label: '干部资料库检索' });
      const search = await cdp.evaluate(`(() => ({
        tab: document.querySelector('[data-search-type="leader"]')?.textContent.trim(),
        group: document.querySelector('[data-search-group="leader"] h2')?.textContent.trim(),
        kind: document.querySelector('[data-search-group="leader"] .hit-kind')?.textContent.trim(),
        hash: location.hash,
        oldName: document.body.textContent.includes('国家领导层')
      }))()`);
      assertEqual(search.tab, '干部资料库', '检索分类应显示干部资料库');
      assertEqual(search.group, '干部资料库', '检索分组应显示干部资料库');
      assertEqual(search.kind, '干部资料库', '人物结果类型应显示干部资料库');
      assertIncludes(search.hash, 'type=leader', '检索类型参数应保持 leader');
      assert(!search.oldName, '检索页不应保留旧名称');

      await cdp.viewport(390, 844);
      const overflow = await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`);
      assert(overflow <= 1, `窄屏干部资料库检索不应横向溢出（${overflow}px）`);
      await cdp.screenshot('cadre-library-search-mobile');
    },
  },
  {
    name: 'mobile/deep-link-first-screen',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/institutions/education');
      const info = await cdp.evaluate(`(() => {
        const box = document.querySelector('#inline-detail');
        const title = box && box.querySelector('h2');
        const rect = box && box.getBoundingClientRect();
        return { hidden: box ? box.hidden : null, title: title ? title.textContent : '', top: rect ? rect.top : -1 };
      })()`);
      assertEqual(info.hidden, false, '深链接应显示内联详情');
      assertEqual(info.title, '教育部', '内联详情应是被链接机构');
      assert(info.top < 844, '详情不应落在首屏之外');
    },
  },
  {
    name: 'mobile/list-does-not-auto-open',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/institutions');
      const hidden = await cdp.evaluate(`document.querySelector('#inline-detail').hidden`);
      assertEqual(hidden, true, '直接进入名录不应自动展开详情');
    },
  },
  {
    name: 'search/multi-word-and',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/search?q=%E8%B4%A2%E6%94%BF%20%E9%A2%84%E7%AE%97');
      await waitFor(() => cdp.evaluate(`!document.querySelector('#search-results')?.textContent.includes('载入中')`), { label: '搜索分类加载完成' });
      const summary = await cdp.evaluate(`document.querySelector('#search-results .result-line').textContent`);
      const total = Number(summary.match(/<strong>([\d,]+)<\/strong>/)?.[1].replace(/,/g, '') || summary.match(/(\d[\d,]*)/)?.[1].replace(/,/g, ''));
      const counts = await cdp.evaluate(`[...document.querySelectorAll('.search-group')].map(group => Number(group.querySelector('.search-group-head > span').textContent.replace(/,/g, '')))`);
      assertEqual(counts.reduce((sum, count) => sum + count, 0), total, '六类检索计数应等于总数');
      assert(total > 0, '多词检索应有结果');
      const hits = await cdp.evaluate(`document.querySelectorAll('#search-results .search-hit').length`);
      assert(hits > 0, '结果区应有条目');
    },
  },
  {
    name: 'search/empty-state',
    async run(cdp) {
      await cdp.open_('#/search?q=zzzz-not-exist');
      const text = await cdp.evaluate(`document.querySelector('#search-results').textContent`);
      assertIncludes(text, '未找到相关结果', '空结果应有说明');
      assertIncludes(text, '清除关键词', '空结果应提供恢复入口');
    },
  },
  {
    name: 'search/escapes-markup',
    async run(cdp) {
      await cdp.open_('#/search?q=%3Cimg%20src%3Dx%3E');
      const injected = await cdp.evaluate(`document.querySelectorAll('#search-results img').length`);
      assertEqual(injected, 0, '检索关键词不得注入标签');
    },
  },
  {
    name: 'overview/counts-and-drilldown',
    async run(cdp) {
      await cdp.open_('#/overview');
      const total = await cdp.evaluate(`document.querySelector('.ov-total span').textContent`);
      assertEqual(total.replace(/,/g, ''), '4137', '概览总数应与目录一致');
      await cdp.click('.ov-card[href$="branch=party"]');
      await waitFor(() => cdp.evaluate(`location.hash.includes('branch=party')`), { label: 'branch=party' });
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#result-count')`), { label: 'directory count' });
      const count = await cdp.evaluate(`document.querySelector('#result-count').textContent.replace(/[^0-9]/g, '')`);
      assertEqual(count, '482', '党务体系筛选应为 482 条');
    },
  },
  {
    name: 'error/invalid-institution',
    async run(cdp) {
      await cdp.open_('#/institutions/not-a-real-id');
      const text = await cdp.evaluate(`document.querySelector('#detail-content').textContent`);
      assertIncludes(text, '未找到该机构', '无效机构应有明确状态');
      assertIncludes(text, '返回机构名录', '无效机构应提供恢复入口');
    },
  },
  {
    name: 'error/unknown-topic',
    async run(cdp) {
      await cdp.open_('#/topics/not-a-topic');
      const notice = await cdp.evaluate(`document.querySelector('.notice') ? document.querySelector('.notice').textContent : ''`);
      assertIncludes(notice, '未找到该专题', '未知专题应有提示');
      assertIncludes(notice, '返回专题目录', '未知专题应提供回目录入口');
    },
  },
  {
    name: 'home/search-hint',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/');
      const before = await cdp.evaluate(`location.hash`);
      await cdp.click('.searchbox[data-search-form="home"] button[type="submit"]');
      const hint = await cdp.evaluate(`(() => {
        const el = document.querySelector('[data-form-hint]');
        return el && !el.hidden ? el.textContent.trim() : '';
      })()`);
      assertIncludes(hint, '请输入关键词', '空白提交应就地提示');
      assertEqual(await cdp.evaluate(`location.hash`), before, '空白提交不应跳转');
    },
  },
  {
    name: 'home/labels-and-cards',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/');
      const nav = await cdp.evaluate(`[...document.querySelectorAll('.main-nav a')].map(a => a.textContent)`);
      assert(nav.includes('机构名录'), `主导航应统一用机构名录（实际 ${JSON.stringify(nav)}）`);
      assert(!nav.includes('国家机构'), '主导航不应混用国家机构');
      assert(!nav.includes('战舰档案'), '主导航不应包含战舰档案');
      const foot = await cdp.evaluate(`[...document.querySelectorAll('.footer-links a')].map(a => a.textContent)`);
      assert(foot.includes('机构名录'), '页脚应统一用机构名录');
      assert(!foot.includes('战舰档案'), '页脚不应提供独立战舰档案入口');
      const quick = await cdp.evaluate(`[...document.querySelectorAll('.quick-links a')].map(a => a.textContent)`);
      assert(!quick.includes('战舰档案'), '首页快速访问不应提供独立战舰档案入口');
      const picked = await cdp.evaluate(`[...document.querySelectorAll('.picked-item')].map(a => a.getAttribute('href'))`);
      assertEqual(JSON.stringify(picked), JSON.stringify([
        '#/institutions/g-6e2947e483bf', '#/institutions/g-dfd078ad49cd', '#/institutions/g-adf7e62fde2e',
        '#/institutions/g-8ec67b4a41e3', '#/institutions/g-2023cd747eea', '#/institutions/procuratorate',
      ]), '精选机构应使用新版六张卡片并保持稳定 ID 深链接');
      assertEqual(await cdp.evaluate(`document.querySelector('.searchbox[data-search-form="home"] button[type="submit"]').textContent.trim()`), '搜索', '首页搜索按钮应统一为搜索');
      const trade = await cdp.evaluate(`(() => {
        const card = [...document.querySelectorAll('.a-services .topic-item')].find(a => a.textContent.includes('货币金融与商贸'));
        return card ? { href: card.getAttribute('href'), text: card.textContent } : null;
      })()`);
      assert(trade, '应有货币金融与商贸卡片');
      assertIncludes(trade.href, '/topics/finance-trade', '多机关卡应进入金融商贸专题');
      assertIncludes(trade.text, '央行 · 金监委 · 海关', '多机关卡应说明关联机构');
    },
  },
  {
    name: 'home/refresh-blocks',
    async run(cdp) {
      await cdp.viewport(1440, 1000);
      await cdp.open_('#/');
      const content = await cdp.evaluate(`(() => ({
        info: [...document.querySelectorAll('.info-row h3')].map(el => el.textContent.trim()),
        services: [...document.querySelectorAll('.topic-copy strong')].map(el => el.textContent.trim()),
        picked: [...document.querySelectorAll('.picked-item h3')].map(el => el.textContent.trim()),
        library: document.querySelector('.governance-library')?.getAttribute('href'),
        directory: document.querySelector('#directory .text-link')?.getAttribute('href'),
      }))()`);
      assertEqual(JSON.stringify(content.info), JSON.stringify(['三处平级分掌与权力制衡','首都天京直辖与四级行政区划','TH/GB 国家基础标准体系']), '制度公开应使用新版三条入口');
      assertEqual(content.services.length, 8, '公共事务应显示八张卡片');
      assertIncludes(content.services.join('、'), '国家法典与公报', '公共事务应包含法典与公报入口');
      assertEqual(content.picked.length, 6, '精选机构应显示六张卡片');
      assertIncludes(content.picked.join('、'), '帝国中央法院', '精选机构应包含中央法院');
      assertEqual(content.library, '#/governance', '法典库应进入制度总览');
      assertEqual(content.directory, '#/institutions', '查看全部应进入完整机构名录');

      const measure = () => cdp.evaluate(`(() => {
        const primary = document.querySelector('.a-primary-grid');
        const left = primary.children[0];
        const right = primary.children[1];
        const services = [...document.querySelectorAll('.a-services .topic-item')];
        const picked = [...document.querySelectorAll('.picked-item')];
        const round = value => Math.round(value);
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          sideBySide: round(left.getBoundingClientRect().top) === round(right.getBoundingClientRect().top),
          stacked: right.getBoundingClientRect().top + 1 >= left.getBoundingClientRect().bottom,
          serviceColumns: new Set(services.map(el => round(el.getBoundingClientRect().left))).size,
          pickedColumns: new Set(picked.map(el => round(el.getBoundingClientRect().left))).size,
          pickedRows: new Set(picked.map(el => round(el.getBoundingClientRect().top))).size,
          minTarget: Math.min(...[...document.querySelectorAll('.info-row,.topic-item,.picked-item,.governance-library')].map(el => el.getBoundingClientRect().height)),
          cardRadius: parseFloat(getComputedStyle(picked[0]).borderRadius),
        };
      })()`);

      let view = await measure();
      assert(view.overflow <= 1, '桌面首页两块不得横向溢出');
      assert(view.sideBySide, '桌面制度公开与公共事务应双栏并列');
      assertEqual(view.serviceColumns, 2, '桌面公共事务应为两列');
      assertEqual(view.pickedColumns, 3, '桌面精选机构应为三列');
      assertEqual(view.pickedRows, 2, '桌面精选机构应为两行');
      assert(view.cardRadius >= 12, '新版机构卡应使用圆角边框');
      assert(view.minTarget >= 44, '首页卡片触控高度至少 44px');

      await cdp.viewport(805, 900);
      await sleep(120);
      view = await measure();
      assert(view.overflow <= 1, '平板首页两块不得横向溢出');
      assert(view.stacked, '平板制度公开与公共事务应上下排列');
      assertEqual(view.serviceColumns, 2, '平板公共事务保持两列');
      assertEqual(view.pickedColumns, 2, '平板精选机构应为两列');

      await cdp.viewport(390, 844);
      await sleep(120);
      view = await measure();
      assert(view.overflow <= 1, '手机首页两块不得横向溢出');
      assert(view.stacked, '手机制度公开与公共事务应上下排列');
      assertEqual(view.serviceColumns, 1, '手机公共事务应为单列');
      assertEqual(view.pickedColumns, 1, '手机精选机构应为单列');
      assert(view.minTarget >= 44, '手机首页卡片触控高度至少 44px');

      for (const theme of ['01-navy','02-plum','03-burgundy','05-graphite']) {
        await cdp.evaluate(`localStorage.setItem('tiangong.portal.theme', '${theme}')`);
        await cdp.send('Page.reload');
        await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${theme}' && !!document.querySelector('.picked-item')`), { label: `${theme} 新版首页` });
        for (const [width, height] of [[1440,1000],[390,844]]) {
          await cdp.viewport(width, height);
          await sleep(100);
          view = await measure();
          assert(view.overflow <= 1, `${theme} / ${width}px 首页两块不得横向溢出`);
          assertEqual(view.serviceColumns, width === 1440 ? 2 : 1, `${theme} / ${width}px 公共事务列数应符合响应式布局`);
          assertEqual(view.pickedColumns, width === 1440 ? 3 : 1, `${theme} / ${width}px 精选机构列数应符合响应式布局`);
          if (theme === '05-graphite') {
            await cdp.evaluate(`document.documentElement.style.scrollBehavior='auto';document.querySelector('.a-primary').scrollIntoView({block:'start'})`);
            await cdp.screenshot(`home-refresh-governance-${width}`);
            await cdp.evaluate(`document.querySelector('.a-directory').scrollIntoView({block:'start'})`);
            await cdp.screenshot(`home-refresh-institutions-${width}`);
          }
        }
      }
      await cdp.evaluate(`localStorage.removeItem('tiangong.portal.theme');document.documentElement.style.scrollBehavior=''`);
      await cdp.viewport(1440, 1000);
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '01-navy'`), { label: '新版首页恢复默认主题' });
    },
  },
  {
    name: 'home/tips-motion-controls',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/');
      const initial = await cdp.evaluate(`(() => {
        const track = document.querySelector('.home-tips-track');
        const groups = [...document.querySelectorAll('.home-tips-group')];
        return {
          count: groups[0]?.querySelectorAll('.home-tip').length,
          text: groups[0]?.textContent,
          duplicateHidden: groups[1]?.getAttribute('aria-hidden'),
          sameText: groups[0]?.textContent === groups[1]?.textContent,
          animation: getComputedStyle(track).animationName,
          playState: getComputedStyle(track).animationPlayState,
          label: document.querySelector('[data-tip-toggle]').getAttribute('aria-label'),
        };
      })()`);
      assertEqual(initial.count, 1, '首页应只显示一条提示');
      assertEqual(initial.text, '人生而平等', '首页提示文案应为「人生而平等」');
      assertEqual(initial.duplicateHidden, 'true', '无缝滚动的副本应隐藏于辅助技术');
      assert(initial.sameText, '滚动副本应与原文一致');
      assertEqual(initial.animation, 'home-tips-scroll', '提示带应启用无缝滚动动画');
      assertEqual(initial.playState, 'running', '提示带默认滚动');
      assertEqual(initial.label, '暂停提示滚动', '暂停按钮应有明确动作名称');
      const before = await cdp.evaluate(`getComputedStyle(document.querySelector('.home-tips-track')).transform`);
      await sleep(160);
      const after = await cdp.evaluate(`getComputedStyle(document.querySelector('.home-tips-track')).transform`);
      assert(before !== after, '提示带应实际滚动而非静态摆放');
      const hoverPoint = await cdp.evaluate(`(() => {
        const r = document.querySelector('[data-tips]').getBoundingClientRect();
        return { x: Math.round(r.left + Math.min(r.width / 2, 400)), y: Math.round(r.top + r.height / 2) };
      })()`);
      await cdp.send('Input.dispatchMouseEvent', { type:'mouseMoved', ...hoverPoint });
      await waitFor(() => cdp.evaluate(`getComputedStyle(document.querySelector('.home-tips-track')).animationPlayState === 'paused'`), { label: '悬停暂停提示滚动' });
      await cdp.send('Input.dispatchMouseEvent', { type:'mouseMoved', x:0, y:0 });
      await tap(cdp, '[data-tip-toggle]');
      await cdp.send('Input.dispatchMouseEvent', { type:'mouseMoved', x:0, y:0 });
      const paused = await cdp.evaluate(`(() => {
        const bar = document.querySelector('[data-tips]');
        const button = bar.querySelector('[data-tip-toggle]');
        return { paused: bar.dataset.paused, pressed: button.getAttribute('aria-pressed'), label: button.getAttribute('aria-label'), state: getComputedStyle(bar.querySelector('.home-tips-track')).animationPlayState };
      })()`);
      assertEqual(paused.paused, 'true', '点击后提示带应保持暂停');
      assertEqual(paused.pressed, 'true', '暂停按钮应表达已暂停状态');
      assertEqual(paused.label, '继续提示滚动', '暂停后按钮应提示继续动作');
      assertEqual(paused.state, 'paused', '移开指针后仍应保持暂停');
      await tap(cdp, '[data-tip-toggle]');
      await cdp.send('Input.dispatchMouseEvent', { type:'mouseMoved', x:0, y:0 });
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.home-tips-track')).animationPlayState`), 'running', '点击继续后应恢复滚动');
      await cdp.send('Emulation.setEmulatedMedia', { features:[{ name:'prefers-reduced-motion', value:'reduce' }] });
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.home-tips-track')`), { label: '减少动态效果提示带' });
      const reduced = await cdp.evaluate(`(() => {
        const viewport = document.querySelector('.home-tips-viewport');
        return {
          animation: getComputedStyle(document.querySelector('.home-tips-track')).animationName,
          duplicate: getComputedStyle(document.querySelectorAll('.home-tips-group')[1]).display,
          toggle: getComputedStyle(document.querySelector('[data-tip-toggle]')).display,
          overflowX: getComputedStyle(viewport).overflowX,
          pageOverflow: document.documentElement.scrollWidth - innerWidth,
        };
      })()`);
      assertEqual(reduced.animation, 'none', '减少动态效果下不得自动滚动');
      assertEqual(reduced.duplicate, 'none', '减少动态效果下应移除重复副本');
      assertEqual(reduced.toggle, 'none', '减少动态效果下无需暂停按钮');
      assertEqual(reduced.overflowX, 'auto', '减少动态效果下应允许手动横向查阅');
      assert(reduced.pageOverflow <= 1, '减少动态效果下页面不应横向溢出');
      await cdp.send('Emulation.setEmulatedMedia', { features:[{ name:'prefers-reduced-motion', value:'no-preference' }] });
    },
  },
  {
    name: 'home/tips-themes-and-responsive',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/');
      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await cdp.evaluate(`localStorage.setItem('tiangong.portal.theme', '${theme}')`);
        await cdp.send('Page.reload');
        await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${theme}' && !!document.querySelector('.home-tips-track')`), { label: `${theme} 首页提示带` });
        for (const [width, height] of [[1440, 900], [805, 700], [390, 844]]) {
          await cdp.viewport(width, height);
          await sleep(100);
          const view = await cdp.evaluate(`(() => {
            const bar = document.querySelector('[data-tips]');
            const wrap = bar.querySelector('.wrap');
            const viewport = bar.querySelector('.home-tips-viewport');
            const button = bar.querySelector('[data-tip-toggle]');
            const wr = wrap.getBoundingClientRect();
            const br = bar.getBoundingClientRect();
            return {
              overflow: document.documentElement.scrollWidth - innerWidth,
              scrollX,
              inside: br.left >= -1 && br.right <= innerWidth + 1 && wr.width <= br.width + 1,
              viewportWidth: viewport.getBoundingClientRect().width,
              buttonHeight: button.getBoundingClientRect().height,
              barHeight: br.height,
            };
          })()`);
          assert(view.overflow <= 1, `${theme} / ${width}px 提示带不得使页面横向溢出（${view.overflow}px）`);
          assertEqual(view.scrollX, 0, `${theme} / ${width}px 页面不应保留横向滚动位置`);
          assert(view.inside, `${theme} / ${width}px 提示带应保持在页面容器内`);
          assert(view.viewportWidth > 80, `${theme} / ${width}px 提示正文应有可用宽度`);
          assert(view.buttonHeight >= 44, `${theme} / ${width}px 暂停按钮触控高度至少 44px`);
          if (theme === '05-graphite') {
            await cdp.evaluate(`window.scrollTo(0, scrollY); document.querySelector('[data-tips]').scrollIntoView({ block:'center' })`);
            await cdp.screenshot(`home-tips-graphite-${width}`);
          }
        }
      }
      await cdp.evaluate(`localStorage.removeItem('tiangong.portal.theme')`);
      await cdp.viewport(1440, 900);
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '01-navy'`), { label: '提示带用例恢复默认主题' });
    },
  },
  {
    name: 'detail/no-empty-fields',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/institutions?level=division');
      let id = await cdp.evaluate(`document.querySelector('#org-list .org-row').dataset.org`);
      assert(id, '应能进入一个处室级条目');
      for (let step = 0; step < 4; step++) {
        await cdp.open_('#/institutions/' + id);
        const child = await cdp.evaluate(`(() => {
          const b = document.querySelector('#detail-content .detail-child[data-org]');
          return b ? b.dataset.org : '';
        })()`);
        if (!child) break;
        id = child;
      }
      const text = await cdp.evaluate(`document.querySelector('#detail-content').textContent`);
      assert(!text.includes('地区 / 领导 / 联系'), '不应展示无资料的地区、负责人与联系方式');
      assertIncludes(text, '名录未列直属机构', '无直属条目应给出说明');
      assertIncludes(text, '依据两份机构名录编写', '来源应统一表述');
    },
  },
  {
    name: 'history/reading-anchor',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/governance');
      await cdp.scrollTo(1500);
      const chapter = await cdp.evaluate(`(() => {
        const nodes = [...document.querySelectorAll('.chapter-block[id]')];
        const el = nodes.find(node => node.getBoundingClientRect().bottom > 72);
        return { id: el.id, top: Math.round(el.getBoundingClientRect().top) };
      })()`);
      await cdp.click(`#${chapter.id} .related-orgs a`);
      await waitFor(() => cdp.evaluate(`location.hash.startsWith('#/institutions/')`), { label: 'org from chapter' });
      await cdp.evaluate(`history.back()`);
      await waitFor(() => cdp.evaluate(`location.hash === '#/governance'`), { label: 'back to governance' });
      await sleep(450);
      const top = await cdp.evaluate(`Math.round(document.getElementById('${chapter.id}').getBoundingClientRect().top)`);
      assert(Math.abs(top - chapter.top) <= 32, `章节位置偏差 ${Math.abs(top - chapter.top)}px（前 ${chapter.top}，后 ${top}）`);
      assertEqual(await cdp.evaluate(`document.activeElement === document.querySelector('#${chapter.id} h2')`), true, '返回阅读页后焦点应回到原章节标题');
    },
  },
  {
    name: 'mobile/reading-toc-collapse-and-focus',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/governance');
      await cdp.scrollTo(0);
      const initial = await cdp.evaluate(`(() => {
        const toc = document.querySelector('.reading-toc-list');
        const summary = toc?.querySelector('summary');
        return { open: toc?.open, summaryHeight: summary?.getBoundingClientRect().height };
      })()`);
      assertEqual(initial.open, false, '手机多章节目录默认折叠');
      assert(initial.summaryHeight >= 44, `目录入口高度 ${initial.summaryHeight}px，小于 44px`);
      const summaryRect = await cdp.rect('.reading-toc-list summary');
      await cdp.click('.reading-toc-list summary');
      const toggleResult = await cdp.evaluate(`(() => { const s=document.querySelector('.reading-toc-list summary'); return {open:s.parentElement.open, rect:s.getBoundingClientRect().toJSON(), hit:document.elementFromPoint(${summaryRect.x + summaryRect.width / 2},${summaryRect.y + 20})?.outerHTML?.slice(0,120)}; })()`);
      assertEqual(toggleResult.open, true, `点目录入口后应展开章节列表：${JSON.stringify(toggleResult)}`);
      const target = await cdp.evaluate(`document.querySelector('.reading-toc-list a[data-anchor]')?.dataset.anchor`);
      await cdp.click(`.reading-toc-list a[data-anchor="${target}"]`);
      await waitFor(() => cdp.evaluate(`document.activeElement === document.querySelector('#${target} h2')`), { label: 'chapter focus' });
      await sleep(450);
      const after = await cdp.evaluate(`(() => {
        const toc = document.querySelector('.reading-toc-list');
        const heading = document.querySelector('#${target} h2');
        const rect = heading.getBoundingClientRect();
        return { open: toc.open, top: rect.top, bottom: rect.bottom, height: innerHeight };
      })()`);
      assertEqual(after.open, false, '选择章节后目录应收起');
      assert(after.top >= 0 && after.bottom <= after.height, `章节标题未进入手机视口：${JSON.stringify(after)}`);
    },
  },
  {
    name: 'desktop/reading-toc-expanded',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/governance');
      const toc = await cdp.evaluate(`(() => {
        const details = document.querySelector('.reading-toc-list');
        return { open: details?.open, summary: getComputedStyle(details.querySelector('summary')).display, links: details.querySelectorAll('a[data-anchor]').length };
      })()`);
      assertEqual(toc.open, true, '桌面目录应保持展开');
      assertEqual(toc.summary, 'none', '桌面目录不应显示手机折叠入口');
      assert(toc.links > 1, '制度概览目录应列出多个章节');
    },
  },
  {
    name: 'history/repeat-visit',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions');
      const rowId = index => cdp.evaluate(`document.querySelectorAll('#org-list .org-row')[${index}].dataset.org`);
      for (const [scrollTop, index] of [[300, 2], [1200, 6]]) {
        await cdp.scrollTo(scrollTop);
        const id = await rowId(index);
        await cdp.click(`#org-list .org-row[data-org="${id}"]`);
        await waitFor(() => cdp.evaluate(`location.hash.endsWith('${id}')`), { label: 'org selected' });
        await cdp.evaluate(`history.back()`);
        await waitFor(() => cdp.evaluate(`!location.hash.endsWith('${id}')`), { label: 'back to list' });
        await sleep(400);
        const after = await cdp.evaluate(`window.scrollY`);
        assert(Math.abs(after - scrollTop) <= 32, `第 ${scrollTop}px 处返回偏差 ${Math.abs(after - scrollTop)}px`);
      }
    },
  },
  {
    name: 'mobile/back-to-list-keeps-query',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/institutions?q=%E8%B4%A2%E6%94%BF');
      const firstId = await cdp.evaluate(`document.querySelector('#org-list .org-row').dataset.org`);
      await cdp.click(`#org-list .org-row[data-org="${firstId}"]`);
      await waitFor(() => cdp.evaluate(`!document.querySelector('#inline-detail').hidden`), { label: 'inline detail' });
      await cdp.click('#inline-detail [data-clear-org]');
      await waitFor(() => cdp.evaluate(`document.querySelector('#inline-detail').hidden`), { label: 'detail closed' });
      const query = await cdp.evaluate(`document.querySelector('.query-input').value`);
      assertEqual(query, '财政', '返回列表应保留关键词');
      const rows = await cdp.evaluate(`document.querySelectorAll('#org-list .org-row').length`);
      assert(rows > 0, '返回列表后应仍有结果');
    },
  },
  {
    name: 'history/back-restores-position',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions');
      await cdp.scrollTo(600);
      const before = await cdp.evaluate(`window.scrollY`);
      const target = await cdp.evaluate(`(() => {
        const rows = [...document.querySelectorAll('#org-list .org-row')];
        const row = rows[6];
        return { id: row.dataset.org, name: row.querySelector('h3').textContent };
      })()`);
      await cdp.click(`#org-list .org-row[data-org="${target.id}"]`);
      await waitFor(() => cdp.evaluate(`location.hash.endsWith('${target.id}')`), { label: 'selected org in url' });
      await cdp.evaluate(`history.back()`);
      await waitFor(() => cdp.evaluate(`!location.hash.endsWith('${target.id}')`), { label: 'back to list' });
      await sleep(400);
      const after = await cdp.evaluate(`window.scrollY`);
      assert(Math.abs(after - before) <= 32, `返回后滚动位置偏差 ${Math.abs(after - before)}px（前 ${before}，后 ${after}）`);
    },
  },
  {
    name: 'favorites/save-and-remove',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.evaluate(`try { localStorage.removeItem('tiangong.portal.favorites'); localStorage.removeItem('tiangong.portal.recent'); } catch {}`);
      await cdp.open_('#/institutions/education');
      const button = `#detail-content [data-fav]`;
      assertEqual(await cdp.evaluate(`document.querySelector('${button}').getAttribute('aria-pressed')`), 'false', '新机构默认未收藏');
      await cdp.click(button);
      assertEqual(await cdp.evaluate(`document.querySelector('${button}').getAttribute('aria-pressed')`), 'true', '点击后应为已收藏');
      assertIncludes(await cdp.evaluate(`document.querySelector('${button}').textContent`), '已收藏', '按钮文字应随之变化');
      await cdp.open_('#/favorites');
      const names = await cdp.evaluate(`[...document.querySelectorAll('[data-fav-section="saved"] .fav-main a')].map(a => a.textContent)`);
      assert(names.includes('教育部'), `收藏页应列出教育部（实际 ${JSON.stringify(names)}）`);
      await cdp.click('[data-fav-section="saved"] [data-unfav]');
      assert(await cdp.evaluate(`!!document.querySelector('[data-fav-section="saved"] .fav-empty')`), '取消收藏后应回到空状态');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-fav-section="saved"] .fav-row').length`), 0, '收藏区不应残留条目');
    },
  },
  {
    name: 'favorites/persist-after-reload',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.evaluate(`try { localStorage.removeItem('tiangong.portal.favorites'); } catch {}`);
      await cdp.open_('#/institutions/finance');
      await cdp.click('#detail-content [data-fav]');
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#detail-content [data-fav]')`), { label: 'reload detail' });
      assertEqual(await cdp.evaluate(`document.querySelector('#detail-content [data-fav]').getAttribute('aria-pressed')`), 'true', '刷新后收藏状态应保留');
      await cdp.open_('#/favorites');
      const names = await cdp.evaluate(`[...document.querySelectorAll('[data-fav-section="saved"] .fav-main a')].map(a => a.textContent)`);
      assert(names.includes('财政部'), '刷新后收藏页应仍有财政部');
      await cdp.click('[data-fav-section="saved"] [data-unfav]');
    },
  },
  {
    name: 'recent/order-and-clear',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.evaluate(`try { localStorage.removeItem('tiangong.portal.recent'); } catch {}`);
      await cdp.open_('#/institutions/education');
      await cdp.open_('#/institutions/finance');
      await cdp.open_('#/favorites');
      const flat = await cdp.evaluate(`[...document.querySelectorAll('[data-fav-section="recent"] .fav-main a')].map(a => a.textContent)`);
      assert(flat.indexOf('财政部') >= 0 && flat.indexOf('教育部') >= 0, `最近查看应含两个机构（实际 ${JSON.stringify(flat)}）`);
      assertEqual(flat.indexOf('财政部') < flat.indexOf('教育部'), true, '最近查看应按访问顺序，后看的在前');
      await cdp.click('[data-clear-recent]');
      assert(await cdp.evaluate(`!!document.querySelector('.fav-empty')`), '清空后应显示空状态');
    },
  },
  {
    name: 'favorites/unknown-institution',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.evaluate(`try { localStorage.setItem('tiangong.portal.favorites', JSON.stringify(['no-such-org'])); } catch {}`);
      await cdp.open_('#/institutions');
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#view') && !document.querySelector('.view-loading')`), { label: 'reload with stored id' });
      await cdp.evaluate(`location.hash = '#/favorites'`);
      await waitFor(() => cdp.evaluate(`!!document.querySelector('[data-fav-section="saved"]')`), { label: 'favorites view' });
      const row = await cdp.evaluate(`document.querySelector('.fav-row.is-missing') ? document.querySelector('.fav-row.is-missing').textContent : ''`);
      assertIncludes(row, '机构已不可用', '失效机构应明确标为不可用');
      assertIncludes(row, '不自动换成同名机构', '不得把失效机构自动替换成同名机构');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-fav-section="saved"] .fav-main a').length`), 0, '失效条目不应带可点链接');
      await cdp.click('[data-fav-section="saved"] [data-unfav]');
      assert(await cdp.evaluate(`!!document.querySelector('[data-fav-section="saved"] .fav-empty')`), '移除后应回到空状态');
    },
  },
  {
    name: 'favorites/storage-blocked',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      const { identifier } = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `Object.defineProperty(window, 'localStorage', { get() { throw new Error('storage disabled'); } });`,
      });
      try {
        // 先落到空页再进目标，确保是一次全新文档加载，注入的 localStorage 封锁脚本才会执行
        await cdp.send('Page.navigate', { url: 'about:blank' });
        await cdp.send('Page.navigate', { url: `${BASE}/?blocked=1#/institutions/education` });
        await waitFor(() => cdp.evaluate(`!!document.querySelector('#detail-content [data-fav]')`), { label: 'blocked detail' });
        await cdp.click('#detail-content [data-fav]');
        assertEqual(await cdp.evaluate(`document.querySelector('#detail-content [data-fav]').getAttribute('aria-pressed')`), 'true', '禁止存储时仍应在本次会话内收藏');
        await cdp.evaluate(`location.hash = '#/favorites'`);
        await waitFor(() => cdp.evaluate(`!!document.querySelector('[data-fav-section="saved"]')`), { label: 'favorites under blocked storage' });
        assertIncludes(await cdp.evaluate(`document.querySelector('.notice') ? document.querySelector('.notice').textContent : ''`), '本地存储', '应提示存储不可用');
        const names = await cdp.evaluate(`[...document.querySelectorAll('[data-fav-section="saved"] .fav-main a')].map(a => a.textContent)`);
        assert(names.includes('教育部'), '本次会话内仍应列出收藏');
      } finally {
        await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
      }
    },
  },
  {
    name: 'layout/detail-title-visible',
    async run(cdp) {
      const [w, h] = viewportOf('mate-x7-main');
      await cdp.viewport(w, h);
      await cdp.open_('#/institutions');
      const id = await cdp.evaluate(`document.querySelector('#org-list .org-row').dataset.org`);
      await cdp.click(`#org-list .org-row[data-org="${id}"]`);
      await waitFor(() => cdp.evaluate(`(() => {
        const title = document.querySelector('#inspector h2');
        if (!title) return false;
        const r = title.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight;
      })()`), { label: '中间档详情标题进入视口' });
      assertIncludes(await cdp.evaluate(`document.activeElement.tagName`), 'H2', '中间档打开详情后焦点应落在机构标题');
      assert(await cdp.evaluate(`!!document.querySelector('#inspector .detail-back-bar [data-clear-org]')`), '中间档详情顶部应提供返回列表');
    },
  },
  {
    name: 'layout/back-to-list-row',
    async run(cdp) {
      const [w, h] = viewportOf('pura-80-pro');
      await cdp.viewport(w, h);
      await cdp.open_('#/institutions?q=%E7%BB%BC%E5%90%88%E5%A4%84&page=2');
      const id = await cdp.evaluate(`(() => {
        const rows = [...document.querySelectorAll('#org-list .org-row')];
        const row = rows[4] || rows[0];
        row.scrollIntoView({ block: 'center' });
        return row.dataset.org;
      })()`);
      await sleep(220);
      const before = await cdp.evaluate(`Math.round(document.querySelector('#org-list .org-row[data-org="${id}"]').getBoundingClientRect().top)`);
      await cdp.click(`#org-list .org-row[data-org="${id}"]`);
      await waitFor(() => cdp.evaluate(`!document.querySelector('#inline-detail').hidden`), { label: '内联详情' });
      await cdp.click('#inline-detail [data-clear-org]');
      await waitFor(() => cdp.evaluate(`document.querySelector('#inline-detail').hidden`), { label: '详情收起' });
      const after = await cdp.evaluate(`(() => {
        const el = document.querySelector('#org-list .org-row[data-org="${id}"]');
        return el ? Math.round(el.getBoundingClientRect().top) : null;
      })()`);
      assert(after !== null, '返回后原行仍应在结果里');
      assert(Math.abs(after - before) <= 32, `原行偏差 ${Math.abs(after - before)}px（前 ${before}，后 ${after}）`);
      assertEqual(await cdp.evaluate(`document.activeElement.closest('[data-org]')?.dataset.org || ''`), id, '焦点应回到原机构行');
      assertIncludes(await cdp.evaluate(`document.querySelector('#directory .query-input').value`), '综合处', '返回列表应保留关键词');
    },
  },
  {
    name: 'error/invalid-id-compact',
    async run(cdp) {
      for (const key of ['mate-xts-single', 'mate-x7-main']) {
        const [w, h] = viewportOf(key);
        await cdp.viewport(w, h);
        await cdp.open_('#/institutions/not-a-real-id');
        const found = await cdp.evaluate(`(() => {
          const card = [...document.querySelectorAll('#inline-detail, #detail-content')]
            .find(el => el.getClientRects().length && el.textContent.includes('未找到该机构'));
          if (!card) return { shown: false };
          const heading = card.querySelector('h3');
          const r = heading.getBoundingClientRect();
          return { shown: r.top >= 0 && r.bottom <= innerHeight, exit: !!card.querySelector('[data-clear-org]') };
        })()`);
        assert(found.shown, `${w}px 下失效提示应在视口内可见`);
        assert(found.exit, `${w}px 下失效提示应给出返回出口`);
      }
    },
  },
  {
    name: 'layout/breakpoint-fold',
    async run(cdp) {
      const [w0, h0] = viewportOf('mate-x7-cover');
      await cdp.viewport(w0, h0);
      await cdp.open_('#/institutions');
      const id = await cdp.evaluate(`document.querySelector('#org-list .org-row').dataset.org`);
      await cdp.click(`#org-list .org-row[data-org="${id}"]`);
      await waitFor(() => cdp.evaluate(`!document.querySelector('#inline-detail').hidden`), { label: '内联详情' });
      for (const key of ['mate-x7-main', 'mate-xts-triple', 'mate-xts-dual', 'mate-x7-cover']) {
        const [w, h] = viewportOf(key);
        await cdp.viewport(w, h);
        await sleep(340);
        const view = await cdp.evaluate(`(() => {
          const title = document.querySelector('#inline-detail:not([hidden]) h2') || document.querySelector('#detail-content h2');
          if (!title) return null;
          const r = title.getBoundingClientRect();
          return { id: (location.hash.split('/')[2] || '').split('?')[0], inView: r.top >= 0 && r.bottom <= innerHeight };
        })()`);
        assert(view && view.id === id, `${w}px 下应保留所选机构`);
        assert(view.inView, `${w}px 下详情标题应在视口内`);
      }
    },
  },
  {
    name: 'filter/scope-undo',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions?branch=government&sector=%E5%AF%B9%E5%A4%96');
      const chips = await cdp.evaluate(`[...document.querySelectorAll('#active-scope [data-drop]')].map(b => b.dataset.drop)`);
      assertEqual(chips.join(','), 'branch,sector', '当前范围应逐项列出已选条件');
      assertEqual(await cdp.evaluate(`document.querySelector('#result-count').textContent.replace(/[^0-9]/g, '')`), '243', '政府体系加对外应为 243 条');
      await cdp.click('#active-scope [data-drop="sector"]');
      await waitFor(() => cdp.evaluate(`!document.querySelector('#active-scope [data-drop="sector"]')`), { label: '领域条件已移除' });
      assertEqual(await cdp.evaluate(`document.querySelector('#result-count').textContent.replace(/[^0-9]/g, '')`), '3384', '移除领域后应保留体系');
      assert(!(await cdp.evaluate(`location.hash`)).includes('sector='), '被移除的领域不应留在地址里');
      assertEqual(await cdp.evaluate(`document.activeElement.dataset.drop || ''`), 'branch', '焦点应落到相邻条件');
      assert(await cdp.evaluate(`!!document.querySelector('#org-list .org-row')`), '移除一项后应仍有结果');
    },
  },
  {
    name: 'filter/scope-undo-keyword',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions?q=%E8%B4%A2%E6%94%BF');
      await cdp.click('#active-scope [data-drop="q"]');
      await waitFor(() => cdp.evaluate(`!document.querySelector('#active-scope [data-drop]')`), { label: '关键词条件已移除' });
      assertEqual(await cdp.evaluate(`document.querySelector('#directory .query-input').value`), '', '移除关键词应清空输入框');
      assert(!(await cdp.evaluate(`location.hash`)).includes('q='), '地址里不应保留关键词');
      assertEqual(await cdp.evaluate(`document.activeElement.classList.contains('query-input')`), true, '没有其他条件时焦点应回到搜索框');
    },
  },
  {
    name: 'filter/sector-per-branch',
    async run(cdp) {
      await cdp.open_('#/institutions?branch=party');
      const party = await cdp.evaluate(`[...document.querySelectorAll('.sector-chips:not(.level-chips) button')].map(b => b.textContent)`);
      assertEqual(party.join(','), '全部领域,中枢,对外,司法,国防', '党务体系不应给出实际不存在的领域');
      await cdp.open_('#/institutions?branch=parliament');
      const parliament = await cdp.evaluate(`[...document.querySelectorAll('.sector-chips:not(.level-chips) button')].map(b => b.textContent)`);
      assertEqual(parliament.join(','), '全部领域,中枢', '议会体系只有中枢一个领域');
    },
  },
  {
    name: 'filter/invalid-combo-cleared',
    async run(cdp) {
      await cdp.open_('#/institutions');
      await cdp.setHash('#/institutions?branch=party&sector=' + encodeURIComponent('生产'));
      await waitFor(() => cdp.evaluate(`!location.hash.includes('sector=')`), { label: '无效领域已从地址清掉' });
      assertEqual(await cdp.evaluate(`document.querySelector('#result-count').textContent.replace(/[^0-9]/g, '')`), '482', '清掉无效领域后应保留体系范围');
      assertEqual(await cdp.evaluate(`!!document.querySelector('#active-scope [data-drop="sector"]')`), false, '不应留下一个必然为空的领域条件');
    },
  },
  {
    name: 'filter/parent-owns-branch',
    async run(cdp) {
      await cdp.open_('#/institutions');
      await cdp.setHash('#/institutions?branch=party&parent=state-council');
      await waitFor(() => cdp.evaluate(`location.hash.includes('branch=government')`), { label: '体系按直属范围改正' });
      assert(!(await cdp.evaluate(`location.hash`)).includes('branch=party'), '直属范围决定体系，冲突的体系应被改正');
      assertEqual(await cdp.evaluate(`!!document.querySelector('#active-scope [data-drop="parent"]')`), true, '当前范围应显示直属机构');
      assert(Number(await cdp.evaluate(`document.querySelector('#result-count').textContent.replace(/[^0-9]/g, '')`)) > 0, '直属范围应有结果');
    },
  },
  {
    name: 'filter/empty-exits',
    async run(cdp) {
      await cdp.open_('#/institutions');
      await cdp.setHash('#/institutions?branch=party&q=' + encodeURIComponent('zzzz-not-exist'));
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#org-list .empty')`), { label: '空结果' });
      const exits = await cdp.evaluate(`[...document.querySelectorAll('#org-list .empty [data-drop]')].map(b => b.dataset.drop)`);
      assertEqual(exits.join(','), 'q,filters', '空结果应分别给出关键词与其他条件的出口');
      assertEqual(await cdp.evaluate(`document.querySelector('#directory .query-input').value`), 'zzzz-not-exist', '空结果应保留用户已输入的关键词');
      await cdp.click('#org-list .empty [data-drop="q"]');
      await waitFor(() => cdp.evaluate(`!location.hash.includes('q=')`), { label: '关键词已清除' });
      assertEqual(await cdp.evaluate(`document.querySelector('#result-count').textContent.replace(/[^0-9]/g, '')`), '482', '只清关键词应保留体系范围');
    },
  },
  {
    name: 'filter/duplicate-name-path',
    async run(cdp) {
      await cdp.open_('#/institutions?q=' + encodeURIComponent('电子商务司'));
      const rows = await cdp.evaluate(`[...document.querySelectorAll('#org-list .org-row')]
        .filter(r => r.querySelector('h3').textContent === '电子商务司')
        .map(r => (r.querySelector('.org-context') || {}).textContent || '')`);
      assertEqual(rows.length, 2, '两个电子商务司都应在结果里');
      assert(rows.every(text => text.includes('/')), `同名机构应给出所属路径（实际 ${JSON.stringify(rows)}）`);
      assert(rows[0] !== rows[1], '两个同名机构的路径应能区分');
    },
  },
  {
    name: 'touch/compact-targets',
    async run(cdp) {
      const [w, h] = viewportOf('mate-x7-cover');
      await cdp.viewport(w, h);
      await cdp.open_('#/institutions?branch=party');
      await cdp.click('#filter-panel > summary');
      const sizes = await cdp.evaluate(`(() => {
        const shown = sel => [...document.querySelectorAll(sel)].filter(el => el.getClientRects().length);
        const min = sel => { const els = shown(sel); return els.length ? Math.round(Math.min(...els.map(el => el.getBoundingClientRect().height))) : 0; };
        return {
          tabs: min('.tabs button'),
          sectors: min('.sector-chips:not(.level-chips) button'),
          levels: min('.level-chips button'),
          pages: min('.page-buttons button'),
          scope: min('#active-scope button'),
          filterSummary: min('#filter-panel > summary'),
          treeSummary: min('#tree-panel > summary'),
        };
      })()`);
      for (const [name, value] of Object.entries(sizes)) assert(value >= 44, `${name} 的可点高度只有 ${value}px`);
      const id = await cdp.evaluate(`(() => {
        const row = document.querySelector('#org-list .org-row');
        const r = row.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.top - innerHeight / 2, behavior: 'instant' });
        return row.dataset.org;
      })()`);
      await sleep(200);
      await cdp.click(`#org-list .org-row[data-org="${id}"]`);
      await waitFor(() => cdp.evaluate(`!document.querySelector('#inline-detail').hidden`), { label: '内联详情' });
      const back = await cdp.evaluate(`(() => {
        const r = document.querySelector('#inline-detail .inline-close').getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height) };
      })()`);
      assert(back.h >= 44 && back.w >= 44, `返回列表的可点区域只有 ${back.w}×${back.h}px`);
    },
  },
  {
    name: 'touch/home-search-and-quick-links',
    async run(cdp) {
      const [w, h] = viewportOf('mate-x7-cover');
      await cdp.viewport(w, h);
      await cdp.open_('#/');
      const submit = await cdp.evaluate(`(() => {
        const r = document.querySelector('.searchbox[data-search-form="home"] button[type="submit"]').getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height) };
      })()`);
      assert(submit.h >= 44, `首页搜索按钮高 ${submit.h}px，未达 44px`);
      const hits = await cdp.evaluate(`(() => {
        const out = [];
        for (const a of document.querySelectorAll('.quick-links a')) {
          const first = a.getBoundingClientRect();
          window.scrollTo({ top: window.scrollY + first.top - innerHeight / 2, behavior: 'instant' });
          const r = a.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          const hit = dy => { const el = document.elementFromPoint(x, y + dy); return Boolean(el && el.closest('.quick-links a')); };
          out.push({ text: a.textContent.trim(), top: hit(-21), mid: hit(0), bottom: hit(21) });
        }
        return out;
      })()`);
      assertEqual(hits.length, 7, `快捷链接应有 7 个入口（实际 ${hits.length}）`);
      assert(!hits.some(row => row.text === '战舰档案'), '首页快捷链接不应包含战舰档案');
      for (const row of hits) assert(row.mid && row.top && row.bottom, `快捷链接「${row.text}」的可点区域不足 44px（${JSON.stringify(row)}）`);
    },
  },
  {
    name: 'tree/locate-focus',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions/education');
      await cdp.click('[data-locate]');
      await waitFor(() => cdp.evaluate(`(() => {
        const el = document.activeElement;
        return el && (el.dataset.org || el.dataset.treeParent) === 'education';
      })()`), { label: '定位到教育部的树节点' });
      const box = await cdp.evaluate(`(() => {
        const r = document.activeElement.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom) };
      })()`);
      assert(box.top >= 0 && box.bottom <= 900, `定位后树节点应在视口内（top ${box.top}，bottom ${box.bottom}）`);
    },
  },
  {
    name: 'local/home-quick-link',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/');
      const href = await cdp.evaluate(`(() => {
        const link = [...document.querySelectorAll('.quick-links a')].find(a => a.textContent.trim() === '地方政府');
        return link ? link.getAttribute('href') : '';
      })()`);
      assertEqual(href, '#/local-government', '首页快速访问应给出地方政府入口');
      await cdp.click('.quick-links a[href="#/local-government"]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/local-government'`), { label: '进入地方政府' });
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#local-rows .local-row')`), { label: '州目录已渲染' });
    },
  },
  {
    name: 'local/mode-switch',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions');
      const labels = await cdp.evaluate(`[...document.querySelectorAll('.mode-switch a')].map(a => a.textContent.trim() + ':' + (a.getAttribute('aria-current') || '-'))`);
      assertEqual(labels.join(','), '中央机构:page,地方政府:-', '机构名录页首应有两个入口且当前项为中央机构');
      await cdp.click('.mode-switch a[href="#/local-government"]');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.local-page')`), { label: '地方政府页' });
      const back = await cdp.evaluate(`[...document.querySelectorAll('.mode-switch a')].map(a => a.textContent.trim() + ':' + (a.getAttribute('aria-current') || '-'))`);
      assertEqual(back.join(','), '中央机构:-,地方政府:page', '地方政府页首应标出当前范围');
      await cdp.click('.mode-switch a[href="#/institutions"]');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#org-list')`), { label: '回到中央机构' });
    },
  },
  {
    name: 'local/state-list',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/local-government');
      const rows = await cdp.evaluate(`document.querySelectorAll('#local-rows .local-row').length`);
      assertEqual(rows, 227, '默认应列出全部州级区划');
      const first = await cdp.evaluate(`document.querySelector('#local-rows .local-row').textContent`);
      assertIncludes(first, '天京', '首条应为天京');
      assertIncludes(first, '京', '天京的层级标注应为京');
      // 筛选只影响当前这一层，不发请求
      await cdp.evaluate(`(() => {
        const input = document.querySelector('[data-local-filter]');
        input.value = '崖';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await sleep(160);
      const shown = await cdp.evaluate(`[...document.querySelectorAll('#local-rows .local-row')].filter(r => !r.hidden).length`);
      assertEqual(shown, 1, '筛选「崖」应只剩崖州');
      assertIncludes(await cdp.evaluate(`document.querySelector('#local-filter-note').textContent`), '命中', '筛选应给出命中条数');
    },
  },
  {
    name: 'local/drill-down-and-breadcrumb',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/local-government');
      const state = await cdp.evaluate(`window.PORTAL_LOCAL.states.find(s => s.name === '天州')`);
      const stateHref = await cdp.evaluate(`[...document.querySelectorAll('#local-rows .local-row')].map(a => a.getAttribute('href')).slice(0, 4)`);
      assert(stateHref.includes(`#/local-government/${state.id}`), `州行链接应指向该州（实际 ${stateHref.join(' ')}）`);
      await tap(cdp, `#local-rows .local-row[href="#/local-government/${state.id}"]`);
      await waitFor(() => cdp.evaluate(`document.querySelector('.local-head h1')?.textContent === '天州'`), { label: '进入天州' });
      const stateFacts = await cdp.evaluate(`document.querySelector('.local-facts').textContent`);
      assertIncludes(stateFacts, '朝歌市', '州详情应写明州治');
      assertIncludes(stateFacts, '下辖', '州详情应写明下辖数');

      const province = state.provinces.find(p => p.name === '京兆省');
      await tap(cdp, `.local-list a[href="#/local-government/${state.id}/${province.id}"]`);
      await waitFor(() => cdp.evaluate(`document.querySelector('.local-head h1').textContent === '京兆省'`), { label: '进入京兆省' });
      const cityCount = await cdp.evaluate(`document.querySelectorAll('.local-city-grid a').length`);
      assertEqual(cityCount, province.cities.length, '省页应列出全部所属市');
      assertIncludes(await cdp.evaluate(`document.querySelector('.local-facts').textContent`), '天州', '省页应写明上级州');

      const city = province.cities[0];
      await tap(cdp, `.local-city-grid a[href="#/local-government/${state.id}/${province.id}/${city[0]}"]`);
      await waitFor(() => cdp.evaluate(`document.querySelector('.local-head h1').textContent === '${city[1]}'`), { label: '进入市页' });
      const cityFacts = await cdp.evaluate(`document.querySelector('.local-facts').textContent`);
      assertIncludes(cityFacts, '京兆省', '市页应写明上级省');
      assertIncludes(cityFacts, '名录未列', '市页下辖应写明名录未列');

      // 面包屑回到上一级
      await tap(cdp, '.local-crumb a[href="#/local-government/' + state.id + '/' + province.id + '"]');
      await waitFor(() => cdp.evaluate(`document.querySelector('.local-head h1').textContent === '京兆省'`), { label: '面包屑回省' });
      await tap(cdp, '.local-crumb a[href="#/local-government/' + state.id + '"]');
      await waitFor(() => cdp.evaluate(`document.querySelector('.local-head h1').textContent === '天州'`), { label: '面包屑回州' });
    },
  },
  {
    name: 'local/organ-cards',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/local-government');
      await waitFor(() => cdp.evaluate(`!!window.PORTAL_LOCAL`), { label: '地方名录已载入' });
      const ids = await cdp.evaluate(`(() => {
        const d = window.PORTAL_LOCAL;
        const tz = d.states.find(s => s.name === '天州');
        const jz = tz.provinces.find(p => p.name === '京兆省');
        const tj = d.states.find(s => s.name === '天京');
        return { tz: tz.id, jz: jz.id, city: jz.cities.find(c => c[1] === '长安市')[0], tj: tj.id };
      })()`);

      const names = async (hash, label) => {
        await cdp.open_(hash);
        await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-organ').length === 3`), { label: `${label} 列出三个机关` });
        return cdp.evaluate(`[...document.querySelectorAll('.local-organ strong')].map(el => el.textContent.trim())`);
      };

      // 三级同一套后缀，前缀接「天华帝国」，与中央三套同构
      assertEqual(
        (await names(`#/local-government/${ids.tz}`, '州页')).join(' / '),
        '天华帝国帝国党天州委员会 / 天华帝国天州政府委员会 / 天华帝国天州人民议会',
        '州页三个机关的全称应为党、政、议各一条',
      );
      assertEqual(
        (await names(`#/local-government/${ids.tz}/${ids.jz}`, '省页')).join(' / '),
        '天华帝国帝国党京兆省委员会 / 天华帝国京兆省政府委员会 / 天华帝国京兆省人民议会',
        '省页三个机关的全称应按省名拼接',
      );
      assertEqual(
        (await names(`#/local-government/${ids.tz}/${ids.jz}/${ids.city}`, '市页')).join(' / '),
        '天华帝国帝国党长安市委员会 / 天华帝国长安市政府委员会 / 天华帝国长安市人民议会',
        '市页三个机关的全称应按市名拼接',
      );
      // 天京按源文件为州级，但按市制称名，全称带「市」
      assertEqual(
        (await names(`#/local-government/${ids.tj}`, '天京页')).join(' / '),
        '天华帝国帝国党天京市委员会 / 天华帝国天京市政府委员会 / 天华帝国天京市人民议会',
        '天京的机关称名按体例表取「天京市」',
      );

      // 机关名已按体例补全，不再出现占位式的「机关名称尚未录入」
      const noteOf = async hash => {
        await cdp.open_(hash);
        await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-organ').length === 3`), { label: '机关节' });
        return cdp.evaluate(`document.querySelector('.local-page').textContent`);
      };
      const cityBody = await noteOf(`#/local-government/${ids.tz}/${ids.jz}/${ids.city}`);
      assert(!cityBody.includes('尚未录入'), '机关名称已补全，市级不应再提示尚未录入');
      assertIncludes(cityBody, '下设机构见下节', '市页机关节应指向下设机构一节');
      const stateBody = await noteOf(`#/local-government/${ids.tz}`);
      assertIncludes(stateBody, '下设机构见下节', '州页机关节应指向下设机构一节');

      // 425 像素下三张卡改单列，且不横向溢出
      await cdp.viewport(425, 890);
      await cdp.open_(`#/local-government/${ids.tz}/${ids.jz}/${ids.city}`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-organ').length === 3`), { label: '手机市页机关卡' });
      const narrow = await cdp.evaluate(`(() => {
        const grid = document.querySelector('.local-organs');
        return {
          columns: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      })()`);
      assertEqual(narrow.columns, 1, '手机上三张机关卡应改为单列');
      assert(narrow.overflow <= 1, `手机上不应横向滚动（超出 ${narrow.overflow}）`);
    },
  },
  {
    name: 'local/deep-link-city',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      const state = await cdp.evaluate(`window.PORTAL_LOCAL.states.find(s => s.name === '天州')`);
      const province = state.provinces.find(p => p.name === '京兆省');
      const city = province.cities[0];
      await cdp.open_(`#/local-government/${state.id}/${province.id}/${city[0]}`);
      const view = await cdp.evaluate(`(() => {
        const facts = [...document.querySelectorAll('.local-facts div')].map(d => d.querySelector('dt').textContent + '=' + d.querySelector('dd').textContent);
        return { title: document.querySelector('.local-head h1').textContent, facts, crumb: document.querySelector('.local-crumb').textContent, hash: location.hash };
      })()`);
      assertEqual(view.title, city[1], '直接打开市级地址应显示该市');
      assertIncludes(view.facts.join(' '), '上级区划=京兆省', '应显示完整归属');
      assertIncludes(view.crumb, '天州', '面包屑应含所属州');
      assertIncludes(view.crumb, '京兆省', '面包屑应含所属省');
      assertIncludes(view.hash, `${province.id}/${city[0]}`, '地址应保留完整区划段');
    },
  },
  {
    name: 'local/search-names-and-organ',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      const cases = [
        ['天州', '天州'],
        ['京兆省', '京兆省'],
        ['长安市', '长安市'],
      ];
      for (const [query, expect] of cases) {
        await cdp.open_(`#/search?q=${encodeURIComponent(query)}&type=local`);
        await waitFor(() => cdp.evaluate(`!!document.querySelector('#search-results .search-hit')`), { label: `检索 ${query}` });
        const hits = await cdp.evaluate(`[...document.querySelectorAll('#search-results .search-hit h3')].map(h => h.textContent)`);
        assert(hits.includes(expect), `检索「${query}」应命中 ${expect}（实际 ${hits.slice(0, 5).join('、')}）`);
      }
      // 机关全称：结果卡直接给出命中的机关名，并落到该机关所属的区划
      const organCases = [
        ['天华帝国京兆省政府委员会', '天华帝国京兆省政府委员会', '京兆省'],
        ['天华帝国帝国党天州委员会', '天华帝国帝国党天州委员会', '天州'],
        ['天华帝国长安市人民议会', '天华帝国长安市人民议会', '长安市'],
      ];
      for (const [query, expectTitle, expectOwner] of organCases) {
        await cdp.open_(`#/search?q=${encodeURIComponent(query)}&type=local`);
        await waitFor(() => cdp.evaluate(`!!document.querySelector('#search-results .search-hit')`), { label: `检索 ${query}` });
        const first = await cdp.evaluate(`(() => {
          const hit = document.querySelector('#search-results .search-hit');
          return { title: hit.querySelector('h3').textContent.trim(), sub: hit.querySelector('p').textContent.trim(), href: hit.getAttribute('href') };
        })()`);
        assertEqual(first.title, expectTitle, `检索「${query}」的首条应是该机关全称`);
        assertIncludes(first.sub, expectOwner, `机关结果应写出所属区划（实际 ${first.sub}）`);
        assert(first.href.startsWith('#/local-government/'), `机关结果应落到区划页（实际 ${first.href}）`);
        const count = await cdp.evaluate(`document.querySelectorAll('#search-results .search-hit').length`);
        assertEqual(count, 1, `机关全称应只回到一条区划结果（实际 ${count} 条）`);
      }
      // 按住日习惯写「人民政府」也能回到区划，不再出现「机关名称尚未录入」
      await cdp.open_(`#/search?q=${encodeURIComponent('京兆省人民政府')}&type=local`);
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#search-results .search-hit')`), { label: '检索京兆省人民政府' });
      const fallback = await cdp.evaluate(`document.querySelector('#search-results .search-hit h3').textContent.trim()`);
      assertEqual(fallback, '京兆省', '按「人民政府」检索应回到对应区划');
      const text = await cdp.evaluate(`document.querySelector('#search-results').textContent`);
      assert(!text.includes('尚未录入'), '机关名称已按体例补全，不应再提示「尚未录入」');
    },
  },
  {
    name: 'local/search-same-name',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/search?q=%E5%A4%A9%E6%B2%B3%E5%B8%82&type=local');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('#search-results .search-hit').length >= 2`), { label: '天河市两条结果' });
      const rows = await cdp.evaluate(`[...document.querySelectorAll('#search-results .search-hit')].map(a => ({ name: a.querySelector('h3').textContent, parent: a.querySelector('p').textContent }))`);
      const hezhou = rows.find(row => row.parent.includes('河州'));
      const kangzhou = rows.find(row => row.parent.includes('康州'));
      assert(hezhou, `应有一条归属河州（实际 ${JSON.stringify(rows)}）`);
      assert(kangzhou, `应有一条归属康州（实际 ${JSON.stringify(rows)}）`);
      // 同名条目进入后各是各的属地：点河州那条，详情必须写河州
      const href = await cdp.evaluate(`[...document.querySelectorAll('#search-results .search-hit')]
        .find(a => a.querySelector('p').textContent.includes('河州')).getAttribute('href')`);
      await tap(cdp, `#search-results .search-hit[href="${href}"]`);
      await waitFor(() => cdp.evaluate(`document.querySelector('.local-head h1')?.textContent === '天河市'`), { label: '进入河州的天河市' });
      assertIncludes(await cdp.evaluate(`document.querySelector('.local-facts').textContent`), '河州', '同名条目应落在自己的属地');
    },
  },
  {
    name: 'local/mobile-one-level',
    async run(cdp) {
      for (const key of ['mate-x7-main', 'pura-80-pro']) {
        const [w, h] = viewportOf(key);
        await cdp.viewport(w, h);
        await cdp.open_('#/local-government');
        const state = await cdp.evaluate(`window.PORTAL_LOCAL.states.find(s => s.name === '天州')`);
        const province = state.provinces[0];
        await cdp.open_(`#/local-government/${state.id}/${province.id}`);
        const view = await cdp.evaluate(`(() => {
          const crumb = document.querySelector('.local-crumb');
          const r = crumb.getBoundingClientRect();
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            crumbVisible: r.top >= 0 && r.bottom <= innerHeight,
            levels: document.querySelectorAll('.local-head h1').length,
            cities: document.querySelectorAll('.local-city-grid a').length,
          };
        })()`);
        assert(view.overflow <= 1, `${w}px 下不应横向滚动（超出 ${view.overflow}）`);
        assert(view.crumbVisible, `${w}px 下面包屑应在首屏内`);
        assertEqual(view.levels, 1, `${w}px 下只应显示当前层级的标题`);
        assert(view.cities > 0, `${w}px 下应列出该省所属市`);
      }
    },
  },
  {
    name: 'local/subordinate-units',
    async run(cdp) {
      await cdp.viewport(1440, 1000);
      await cdp.open_('#/local-government');
      await waitFor(() => cdp.evaluate(`!!window.PORTAL_LOCAL`), { label: '地方名录已载入' });
      const ids = await cdp.evaluate(`(() => {
        const d = window.PORTAL_LOCAL;
        const tz = d.states.find(s => s.name === '天州');
        const jz = tz.provinces.find(p => p.name === '京兆省');
        return { tz: tz.id, jz: jz.id, city: jz.cities.find(c => c[1] === '长安市')[0],
          capital: d.states.find(s => s.name === '天京').id, seat: tz.seat[0],
          county: (() => { for (const s of d.states) for (const p of s.provinces || []) { const c = (p.cities || []).find(x => x[1].endsWith('县')); if (c) return { s: s.id, p: p.id, c: c[0] }; } return null; })() };
      })()`);

      await cdp.open_(`#/local-government/${ids.tz}`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-unit').length > 0`), { label: '州页列出下设机构' });
      const state = await cdp.evaluate(`(() => {
        const rows = [...document.querySelectorAll('.local-unit')];
        const find = name => rows.find(row => row.textContent.includes(name)) || {};
        return {
          count: rows.length,
          tier: document.querySelector('.local-subhead[data-unit-tier]').dataset.unitTier,
          standing: (find('常务委员会').querySelector('strong') || {}).textContent || '',
          office: (find('办公室').querySelector('strong') || {}).textContent || '',
          officeDuty: (find('办公室').querySelector('small') || {}).textContent || '',
          kinds: [...document.querySelectorAll('.local-units-kind')].map(el => el.textContent.trim()),
          branch: document.querySelector('.local-units-branch').textContent.replace(/\s+/g, ' ').trim(),
          branches: [...document.querySelectorAll('.local-units-branch')].map(el => el.textContent.replace(/\s+/g, ' ').trim()),
          finance: (find('财政局').querySelector('strong') || {}).textContent || '',
          court: (find('高等法院').querySelector('strong') || {}).textContent || '',
          budget: (find('人民议会预算委员会').querySelector('strong') || {}).textContent || '',
          allText: document.querySelector('.local-units-branch').parentElement.textContent,
          note: document.querySelector('.local-unit-note').textContent.trim(),
          asset: (rows.find(row => row.textContent.includes('国家资产局')) || {}).textContent || '',
          courtBranch: (find('高等法院').dataset || {}).branch || '',
          procurator: (find('检察院').querySelector('strong') || {}).textContent || '',
          procuratorBranch: (find('检察院').dataset || {}).branch || '',
          noOldProcurator: !document.querySelector('.local-page').textContent.includes('检察署'),
        };
      })()`);
      // 82 个下设机构：党务 25（含常务机关），政府 35，议会 22（后两者无常委会）
      assertEqual(state.count, 82, `州页应列出 82 个下设机构（实际 ${state.count}）`);
      assertEqual(state.tier, 'state', '州页应按州级名单渲染');
      assertEqual(state.standing, '帝国党天州常务委员会', '州级应设常务委员会');
      assertEqual(state.office, '帝国党天州办公室', '党务全称应按「帝国党 + 区划称名 + 机构名」拼出');
      assertIncludes(state.officeDuty, '文书、会务、督办', '每行应写出该机构的职掌');
      assertEqual(state.kinds.join(' / '), '常务机关 / 工作部门 / 单列 / 工作部门 / 单列 / 工作部门 / 单列', '三体系各区块独立分栏，只党务有常务机关');
      assertIncludes(state.branch, '党务体系', '首个区块应为党务体系');
      assertIncludes(state.branch, '帝国党天州', '党务区块应标明全称共用的前缀');
      assertEqual(state.branches.length, 3, '党务、政府、议会各占一个区块');
      assert(state.branches.some(text => text.includes('政府体系') && text.includes('天华帝国天州')), '政府区块应标明前缀为天华帝国天州');
      assert(state.branches.some(text => text.includes('议会体系') && text.includes('天华帝国天州')), '议会区块应标明前缀为天华帝国天州');
      assertEqual(state.finance, '天华帝国天州财政局', '政府全称应按「天华帝国 + 区划称名 + 机构名」拼出');
      assertEqual(state.court, '天华帝国天州高等法院', '政府单列机构也应带全称前缀');
      assertEqual(state.budget, '天华帝国天州人民议会预算委员会', '议会全称自带「人民议会」');
      assert(!state.allText.includes('人民议会常务委员会'), '议会侧不设常务委员会');
      assert(!state.note.includes('名录未列'), '三系齐全时不再提示缺项');
      assertIncludes(state.asset, '经济事务委员会下设', '国家资产局应写明其上级是经济事务委员会');
      assertEqual(state.courtBranch, 'parliament', '法院应归议会体系，对议会负责');
      assertEqual(state.procurator, '天华帝国天州检察院', '检察署已改称检察院');
      assertEqual(state.procuratorBranch, 'parliament', '检察院应归议会体系单列，不属政府');
      assert(state.noOldProcurator, '页面不应再出现旧名检察署');

      // 省、市两级沿用同一份名单；按区划实际等级取名单，不按所在容器：
      // 天京（京、州级）取州级，州治市（省级市）与省取省级，其余市与县取市级。
      for (const [hash, label, tier] of [
        [`#/local-government/${ids.tz}/${ids.jz}`, '省页', 'province'],
        [`#/local-government/${ids.tz}/${ids.jz}/${ids.city}`, '市页', 'city'],
        [`#/local-government/${ids.tz}/${ids.seat}`, '州治市页', 'province'],
        [`#/local-government/${ids.capital}`, '天京页', 'state'],
        ...(ids.county ? [[`#/local-government/${ids.county.s}/${ids.county.p}/${ids.county.c}`, '县页', 'county']] : []),
      ]) {
        await cdp.open_(hash);
        await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-unit').length === 82`), { label: `${label}列出 82 个下设机构` });
        const got = await cdp.evaluate(`(() => {
          const names = [...document.querySelectorAll('.local-unit strong')].map(el => el.textContent.trim());
          return {
            count: names.length,
            tier: document.querySelector('.local-subhead[data-unit-tier]').dataset.unitTier,
            standing: names[0] || '',
            bank: names.find(name => /总行|分行|支行/.test(name)) || '',
            court: names.find(name => name.includes('法院')) || '',
          };
        })()`);
        assertEqual(got.count, 82, `${label}应列出 82 个下设机构（实际 ${got.count}）`);
        assertEqual(got.tier, tier, `${label}应按${tier}名单渲染`);
        assert(got.standing.includes('常务委员会'), `${label}也应设常务委员会`);
        if (label === '天京页') assertEqual(got.standing, '帝国党天京市常务委员会', '天京的下设机构全称也应带「市」');
        const expected = {
          '省页': ['天华帝国京兆省分行', '天华帝国京兆省中级法院'],
          '市页': ['天华帝国长安市市中心支行', '天华帝国长安市基层法院'],
          '州治市页': ['天华帝国朝歌市分行', '天华帝国朝歌市中级法院'],
          '天京页': ['天华帝国天京市州总行', '天华帝国天京市高等法院'],
          '县页': ['天华帝国滦平县支行', '天华帝国滦平县基层法院'],
        }[label];
        if (expected) {
          assertEqual(got.bank, expected[0], `${label}银行应按层级改名（实际 ${got.bank}）`);
          assertEqual(got.court, expected[1], `${label}法院应按层级改名（实际 ${got.court}）`);
        }
      }

      // 窄屏下一列显示，且不横向溢出
      await cdp.viewport(425, 900);
      await cdp.open_(`#/local-government/${ids.tz}`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-unit').length > 0`), { label: '窄屏列出下设机构' });
      const narrow = await cdp.evaluate(`(() => {
        const rows = [...document.querySelectorAll('.local-unit')];
        const widths = rows.map(row => Math.round(row.getBoundingClientRect().width));
        return { overflow: document.documentElement.scrollWidth - innerWidth, distinct: new Set(widths).size, count: rows.length };
      })()`);
      assert(narrow.overflow <= 1, `425px 下不应横向滚动（超出 ${narrow.overflow}）`);
      assertEqual(narrow.distinct, 1, '425px 下设机构应单列排布');

      // 机构全称可直接检索，结果落到所属区划，并标出它是下设机构
      await cdp.viewport(1280, 900);
      await cdp.open_(`#/search?q=${encodeURIComponent('帝国党天州军事委员会')}&type=local`);
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#search-results .search-hit')`), { label: '检索下设机构' });
      const hit = await cdp.evaluate(`(() => {
        const row = document.querySelector('#search-results .search-hit');
        return {
          title: row.querySelector('h3').textContent.trim(),
          sub: row.querySelector('p').textContent.trim(),
          small: row.querySelector('small').textContent.trim(),
          href: row.getAttribute('href'),
          count: document.querySelectorAll('#search-results .search-hit').length,
        };
      })()`);
      assertEqual(hit.title, '帝国党天州军事委员会', `检索下设机构应给出全称（实际 ${hit.title}）`);
      assertIncludes(hit.sub, '天州', '结果应写出所属区划');
      assertIncludes(hit.small, '下设机构', '结果应标明这是下设机构而非三个地方机关');
      assert(hit.href.startsWith('#/local-government/'), `结果应落到区划页（实际 ${hit.href}）`);
      assertEqual(hit.count, 1, `下设机构全称应只回到一条区划结果（实际 ${hit.count} 条）`);

      // 首都的称名被体例表覆盖为「天京市」，机关与下设机构全称检索也要命中
      for (const [keyword, expected] of [
        ['天华帝国帝国党天京市委员会', '天华帝国帝国党天京市委员会'],
        ['帝国党天京市常务委员会', '帝国党天京市常务委员会'],
        ['天华帝国天州财政局', '天华帝国天州财政局'],
        ['天华帝国天州人民议会预算委员会', '天华帝国天州人民议会预算委员会'],
      ]) {
        await cdp.open_(`#/search?q=${encodeURIComponent(keyword)}&type=local`);
        await waitFor(() => cdp.evaluate(`!!document.querySelector('#search-results .search-hit')`), { label: `检索 ${keyword}` });
        const found = await cdp.evaluate(`(() => {
          const row = document.querySelector('#search-results .search-hit');
          return { title: row.querySelector('h3').textContent.trim(), count: document.querySelectorAll('#search-results .search-hit').length };
        })()`);
        assertEqual(found.title, expected, `检索「${keyword}」应给出全称`);
        assertEqual(found.count, 1, `检索「${keyword}」应只回到一条结果`);
      }
      // 下设机构筛选：按体系、按类别切换，不发请求也不改地址
      await cdp.viewport(1440, 1000);
      await cdp.open_(`#/local-government/${ids.tz}`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-unit').length === 82`), { label: '筛选前' });
      const totals = await cdp.evaluate(`(() => { const rows = [...document.querySelectorAll('.local-unit')]; return {
        party: rows.filter(r => r.dataset.branch === 'party').length,
        single: rows.filter(r => r.dataset.kind === '单列').length,
      }; })()`);
      assertEqual(totals.party, 25, '党务体系应有 25 项');
      const visibleCount = () => cdp.evaluate(`[...document.querySelectorAll('.local-unit')].filter(r => !r.hidden).length`);
      await tap(cdp, '[data-unit-filter="branch:party"]');
      assertEqual(await visibleCount(), totals.party, '按体系筛选应只留党务');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-unit-filter="branch:party"]').getAttribute('aria-pressed')`), 'true', '筛选按钮应标出当前选择');
      await tap(cdp, '[data-unit-filter="kind:单列"]');
      assertEqual(await visibleCount(), 3, '党务 + 单列只剩纪律检查委员会、军事委员会、经济事务委员会');
      await tap(cdp, '[data-unit-filter="branch:all"]');
      assertEqual(await visibleCount(), totals.single, '按类别筛选应跨体系保留所有单列机构');
      const filteredNote = await cdp.evaluate(`document.querySelector('#unit-filter-note').textContent.trim()`);
      assertIncludes(filteredNote, '/ 82', '筛选栏应给出命中数与总数');
      await cdp.open_(`#/local-government/${ids.tz}/${ids.jz}`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.local-unit').length === 82`), { label: '筛选后的省页' });
      assertEqual(await visibleCount(), totals.single, '筛选选择应跨区划保留');

      // 机构短名检索：不必先背全称
      await cdp.open_(`#/search?q=${encodeURIComponent('财政局')}&type=local`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('#search-results .search-hit').length > 0`), { label: '短名检索财政局' });
      const short = await cdp.evaluate(`(() => {
        const rows = [...document.querySelectorAll('#search-results .search-hit')];
        return {
          title: rows[0].querySelector('h3').textContent.trim(),
          small: rows[0].querySelector('small').textContent.trim(),
          count: rows.length,
          text: document.querySelector('#search-results').textContent,
        };
      })()`);
      assertEqual(short.title, '天华帝国天京市财政局', '短名检索首条应是州级区划中的机构全称');
      assertIncludes(short.small, '下设机构', '短名结果应标为下设机构');
      assert(short.count > 1, `同名机构应逐区划列出（实际 ${short.count} 条）`);
      assertIncludes(short.text, '按机构名检索时', '检索说明应告知同名机构分列');
      await cdp.open_(`#/search?q=${encodeURIComponent('支行')}&type=local`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('#search-results .search-hit').length > 0`), { label: '短名检索支行' });
      const countyHit = await cdp.evaluate(`document.querySelector('#search-results .search-hit h3').textContent.trim()`);
      assertEqual(countyHit, '天华帝国滦平县支行', '县级银行应按支行检索');
    },
  },
  {
    name: 'device/huawei-nine-forms',
    async run(cdp) {
      // 按适配基线的九种华为形态跑关键页面；这里只能模拟 CSS 视口，不能替代真机手势与浏览器实现
      for (const device of DEVICES) {
        const [w, h] = device.viewport;
        const label = `${device.model} ${device.form}`;
        await cdp.viewport(w, h);

        await cdp.open_('#/');
        await waitFor(() => cdp.evaluate(`!!document.querySelector('#view')`), { label: `${label} 首页` });
        const homeOverflow = await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`);
        assert(homeOverflow <= 1, `${label} 首页横向溢出 ${homeOverflow}px`);

        await cdp.open_('#/institutions');
        await waitFor(() => cdp.evaluate(`document.querySelectorAll('#org-list .org-row').length > 0`), { label: `${label} 名录` });
        await tap(cdp, '#org-list .org-row');
        await waitFor(() => cdp.evaluate(`(() => {
          const host = document.querySelector('#inline-detail:not([hidden]), #inspector:not([hidden])');
          return !!host && !!host.querySelector('h2');
        })()`), { label: `${label} 详情` });
        const detail = await cdp.evaluate(`(() => {
          const host = document.querySelector('#inline-detail:not([hidden]), #inspector:not([hidden])');
          const title = host.querySelector('h2');
          const rect = title.getBoundingClientRect();
          return {
            visible: rect.top >= 0 && rect.bottom <= innerHeight,
            focused: document.activeElement === title,
            name: title.textContent.trim(),
            overflow: document.documentElement.scrollWidth - innerWidth,
          };
        })()`);
        assert(detail.visible, `${label} 详情标题未进入视口：${JSON.stringify(detail)}`);
        if (w >= 961) {
          // 并列档不抢焦点：留在被点的列表行，标题只保证看得见
          const onRow = await cdp.evaluate(`document.activeElement?.classList?.contains('org-row') === true`);
          assert(detail.focused || onRow, `${label} 并列档焦点既不在标题也不在原行：${detail.name}`);
        } else {
          assert(detail.focused, `${label} 打开详情后焦点未落在标题：${detail.name}`);
        }
        assert(detail.overflow <= 1, `${label} 名录横向溢出 ${detail.overflow}px`);

        await cdp.open_('#/governance');
        await waitFor(() => cdp.evaluate(`!!document.querySelector('.reading-toc-list')`), { label: `${label} 阅读页` });
        const toc = await cdp.evaluate(`(() => {
          const list = document.querySelector('.reading-toc-list');
          return { open: list.open === true, compact: matchMedia('(max-width:720px)').matches };
        })()`);
        assertEqual(toc.open, !toc.compact, `${label} 的目录折叠状态与所属断点不符：${JSON.stringify(toc)}`);
        const readOverflow = await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`);
        assert(readOverflow <= 1, `${label} 阅读页横向溢出 ${readOverflow}px`);
      }
    },
  },
  {
    name: 'settings/theme-page',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/settings');
      const initial = await cdp.evaluate(`(() => ({
        cards: document.querySelectorAll('.theme-card').length,
        pressed: [...document.querySelectorAll('.theme-card')].findIndex(b => b.getAttribute('aria-pressed') === 'true'),
        value: document.querySelector('#settings-current-theme')?.textContent.trim() || '',
        navCurrent: document.querySelector('[data-nav="settings"]')?.getAttribute('aria-current'),
        footerThemes: document.querySelectorAll('.footer [data-theme-button]').length,
      }))()`);
      assertEqual(initial.cards, 4, '设置页应列四套主题');
      assert(initial.pressed >= 0, '应有一套主题标为当前');
      assert(initial.value, '设置页应写出当前配色名');
      assertEqual(initial.navCurrent, 'page', '主导航应高亮设置');
      assertEqual(initial.footerThemes, 0, '主题入口只留在设置页，页脚不再重复');
      const settingsCopy = await cdp.evaluate(`document.querySelector('.settings-head p').textContent.trim()`);
      assertIncludes(settingsCopy, '偏好仅保存在当前浏览器', '设置页应保留本机隐私说明');
      assertExcludes(settingsCopy, '不改变国家设定', '设置页不应展示内部维护说明');

      const target = await cdp.evaluate(`(() => {
        const buttons = [...document.querySelectorAll('.theme-card')];
        const i = buttons.findIndex(b => b.getAttribute('aria-pressed') !== 'true');
        return { index: i, id: buttons[i].dataset.themeButton, name: buttons[i].querySelector('strong').textContent.trim() };
      })()`);
      await tap(cdp, `.theme-card[data-theme-button="${target.id}"]`);
      await waitFor(() => cdp.evaluate(`document.querySelector('.theme-card[data-theme-button="${target.id}"]').getAttribute('aria-pressed') === 'true'`), { label: '切换主题' });
      const after = await cdp.evaluate(`(() => ({
        value: document.querySelector('#settings-current-theme').textContent.trim(),
        brand: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim(),
      }))()`);
      assertEqual(after.value, target.name, '当前配色名应随选择更新');
      assert(after.brand, '主题变量应写到根元素');

      // 刷新后保持；从其他页面仍可进入
      await cdp.open_('#/settings');
      const kept = await cdp.evaluate(`document.querySelector('.theme-card[data-theme-button="${target.id}"]')?.getAttribute('aria-pressed')`);
      assertEqual(kept, 'true', '刷新后主题应保持');
      await cdp.open_('#/');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-nav="settings"]')?.getAttribute('href')`), '#/settings', '首页导航应有设置入口');
    },
  },
  {
    name: 'settings/layout-and-privacy',
    async run(cdp) {
      const FAV_KEY = 'tiangong.portal.favorites';
      const RECENT_KEY = 'tiangong.portal.recent';
      const SEARCH_KEY = 'tiangong.portal.searchRecent';
      const THEME_KEY = 'tiangong.portal.theme';
      await cdp.viewport(1280, 900);
      await cdp.open_('#/settings');
      await cdp.evaluate(`(() => {
        localStorage.setItem('${FAV_KEY}', JSON.stringify(['party','government']));
        localStorage.setItem('${RECENT_KEY}', JSON.stringify([{id:'party',at:Date.now()}]));
        localStorage.setItem('${SEARCH_KEY}', JSON.stringify(['机构']));
        localStorage.setItem('${THEME_KEY}', '02-plum');
      })()`);
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.settings-layout')`), { label: '新版设置页载入' });
      const desktop = await cdp.evaluate(`(() => {
        const side = document.querySelector('.settings-side').getBoundingClientRect();
        const main = document.querySelector('.settings-main').getBoundingClientRect();
        const cards = [...document.querySelectorAll('.theme-card')].map(el => el.getBoundingClientRect());
        return {
          hash: location.hash,
          sections: document.querySelectorAll('[data-settings-section]').length,
          visibleSections: [...document.querySelectorAll('[data-settings-section]')].filter(el => !el.hidden).length,
          nav: document.querySelectorAll('[data-settings-target]').length,
          sideRight: Math.round(side.right),
          mainLeft: Math.round(main.left),
          cardRows: new Set(cards.map(r => Math.round(r.top))).size,
          counts: [...document.querySelectorAll('.privacy-row:first-child small b')].map(el => el.textContent.trim()),
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      })()`);
      assertEqual(desktop.hash, '#/settings', '设置分区导航不应改写 hash 路由');
      assertEqual(desktop.sections, 3, '新版设置页应保留配色、隐私和关于三个分区');
      assertEqual(desktop.nav, 3, '设置侧栏应提供三个分区入口');
      assertEqual(desktop.visibleSections, 1, '设置页一次只显示一个分类面板');
      assert(desktop.mainLeft > desktop.sideRight, '桌面设置侧栏应位于主内容左侧');
      assertEqual(desktop.cardRows, 2, '桌面四张主题卡应排成两行');
      assertEqual(JSON.stringify(desktop.counts), JSON.stringify(['2','1']), '隐私区应显示真实本机计数');
      assert(desktop.overflow <= 1, `桌面设置页横向溢出 ${desktop.overflow}px`);

      await tap(cdp, '[data-settings-target="settings-privacy"]');
      await waitFor(() => cdp.evaluate(`document.activeElement?.id === 'settings-tab-privacy' && document.querySelector('[data-settings-target="settings-privacy"]').getAttribute('aria-selected') === 'true' && !document.querySelector('#settings-privacy').hidden && document.querySelector('#settings-appearance').hidden`), { label: '切换隐私面板' });
      assertEqual(await cdp.evaluate('location.hash'), '#/settings', '分区跳转后仍应停留设置路由');
      await tap(cdp, '[data-clear-favorites]');
      await waitFor(() => cdp.evaluate(`document.querySelector('.privacy-row:first-child small b').textContent.trim() === '0' && document.querySelector('[data-clear-favorites]').disabled`), { label: '清空收藏更新界面' });
      assertEqual(await cdp.evaluate(`localStorage.getItem('${FAV_KEY}')`), '[]', '清空收藏应同步本机存储');
      await tap(cdp, '[data-clear-recent]');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.privacy-row:first-child small b')[1].textContent.trim() === '0' && document.querySelector('[data-clear-recent]').disabled`), { label: '清空最近浏览更新界面' });
      assertIncludes(await cdp.evaluate(`document.querySelector('#privacy-status').textContent`), '最近浏览已清空', '隐私操作应给出状态反馈');
      await tap(cdp, '[data-clear-search]');
      await waitFor(() => cdp.evaluate(`localStorage.getItem('${SEARCH_KEY}') === null`), { label: '清空检索记录' });
      assertEqual(await cdp.evaluate(`localStorage.getItem('${SEARCH_KEY}')`), null, '清空检索记录应移除本机存储');
      await tap(cdp, '.settings-head [data-clear-theme]');
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '01-navy'`), { label: '恢复默认配色' });
      assertEqual(await cdp.evaluate(`localStorage.getItem('${THEME_KEY}')`), null, '恢复默认应清除已保存主题偏好');
      assertEqual(await cdp.evaluate(`document.querySelector('#settings-current-theme').textContent.trim()`), '玄蓝 · 瓷白', '恢复默认后当前配色名应同步');

      await cdp.viewport(390, 844);
      await cdp.open_('#/settings');
      const mobile = await cdp.evaluate(`(() => {
        const side = document.querySelector('.settings-side').getBoundingClientRect();
        const main = document.querySelector('.settings-main').getBoundingClientRect();
        const cards = [...document.querySelectorAll('.theme-card')].map(el => ({ left:Math.round(el.getBoundingClientRect().left), height:Math.round(el.getBoundingClientRect().height) }));
        const targets = [...document.querySelectorAll('.settings-nav button,.privacy-actions button,.settings-reset')].filter(el => el.getClientRects().length).map(el => Math.round(el.getBoundingClientRect().height));
        return {
          stacked: main.top + 1 >= side.bottom,
          cards,
          targets,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      })()`);
      assert(mobile.stacked, `手机设置侧栏应切换到主内容上方（${JSON.stringify(mobile)}）`);
      assertEqual(new Set(mobile.cards.map(c => c.left)).size, 1, '手机主题卡应保持单列');
      assert(mobile.cards.every(c => c.height >= 44), `手机主题卡触控高度不足：${JSON.stringify(mobile.cards)}`);
      assert(mobile.targets.every(h => h >= 44), `手机设置操作触控高度不足：${JSON.stringify(mobile.targets)}`);
      assert(mobile.overflow <= 1, `手机设置页横向溢出 ${mobile.overflow}px`);
      await tap(cdp, '[data-settings-target="settings-about"]');
      await waitFor(() => cdp.evaluate(`document.activeElement?.id === 'settings-tab-about' && !document.querySelector('#settings-about').hidden && document.querySelector('#settings-appearance').hidden`), { label: '手机设置分类切换' });
      assertEqual(await cdp.evaluate('location.hash'), '#/settings', '手机分区跳转不应改变路由');
      await tap(cdp, '[data-settings-target="settings-appearance"]');
      await tap(cdp, '[data-theme-button="05-graphite"]');
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '05-graphite'`), { label: '手机鲜蓝主题' });
      const graphiteCards = await cdp.evaluate(`[...document.querySelectorAll('.theme-card')].map(el => Math.round(el.getBoundingClientRect().left))`);
      assertEqual(new Set(graphiteCards).size, 1, '鲜蓝主题手机端也应保持主题卡单列');
      assert((await cdp.evaluate('document.documentElement.scrollWidth - innerWidth')) <= 1, '鲜蓝主题手机端不应横向溢出');
    },
  },
  {
    name: 'settings/single-panel-tabs',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/settings');
      const press = async (key, code) => {
        const keyCode = { ArrowRight:39, ArrowLeft:37, ArrowDown:40, ArrowUp:38, Home:36, End:35 }[key];
        await cdp.send('Input.dispatchKeyEvent', { type:'keyDown', key, code, windowsVirtualKeyCode:keyCode });
        await cdp.send('Input.dispatchKeyEvent', { type:'keyUp', key, code, windowsVirtualKeyCode:keyCode });
      };
      const state = () => cdp.evaluate(`(() => ({
        selected: document.querySelector('[role="tab"][aria-selected="true"]')?.id,
        visible: [...document.querySelectorAll('[role="tabpanel"]')].filter(el => !el.hidden).map(el => el.id),
        focus: document.activeElement?.id,
        hash: location.hash,
      }))()`);
      assertEqual((await state()).visible.join(), 'settings-appearance', '默认只显示配色面板');
      await cdp.evaluate(`document.querySelector('#settings-tab-appearance').focus()`);
      await press('ArrowRight', 'ArrowRight');
      await waitFor(() => cdp.evaluate(`document.activeElement.id === 'settings-tab-privacy' && !document.querySelector('#settings-privacy').hidden`), { label: '方向键切换隐私面板' });
      assertEqual((await state()).visible.join(), 'settings-privacy', '方向键后只显示隐私面板');
      await press('End', 'End');
      await waitFor(() => cdp.evaluate(`document.activeElement.id === 'settings-tab-about' && !document.querySelector('#settings-about').hidden`), { label: 'End 切换关于面板' });
      await press('Home', 'Home');
      await waitFor(() => cdp.evaluate(`document.activeElement.id === 'settings-tab-appearance' && !document.querySelector('#settings-appearance').hidden`), { label: 'Home 返回配色面板' });
      assertEqual((await state()).hash, '#/settings', '键盘切换分类不得改写路由');
      const semantics = await cdp.evaluate(`(() => ({
        controlled: [...document.querySelectorAll('[role="tab"]')].every(tab => document.getElementById(tab.getAttribute('aria-controls'))?.getAttribute('aria-labelledby') === tab.id),
        roving: [...document.querySelectorAll('[role="tab"]')].filter(tab => tab.tabIndex === 0).length,
        hiddenActions: [...document.querySelectorAll('#settings-privacy button')].every(el => el.getClientRects().length === 0),
      }))()`);
      assert(semantics.controlled, '每个设置面板应与对应标签双向关联');
      assertEqual(semantics.roving, 1, '设置标签应保持单一 Tab 停靠点');
      assert(semantics.hiddenActions, '隐藏面板中的操作不可见且不可交互');
      await cdp.screenshot('settings-single-panel');
    },
  },
  {
    name: 'settings/removed-theme-fallback',
    async run(cdp) {
      const THEME_KEY = 'tiangong.portal.theme';
      await cdp.viewport(1280, 900);
      await cdp.open_('#/settings');
      await cdp.evaluate(`localStorage.setItem('${THEME_KEY}', '04-modern')`);
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#settings-current-theme')`), { label: '重载设置页' });
      const fallback = await cdp.evaluate(`(() => ({
        ids: [...document.querySelectorAll('.theme-card')].map(b => b.dataset.themeButton),
        theme: document.documentElement.dataset.theme,
        stored: localStorage.getItem('${THEME_KEY}'),
        pressed: document.querySelector('.theme-card[aria-pressed="true"]')?.dataset.themeButton,
        brand: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim(),
        legacyCard: !!document.querySelector('.theme-card[data-theme-button="04-modern"]'),
        legacyStyle: !!document.querySelector('link[href="assets/modern.css"]'),
      }))()`);
      assertEqual(JSON.stringify(fallback.ids), JSON.stringify(['01-navy', '02-plum', '03-burgundy', '05-graphite']), '设置页只应保留四套主题');
      assertEqual(fallback.theme, '01-navy', '旧主题偏好应回退到默认玄蓝');
      assertEqual(fallback.stored, '01-navy', '旧主题偏好应被纠正为有效主题 ID');
      assertEqual(fallback.pressed, '01-navy', '回退后默认主题应标为当前');
      assertEqual(fallback.brand, '#182B46', '回退后应恢复玄蓝主题变量');
      assert(!fallback.legacyCard, '不应再渲染已移除主题卡片');
      assert(!fallback.legacyStyle, '不应再加载已移除主题样式');
    },
  },
  {
    name: 'navigation/graphite-motion',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/settings');
      await tap(cdp, '[data-theme-button="05-graphite"]');
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '05-graphite'`), { label: '鲜蓝导航动效主题' });
      await cdp.open_('#/database');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-nav="database"]')?.getAttribute('aria-current') === 'page'`), { label: '数据库导航选中' });
      await sleep(500);
      const before = await cdp.evaluate(`(() => {
        const pill = document.querySelector('.nav-active-pill');
        const link = document.querySelector('[data-nav="database"]');
        const p = pill.getBoundingClientRect();
        const l = link.getBoundingClientRect();
        return { x: p.x, y: p.y, width: p.width, height: p.height, linkX: l.x, linkY: l.y, linkWidth: l.width, linkHeight: l.height };
      })()`);
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.nav-active-pill').length`), 1, '主导航应只有一个共享滑块');
      for (const [name, actual, expected] of [
        ['X', before.x, before.linkX], ['Y', before.y, before.linkY],
        ['宽度', before.width, before.linkWidth], ['高度', before.height, before.linkHeight],
      ]) assert(Math.abs(actual - expected) <= 1.5, `共享滑块 ${name} 应与当前项对齐：${actual} / ${expected}`);

      await cdp.click('[data-nav="settings"]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/settings' && document.querySelector('[data-nav="settings"]')?.getAttribute('aria-current') === 'page'`), { label: '设置导航切换' });
      await sleep(120);
      const movingX = await cdp.evaluate(`document.querySelector('.nav-active-pill').getBoundingClientRect().x`);
      assert(Math.abs(movingX - before.x) > 2, `共享滑块应在切换过程中平移：${before.x} → ${movingX}`);
      await sleep(420);
      const motion = await cdp.evaluate(`(() => {
        const pill = document.querySelector('.nav-active-pill');
        const link = document.querySelector('[data-nav="settings"]');
        const icon = link.querySelector('.nav-ico');
        const p = pill.getBoundingClientRect();
        const l = link.getBoundingClientRect();
        const style = getComputedStyle(pill);
        return {
          x: p.x, y: p.y, width: p.width, height: p.height,
          linkX: l.x, linkY: l.y, linkWidth: l.width, linkHeight: l.height,
          properties: style.transitionProperty,
          durations: style.transitionDuration,
          background: style.backgroundColor,
          linkBackground: getComputedStyle(link).backgroundColor,
          iconTransform: getComputedStyle(icon).transform,
        };
      })()`);
      assert(motion.properties.includes('transform') && motion.properties.includes('width'), `共享滑块应过渡位置与宽度：${motion.properties}`);
      assert(motion.durations.split(',').every(value => parseFloat(value) > 0), `共享滑块动效应有正时长：${motion.durations}`);
      assertEqual(motion.background, 'rgb(17, 19, 24)', '共享滑块应使用墨黑背景');
      assertEqual(motion.linkBackground, 'rgba(0, 0, 0, 0)', '当前导航项本身不应再绘制黑色背景');
      assert(motion.iconTransform !== 'none', '当前导航图标应有缩放效果');
      for (const [name, actual, expected] of [
        ['X', motion.x, motion.linkX], ['Y', motion.y, motion.linkY],
        ['宽度', motion.width, motion.linkWidth], ['高度', motion.height, motion.linkHeight],
      ]) assert(Math.abs(actual - expected) <= 1.5, `切换后共享滑块 ${name} 应与设置项对齐：${actual} / ${expected}`);
      await cdp.screenshot('graphite-navigation-settings-active');

      await cdp.viewport(390, 844);
      await cdp.open_('#/database');
      await sleep(250);
      const narrowBefore = await cdp.evaluate(`(() => {
        const p = document.querySelector('.nav-active-pill').getBoundingClientRect();
        const l = document.querySelector('[data-nav="database"]').getBoundingClientRect();
        return { x: p.x, width: p.width, linkX: l.x, linkWidth: l.width };
      })()`);
      assert(Math.abs(narrowBefore.x - narrowBefore.linkX) <= 1.5 && Math.abs(narrowBefore.width - narrowBefore.linkWidth) <= 1.5, '窄屏共享滑块应与当前项对齐');
      await tap(cdp, '[data-nav="settings"]');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-nav="settings"]')?.getAttribute('aria-current') === 'page'`), { label: '窄屏设置导航选中' });
      await sleep(500);
      const narrowAfter = await cdp.evaluate(`(() => {
        const p = document.querySelector('.nav-active-pill').getBoundingClientRect();
        const l = document.querySelector('[data-nav="settings"]').getBoundingClientRect();
        return { x: p.x, width: p.width, linkX: l.x, linkWidth: l.width };
      })()`);
      assert(Math.abs(narrowAfter.x - narrowAfter.linkX) <= 1.5 && Math.abs(narrowAfter.width - narrowAfter.linkWidth) <= 1.5, '窄屏切换后共享滑块应跟随到设置项');

      await cdp.viewport(1440, 900);
      await cdp.open_('#/settings');
      for (const hash of ['#/settings', '#/', '#/database']) {
        await cdp.open_(hash);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 20, y: 850 });
        await cdp.send('Page.reload');
        await waitFor(() => cdp.evaluate(`document.readyState === 'complete' && !!document.querySelector('.nav-active-pill')`), { label: `${hash} 刷新` });
        await sleep(700);
        const refreshed = await cdp.evaluate(`(() => {
          const pill = document.querySelector('.nav-active-pill');
          const link = document.querySelector('.main-nav a[aria-current="page"]');
          const p = pill.getBoundingClientRect();
          const l = link.getBoundingClientRect();
          return {
            theme: document.documentElement.dataset.theme,
            ready: pill.classList.contains('is-ready'),
            pill: { x:p.x, y:p.y, width:p.width, height:p.height },
            link: { x:l.x, y:l.y, width:l.width, height:l.height },
          };
        })()`);
        assertEqual(refreshed.theme, '05-graphite', `${hash} 刷新后应恢复素白主题`);
        assertEqual(refreshed.ready, true, `${hash} 刷新后共享滑块应完成定位`);
        for (const [name, actual, expected] of [
          ['X', refreshed.pill.x, refreshed.link.x], ['Y', refreshed.pill.y, refreshed.link.y],
          ['宽度', refreshed.pill.width, refreshed.link.width], ['高度', refreshed.pill.height, refreshed.link.height],
        ]) assert(Math.abs(actual - expected) <= 1.5, `${hash} 刷新后共享滑块 ${name} 应与当前项对齐：${actual} / ${expected}`);
      }

      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const reduced = await cdp.evaluate(`(() => {
        const pill = document.querySelector('.nav-active-pill');
        return {
          duration: getComputedStyle(pill).transitionDuration,
          linkTransform: getComputedStyle(document.querySelector('[data-nav="settings"]')).transform,
          iconTransform: getComputedStyle(document.querySelector('[data-nav="settings"] .nav-ico')).transform,
        };
      })()`);
      assertEqual(reduced.duration, '0s', '减少动态效果时应关闭共享滑块过渡');
      assertEqual(reduced.linkTransform, 'none', '减少动态效果时不应保留导航按压动效');
      assertEqual(reduced.iconTransform, 'none', '减少动态效果时不应保留图标动效');
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });
    },
  },
  {
    name: 'settings/theme-05-graphite',
    async run(cdp) {
      const THEME_KEY = 'tiangong.portal.theme';
      const G5 = { id: '05-graphite', name: '素白 · 鲜蓝', tag: '年轻极简', brand: '#111318', action: '#0B6BFF', paper: '#FAFBFF', ink: '#111318' };
      const OLD = [
        { id: '01-navy', brand: '#182B46', action: '#315CA2' },
        { id: '02-plum', brand: '#302638', action: '#68516F' },
        { id: '03-burgundy', brand: '#4B2634', action: '#853C51' },
      ];

      await cdp.viewport(1280, 900);
      await cdp.open_('#/settings');

      // 1. 素白主题卡出现
      const cards = await cdp.evaluate(`[...document.querySelectorAll('.theme-card')].map(b => ({
        id: b.dataset.themeButton,
        name: b.querySelector('strong').textContent.trim(),
        tag: b.querySelector('.theme-card-tag').textContent.trim(),
        pressed: b.getAttribute('aria-pressed'),
      }))`);
      assertEqual(cards.length, 4, '设置页应列出四套主题');
      const g5 = cards.find(c => c.id === G5.id);
      assert(g5, '应存在 05-graphite 主题卡');
      assertEqual(g5.name, G5.name, '素白主题卡名称应为素白 · 鲜蓝');
      assertEqual(g5.tag, G5.tag, '第五卡卡角标应为年轻极简');

      // 2. 点击后 CSS 变量与 data-theme 双生效
      await tap(cdp, `.theme-card[data-theme-button="${G5.id}"]`);
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${G5.id}'`), { label: '鲜蓝主题属性生效' });
      const applied = await cdp.evaluate(`(() => {
        const cs = getComputedStyle(document.documentElement);
        return {
          theme: document.documentElement.dataset.theme,
          brand: cs.getPropertyValue('--brand').trim(),
          action: cs.getPropertyValue('--action').trim(),
          paper: cs.getPropertyValue('--paper').trim(),
          ink: cs.getPropertyValue('--ink').trim(),
          value: document.querySelector('#settings-current-theme').textContent.trim(),
          pressed: [...document.querySelectorAll('.theme-card')].map(b => b.dataset.themeButton + ':' + b.getAttribute('aria-pressed')),
        };
      })()`);
      assertEqual(applied.theme, G5.id, '根元素 data-theme 应为 05-graphite');
      assertEqual(applied.brand, G5.brand, '--brand 应为墨黑');
      assertEqual(applied.action, G5.action, '--action 应为鲜亮蓝');
      assertEqual(applied.paper, G5.paper, '--paper 应为冷调纸白');
      assertEqual(applied.ink, G5.ink, '--ink 应为墨黑');
      assertEqual(applied.value, G5.name, '当前配色名应更新为素白 · 鲜蓝');
      for (const c of cards) {
        const expect = c.id === G5.id ? 'true' : 'false';
        assertEqual(applied.pressed.find(p => p.startsWith(c.id + ':')), `${c.id}:${expect}`, `主题 ${c.id} 选中标记应正确`);
      }

      // 3. 刷新持久：真实重载后 localStorage 与根元素标记保持
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#settings-current-theme')`), { label: '重载设置页' });
      const kept = await cdp.evaluate(`(() => ({
        stored: localStorage.getItem('${THEME_KEY}'),
        theme: document.documentElement.dataset.theme,
        pressed: document.querySelector('.theme-card[data-theme-button="${G5.id}"]')?.getAttribute('aria-pressed'),
      }))()`);
      assertEqual(kept.stored, G5.id, '刷新后主题应写入 localStorage');
      assertEqual(kept.theme, G5.id, '刷新后 data-theme 应保持');
      assertEqual(kept.pressed, 'true', '刷新后第五卡仍应为当前');

      // 4. 切回前四主题，变量与标记同步；再切回鲜蓝不残留
      for (const old of OLD) {
        await tap(cdp, `.theme-card[data-theme-button="${old.id}"]`);
        await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${old.id}'`), { label: `切回 ${old.id}` });
        const back = await cdp.evaluate(`(() => {
          const cs = getComputedStyle(document.documentElement);
          return { theme: document.documentElement.dataset.theme, brand: cs.getPropertyValue('--brand').trim(), action: cs.getPropertyValue('--action').trim() };
        })()`);
        assertEqual(back.theme, old.id, `${old.id} 的 data-theme 应同步`);
        assertEqual(back.brand, old.brand, `${old.id} 的 --brand 应回到原值`);
        assertEqual(back.action, old.action, `${old.id} 的 --action 应回到原值`);
      }
      await tap(cdp, `.theme-card[data-theme-button="${G5.id}"]`);
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${G5.id}'`), { label: '切回鲜蓝主题' });
      const g5Again = await cdp.evaluate(`(() => {
        const cs = getComputedStyle(document.documentElement);
        return { brand: cs.getPropertyValue('--brand').trim(), action: cs.getPropertyValue('--action').trim() };
      })()`);
      assertEqual(g5Again.brand, G5.brand, '切回鲜蓝后 --brand 不应残留前四主题值');
      assertEqual(g5Again.action, G5.action, '切回鲜蓝后 --action 不应残留前四主题值');

      // 5. 跨路由生效，无加载残留与横向溢出
      const routes = ['#/', '#/institutions', '#/governance', '#/leader', '#/standards', '#/topics', '#/favorites'];
      for (const route of routes) {
        await cdp.open_(route);
        const state = await cdp.evaluate(`(() => ({
          theme: document.documentElement.dataset.theme,
          loading: !!document.querySelector('.view-loading'),
          overflow: document.documentElement.scrollWidth - innerWidth,
        }))()`);
        assertEqual(state.theme, G5.id, `跨路由 ${route} 应保持鲜蓝主题`);
        assertEqual(state.loading, false, `跨路由 ${route} 不应残留加载占位`);
        assert(state.overflow <= 1, `跨路由 ${route} 横向溢出 ${state.overflow}px`);
      }

      // 6. 窄屏触控目标不回缩
      await cdp.viewport(390, 844);
      await cdp.open_('#/institutions');
      const touch = await cdp.evaluate(`(() => {
        const pick = sel => [...document.querySelectorAll(sel)].map(el => Math.round(el.getBoundingClientRect().height));
        return {
          tabs: pick('.tabs button'),
          chips: pick('.sector-chips button'),
          pages: pick('.page-buttons button'),
          treeName: pick('.tree-name'),
          treeCaret: pick('.tree-caret'),
        };
      })()`);
      for (const [name, heights] of Object.entries(touch)) {
        if (!heights.length) continue;
        assert(heights.every(h => h >= 40), `窄屏 ${name} 触控高度不足 40px：${JSON.stringify(heights)}`);
      }
      await cdp.open_('#/local-government');
      const modeSwitch = await cdp.evaluate(`[...document.querySelectorAll('.mode-switch a')].map(el => Math.round(el.getBoundingClientRect().height))`);
      assert(modeSwitch.length && modeSwitch.every(h => h >= 40), `窄屏体系切换高度不足：${JSON.stringify(modeSwitch)}`);
      await cdp.open_('#/');
      const searchBtn = await cdp.evaluate(`Math.round(document.querySelector('.searchbox .primary')?.getBoundingClientRect().height || 0)`);
      assert(searchBtn >= 44, `窄屏搜索提交按钮高度不足 44px：${searchBtn}`);

      // 7. 窄屏导航不破坏：七项可到达，资源库、下载中心与设置入口存在
      const nav = await cdp.evaluate(`(() => {
        const links = [...document.querySelectorAll('.main-nav a')];
        return { count: links.length, hasSettings: !!document.querySelector('[data-nav="settings"]'), hasDownloads: !!document.querySelector('[data-nav="downloads"]'), hasResources: !!document.querySelector('[data-nav="resources"]') };
      })()`);
      assertEqual(nav.count, 7, '窄屏主导航应保留七项');
      assert(nav.hasSettings, '窄屏导航应有设置入口');
      assert(nav.hasDownloads, '窄屏导航应有下载中心入口');
      assert(nav.hasResources, '窄屏导航应有资源库入口');

      // 9. 禁色巡检：可见计算色不落入 HSL 70°–180° 绿/青绿
      const colors = await cdp.evaluate(`(() => {
        const out = new Set();
        const els = document.querySelectorAll('body, .masthead, .main-nav a, .a-hero, .searchbox, .branch-card, .quick-links a, .footer');
        for (const el of els) {
          const cs = getComputedStyle(el);
          out.add(cs.color); out.add(cs.backgroundColor);
        }
        return [...out];
      })()`);
      const isGreenTeal = color => {
        const m = /rgba?\(([^)]+)\)/.exec(color);
        if (!m) return false;
        const [r, g, b] = m[1].split(',').map(v => parseFloat(v.trim()) / (v.includes('%') ? 100 : 255));
        const hi = Math.max(r, g, b), lo = Math.min(r, g, b), delta = hi - lo;
        if (delta === 0 || hi === 0 || delta / hi <= .12) return false;
        let h = hi === r ? ((g - b) / delta) % 6 : hi === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
        h = (h * 60 + 360) % 360;
        return h >= 70 && h <= 180;
      };
      const bad = colors.filter(isGreenTeal);
      assertEqual(bad.length, 0, `鲜蓝主题可见色命中绿/青绿：${JSON.stringify(bad)}`);

      // 10. 鲜蓝层不覆盖打印口径：graphite.css 不包含 @media print 规则
      const cssText = await cdp.evaluate(`(async () => { const r = await fetch('assets/graphite.css'); const t = await r.text(); return t.replace(/\\/\\*[\\s\\S]*?\\*\\//g, ''); })()`);
      assert(!cssText.includes('@media print'), '鲜蓝层不得新增打印规则');
      assert(cssText.includes('html[data-theme="05-graphite"]'), '鲜蓝层规则应由 05-graphite 门控');

      // 8. 前四主题回归：真实重载后根元素标记回到各自主题，不命中鲜蓝门控
      for (const old of OLD) {
        await cdp.evaluate(`localStorage.setItem('${THEME_KEY}', '${old.id}')`);
        await cdp.send('Page.reload');
        await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${old.id}'`), { label: `重载回归 ${old.id}` });
        const t = await cdp.evaluate(`document.documentElement.dataset.theme`);
        assertEqual(t, old.id, `回归 ${old.id} 不应命中 05-graphite`);
      }
      await cdp.evaluate(`localStorage.setItem('${THEME_KEY}', '${G5.id}')`);
    },
  },
  {
    name: 'directory/abbr-search',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/search?q=%E7%BB%84%E7%BB%87%E9%83%A8&type=org');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('#search-results .search-hit').length > 0`), { label: '按简称检索' });
      const hits = await cdp.evaluate(`[...document.querySelectorAll('#search-results .search-hit h3')].map(h => h.textContent.trim())`);
      assert(hits.some(name => name.includes('帝国党中央组织部')), `按简称「组织部」应命中中央组织部（实际 ${hits.slice(0, 8).join('、')}）`);
      await cdp.open_('#/search?q=%E5%AE%A1%E8%AE%A1%E7%BD%B2&type=org');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('#search-results .search-hit').length > 0`), { label: '按简称检索审计署' });
      const audit = await cdp.evaluate(`[...document.querySelectorAll('#search-results .search-hit h3')].map(h => h.textContent.trim())`);
      assert(audit.includes('帝国国家审计署'), `按简称「审计署」应命中审计署（实际 ${audit.slice(0, 8).join('、')}）`);
    },
  },
  {
    name: 'compare/selection-limit-and-clear',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions');
      const ids = await cdp.evaluate(`[...document.querySelectorAll('#org-list .org-row')].slice(0, 4).map(row => row.dataset.org)`);
      assertEqual(ids.length, 4, '名录首页应至少有四行供对比测试');
      assertEqual(await cdp.evaluate(`document.querySelector('#compare-panel').hidden`), true, '未选择时对比区应保持收起，不占用列表空间');
      for (const id of ids.slice(0, 3)) {
        await tap(cdp, `#org-list [data-compare="${id}"]`);
        await waitFor(() => cdp.evaluate(`new URLSearchParams(location.hash.split('?')[1] || '').get('compare')?.split(',').length === ${ids.slice(0, 3).indexOf(id) + 1}`), { label: `选择 ${id} 后地址同步` });
      }
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.compare-table tbody tr').length`), 6, '两个以上机构应显示六项真实字段');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.compare-table thead [data-org]').length`), 3, '对比表应显示三个机构');
      assertEqual(await cdp.evaluate(`document.querySelector('#org-list [data-compare="${ids[3]}"]').disabled`), true, '选满三个后第四个机构应不可再加入');
      assertEqual(await cdp.evaluate(`document.querySelector('#compare-count').textContent`), '已选 3 / 3', '对比区应显示当前上限');
      await tap(cdp, `#compare-panel .compare-table thead [data-compare-remove="${ids[0]}"]`);
      await waitFor(() => cdp.evaluate(`!new URLSearchParams(location.hash.split('?')[1] || '').get('compare').includes('${ids[0]}')`), { label: '移除首个对比机构' });
      assertEqual(await cdp.evaluate(`document.querySelector('#org-list [data-compare="${ids[3]}"]').disabled`), false, '移除后应允许选择其他机构');
      await tap(cdp, '[data-compare-clear]');
      await waitFor(() => cdp.evaluate(`document.querySelector('#compare-panel').hidden && !location.hash.includes('compare=')`), { label: '清空对比并收起' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('#org-list [data-compare][aria-pressed="true"]').length`), 0, '清空后列表不应保留选中态');
    },
  },
  {
    name: 'compare/real-fields-and-share-link',
    async run(cdp) {
      await cdp.viewport(1440, 920);
      await cdp.open_('#/institutions?compare=party,government,parliament');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.compare-table tbody tr').length === 6`), { label: '分享链接恢复对比' });
      const view = await cdp.evaluate(`(() => {
        const source = window.PORTAL_DIRECTORY;
        const byId = new Map(source.map(item => [item.id, item]));
        const levels = ['帝国级','州级','省级','司局级','处级','科级'];
        const branches = { party:'党务体系', government:'政府体系', parliament:'议会体系' };
        const ids = new URLSearchParams(location.hash.split('?')[1] || '').get('compare').split(',');
        const rows = [...document.querySelectorAll('.compare-table tbody tr')].map(row => ({ key: row.dataset.compareField, values: [...row.querySelectorAll('td')].map(cell => cell.textContent) }));
        const expected = ids.map(id => {
          const item = byId.get(id);
          return {
            name: item.name,
            branch: branches[item.branch],
            parent: item.parent ? byId.get(item.parent).name : '三者平级',
            level: levels[item.depth] || '机构',
            type: item.type || '未标注',
            duty: item.duty || '名录未记录职责。',
            children: source.filter(child => child.parent === id).length + ' 个',
          };
        });
        return { ids, names: [...document.querySelectorAll('.compare-table thead [data-org]')].map(button => button.textContent), rows, expected };
      })()`);
      assertEqual(view.ids.join(','), 'party,government,parliament', '链接应按稳定 ID 恢复三个根机关');
      assertEqual(JSON.stringify(view.names), JSON.stringify(view.expected.map(item => item.name)), '对比表头应使用真实机构名称');
      assertEqual(JSON.stringify(view.rows.map(row => row.key)), JSON.stringify(['branch','parent','level','type','duty','children']), '对比字段顺序应固定');
      for (const row of view.rows) assertEqual(JSON.stringify(row.values), JSON.stringify(view.expected.map(item => item[row.key])), `${row.key} 应与全量目录逐字一致`);
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.compare-table thead [data-org]').length === 3`), { label: '刷新后恢复分享链接' });
      await cdp.screenshot('institution-compare-desktop');
    },
  },
  {
    name: 'compare/invalid-ids-and-history',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/institutions?compare=party,not-a-real-id,government,parliament,party');
      await waitFor(() => cdp.evaluate(`new URLSearchParams(location.hash.split('?')[1] || '').get('compare') === 'party,government,parliament'`), { label: '无效与重复 ID 已规范化' });
      assertIncludes(await cdp.evaluate(`document.querySelector('#compare-content').textContent`), '已忽略', '无效 ID 应给出明确提示');
      await cdp.open_('#/institutions');
      const ids = await cdp.evaluate(`[...document.querySelectorAll('#org-list .org-row')].slice(0, 2).map(row => row.dataset.org)`);
      for (const id of ids) {
        await tap(cdp, `#org-list [data-compare="${id}"]`);
        await waitFor(() => cdp.evaluate(`new URLSearchParams(location.hash.split('?')[1] || '').get('compare')?.includes('${id}')`), { label: `历史状态加入 ${id}` });
      }
      await cdp.evaluate('history.back()');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('#compare-content .compare-chip').length === 1`), { label: '后退恢复一个机构' });
      assertEqual(await cdp.evaluate(`new URLSearchParams(location.hash.split('?')[1] || '').get('compare')`), ids[0], '后退应恢复上一次选择');
      await cdp.evaluate('history.forward()');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.compare-table thead [data-org]').length === 2`), { label: '前进恢复两个机构' });
      assertEqual(await cdp.evaluate(`new URLSearchParams(location.hash.split('?')[1] || '').get('compare')`), ids.join(','), '前进应恢复完整选择');
    },
  },
  {
    name: 'compare/mobile-table-and-touch-targets',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/institutions?compare=party,government,parliament');
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('.compare-table tbody tr').length === 6`), { label: '窄屏对比表' });
      const view = await cdp.evaluate(`(() => {
        const wrap = document.querySelector('.compare-table-wrap');
        const controls = [...document.querySelectorAll('#org-list [data-compare]')].slice(0, 3);
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          tableScroll: wrap.scrollWidth - wrap.clientWidth,
          minTarget: Math.min(...controls.map(button => button.getBoundingClientRect().height)),
          clearVisible: !!document.querySelector('[data-compare-clear]')?.getClientRects().length,
        };
      })()`);
      assert(view.overflow <= 1, `窄屏对比不得使页面横向溢出（${view.overflow}px）`);
      assert(view.tableScroll > 0, '宽表格应在自身容器内横向滚动');
      assert(view.minTarget >= 44, `对比按钮触控高度至少 44px（实际 ${view.minTarget}px）`);
      assert(view.clearVisible, '窄屏应提供清空入口');
      await cdp.screenshot('institution-compare-mobile');
      await tap(cdp, '[data-compare-clear]');
      await waitFor(() => cdp.evaluate(`document.querySelector('#compare-panel').hidden`), { label: '窄屏清空对比' });
    },
  },
  {
    name: 'compare/themes-and-responsive-fold',
    async run(cdp) {
      await cdp.viewport(1440, 920);
      await cdp.open_('#/institutions?compare=party,government,parliament');
      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await cdp.evaluate(`localStorage.setItem('tiangong.portal.theme', '${theme}')`);
        await cdp.send('Page.reload');
        await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${theme}' && document.querySelectorAll('.compare-table tbody tr').length === 6`), { label: `${theme} 对比表` });
        for (const [width, height] of [[1440, 920], [805, 700], [390, 844]]) {
          await cdp.viewport(width, height);
          await sleep(120);
          const view = await cdp.evaluate(`(() => {
            const wrap = document.querySelector('.compare-table-wrap');
            const panel = document.querySelector('#compare-panel');
            return {
              overflow: document.documentElement.scrollWidth - innerWidth,
              rows: document.querySelectorAll('.compare-table tbody tr').length,
              wrapWidth: wrap.getBoundingClientRect().width,
              panelWidth: panel.getBoundingClientRect().width,
              viewport: innerWidth,
            };
          })()`);
          assertEqual(view.rows, 6, `${theme} / ${width}px 应保留全部对比字段`);
          assert(view.overflow <= 1, `${theme} / ${width}px 页面不应横向溢出（${view.overflow}px）`);
          assert(view.wrapWidth <= view.panelWidth + 1 && view.panelWidth <= view.viewport + 1, `${theme} / ${width}px 对比表容器应保持在页面内`);
          if (theme === '05-graphite') await cdp.screenshot(`institution-compare-graphite-${width}`);
        }
      }
    },
  },
  {
    name: 'naval/navy-command-entry',
    async run(cdp) {
      await cdp.viewport(1440, 1000);
      await cdp.open_('#/institutions?q=' + encodeURIComponent('海军总府'));
      await waitFor(() => cdp.evaluate(`!!document.querySelector('#org-list [data-org="g-a84b3f44d0cd"]')`), { label: '检索海军总府' });
      await tap(cdp, '#org-list [data-org="g-a84b3f44d0cd"]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/navy-command' && !!document.querySelector('.naval-command-page')`), { label: '进入海军总府页' });
      const command = await cdp.evaluate(`(() => {
        const page = document.querySelector('.naval-command-page');
        const hero = document.querySelector('.naval-hero');
        const pageRect = page.getBoundingClientRect();
        const heroRect = hero.getBoundingClientRect();
        return {
          title: document.querySelector('.naval-hero h1')?.textContent.trim(),
          duty: document.querySelector('.naval-command-duty p')?.textContent.trim(),
          parent: document.querySelector('.naval-command-facts')?.textContent,
          rows: document.querySelectorAll('.naval-ship-row').length,
          activeNav: document.querySelector('.main-nav [aria-current="page"]')?.dataset.nav,
          pageWidth: Math.round(pageRect.width),
          heroWidth: Math.round(heroRect.width),
          viewport: document.documentElement.clientWidth,
          hasWrap: page.classList.contains('wrap'),
          shipArtwork: document.querySelectorAll('.naval-hero-art, .naval-ship-mark, .naval-detail-emblem').length,
        };
      })()`);
      assertEqual(command.title, '海军总府', '海军总府应进入独立页面');
      assertIncludes(command.duty, '负责海军的建设、训练与作战指挥', '海军总府页应展示机构职责');
      assertIncludes(command.parent, '中央军事委员会', '海军总府页应展示直接上级');
      assertEqual(command.rows, 25, '海军总府页应直接呈现战舰名录');
      assertEqual(command.activeNav, 'institutions', '海军总府页应归属机构名录导航');
      assertEqual(command.pageWidth, command.viewport, '海军总府页应占满可用视口宽度');
      assert(command.heroWidth >= command.viewport - 64, `海军总府页头应保持全宽（${command.heroWidth}/${command.viewport}px）`);
      assertEqual(command.hasWrap, false, '海军总府页不应受通用居中宽度限制');
      assertEqual(command.shipArtwork, 0, '海军总府页头与空详情不得显示小船线稿');
      await cdp.screenshot('naval-command-desktop');
      await tap(cdp, '[data-naval-page="2"]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/navy-command?page=2'`), { label: '海军总府页战舰分页地址' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.naval-command-page').length`), 1, '分页后海军总府仍应保持全屏独立页');

      await cdp.open_('#/navy-command');
      await waitFor(() => cdp.evaluate(`location.hash === '#/navy-command' && !!document.querySelector('.naval-command-page')`), { label: '海军总府独立地址' });
      const firstShip = await cdp.evaluate(`document.querySelector('.naval-ship-row').dataset.navalShip`);
      await tap(cdp, '.naval-ship-row');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-detail-title h2') && location.hash.includes('/${firstShip}')`), { label: '海军总府页舰船详情' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.naval-command-page').length`), 1, '打开舰船详情后仍应保持全屏海军总府页');
      await tap(cdp, '[data-naval-list-return]');
      await waitFor(() => cdp.evaluate(`!document.querySelector('.naval-detail-title h2') && document.querySelector('.naval-ship-row[data-naval-ship="${firstShip}"]')`), { label: '海军总府页返回舰船列表' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.naval-command-page').length`), 1, '返回列表后仍应保持全屏海军总府页');

      await cdp.open_('#/institutions/g-a84b3f44d0cd');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-command-page')`), { label: '旧海军总府深链接' });
      assertEqual(await cdp.evaluate(`document.querySelector('.naval-hero h1')?.textContent.trim()`), '海军总府', '旧海军总府深链接应进入独立页');
      await cdp.open_('#/navy-command');
      await waitFor(() => cdp.evaluate(`location.hash === '#/navy-command' && !!document.querySelector('.naval-command-page')`), { label: '海军总府独立地址' });

      await cdp.viewport(390, 844);
      await cdp.open_('#/navy-command');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-command-page')`), { label: '窄屏海军总府页' });
      const narrow = await cdp.evaluate(`(() => {
        const page = document.querySelector('.naval-command-page');
        const hero = document.querySelector('.naval-hero');
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          rows: document.querySelectorAll('.naval-ship-row').length,
          brief: document.querySelector('.naval-command-brief')?.getBoundingClientRect().width,
          dutyWidth: Math.round(document.querySelector('.naval-command-duty').getBoundingClientRect().width),
          pageWidth: Math.round(page.getBoundingClientRect().width),
          heroWidth: Math.round(hero.getBoundingClientRect().width),
          viewport: document.documentElement.clientWidth,
          shipArtwork: document.querySelectorAll('.naval-hero-art, .naval-ship-mark, .naval-detail-emblem').length,
        };
      })()`);
      assert(narrow.overflow <= 1, `窄屏海军总府页不应横向溢出（${narrow.overflow}px）`);
      assertEqual(narrow.rows, 25, '窄屏海军总府页应保留战舰名录');
      assert(narrow.dutyWidth >= narrow.brief - 2, `窄屏机构概况应改为单栏（${narrow.dutyWidth}/${narrow.brief}px）`);
      assertEqual(narrow.pageWidth, narrow.viewport, '窄屏海军总府页应保持全宽');
      assert(narrow.heroWidth >= narrow.viewport - 40, `窄屏海军总府页头应保持全宽（${narrow.heroWidth}/${narrow.viewport}px）`);
      assertEqual(narrow.shipArtwork, 0, '窄屏海军总府页不得显示小船线稿');
      await cdp.screenshot('naval-command-mobile');
    },
  },
  {
    name: 'naval/lossless-archive',
    async run(cdp) {
      await cdp.viewport(1440, 1000);
      await cdp.open_('#/warships');
      await waitFor(() => cdp.evaluate(`!!window.PORTAL_WARSHIPS && !!document.querySelector('.naval-page')`), { label: '战舰档案载入' });
      const integrity = await cdp.evaluate(`(async () => {
        const generated = window.PORTAL_WARSHIPS;
        const snapshot = await (await fetch('data/warships-source.json')).json();
        const keys = ['source', 'recordsSha256', 'navy', 'units', 'ships'];
        const same = keys.every(key => JSON.stringify(generated[key]) === JSON.stringify(snapshot[key]));
        const first = generated.ships[0];
        const sourceFirst = snapshot.ships[0];
        const unitIds = new Set(generated.units.map(unit => unit.id));
        return {
          same,
          ships: generated.ships.length,
          units: generated.units.length,
          parentsPreserved: generated.ships.every(ship => unitIds.has(ship.parent)),
          firstRecordUnchanged: JSON.stringify(first) === JSON.stringify(sourceFirst),
          externalLinks: document.querySelectorAll('.naval-page a[href^="http"]').length,
          rows: document.querySelectorAll('.naval-ship-row').length,
        };
      })()`);
      assertEqual(integrity.same, true, '门户生成数据应与官网快照逐字段一致');
      assertEqual(integrity.ships, 2486, '应完整收录 2,486 艘战舰');
      assertEqual(integrity.units, 8, '应完整收录 8 个海军编制');
      assertEqual(integrity.parentsPreserved, true, '每艘战舰的 parent 都应指向原编制');
      assertEqual(integrity.firstRecordUnchanged, true, '运行时索引不得改写原始记录');
      assertEqual(integrity.externalLinks, 0, '战舰档案页不得提供外部跳转');
      assertEqual(integrity.rows, 25, '默认每页应显示 25 艘');

      const firstId = await cdp.evaluate(`document.querySelector('.naval-ship-row').dataset.navalShip`);
      await tap(cdp, `.naval-ship-row[data-naval-ship="${firstId}"]`);
      await waitFor(() => cdp.evaluate(`location.hash.includes('/${firstId}')`), { label: '舰船深链接' });
      await cdp.click('.naval-raw > summary');
      const raw = await cdp.evaluate(`(() => {
        const ship = window.PORTAL_WARSHIPS.ships.find(item => item.id === document.querySelector('.naval-detail-title h2').textContent.trim() || item.id === location.hash.split('/')[2].split('?')[0]);
        return { text: document.querySelector('.naval-raw pre').textContent, expected: JSON.stringify(ship, null, 2), title: document.querySelector('.naval-detail-title h2').textContent.trim() };
      })()`);
      assertEqual(raw.text, raw.expected, '原始记录 JSON 应与源记录完全一致');
      assert(!raw.text.includes('"_order"') && !raw.text.includes('"_search"'), '原始 JSON 不得混入运行时索引字段');
      assertIncludes(await cdp.evaluate(`document.querySelector('.naval-path').textContent`), '海军总府', '详情应显示海军总府归属路径');
      await cdp.screenshot('naval-archive-desktop');
    },
  },
  {
    name: 'naval/search-filter-pagination-history',
    async run(cdp) {
      await cdp.viewport(1440, 1000);
      await cdp.open_('#/warships');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-page')`), { label: '战舰档案列表' });
      const firstId = await cdp.evaluate(`document.querySelector('.naval-ship-row').dataset.navalShip`);
      await tap(cdp, '[data-naval-page="2"]');
      await waitFor(() => cdp.evaluate(`location.hash.includes('page=2')`), { label: '第二页地址' });
      const secondId = await cdp.evaluate(`document.querySelector('.naval-ship-row').dataset.navalShip`);
      assert(secondId !== firstId, '第二页应显示不同舰船');
      await cdp.evaluate(`history.back()`);
      await waitFor(() => cdp.evaluate(`!location.hash.includes('page=2') && document.querySelector('.naval-ship-row')?.dataset.navalShip === '${firstId}'`), { label: '返回第一页' });
      await sleep(350);
      assertEqual(await cdp.evaluate(`document.querySelector('.naval-ship-row').dataset.navalShip`), firstId, '浏览器后退应恢复第一页内容');

      await tap(cdp, '[data-naval-unit="tianying-cherry-navy"]');
      await waitFor(() => cdp.evaluate(`location.hash.includes('unit=tianying-cherry-navy')`), { label: '编制筛选地址' });
      assertIncludes(await cdp.evaluate(`document.querySelector('.naval-result-bar').textContent`), '378', '天樱海军府应显示 378 艘');
      await tap(cdp, '[data-naval-reset]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/warships'`), { label: '重置筛选' });
      await tap(cdp, '[data-naval-type="驱逐舰"]');
      await waitFor(() => cdp.evaluate(`location.hash.includes('type=')`), { label: '舰种筛选地址' });
      assertIncludes(await cdp.evaluate(`document.querySelector('.naval-result-bar').textContent`), '1,218', '驱逐舰应显示 1,218 艘');
      const types = await cdp.evaluate(`[...document.querySelectorAll('.naval-ship-type')].map(el => el.firstChild.textContent.trim())`);
      assert(types.length && types.every(type => type === '驱逐舰'), '舰种筛选后每行都应是驱逐舰');

      await tap(cdp, '[data-naval-reset]');
      await waitFor(() => cdp.evaluate(`location.hash === '#/warships'`), { label: '重置后检索' });
      await cdp.evaluate(`(() => {
        const input = document.querySelector('[data-naval-query]');
        input.value = '逸仙';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await waitFor(() => cdp.evaluate(`location.hash.includes('q=%E9%80%B8%E4%BB%99') && document.querySelectorAll('.naval-ship-row').length === 1`), { label: '检索逸仙' });
      assertEqual(await cdp.evaluate(`document.querySelector('.naval-ship-main strong').textContent.trim()`), '逸仙', '检索应命中同名战舰');
      await tap(cdp, '.naval-ship-row');
      await waitFor(() => cdp.evaluate(`document.querySelector('.naval-detail-title h2')?.textContent.trim() === '逸仙'`), { label: '逸仙详情' });
    },
  },
  {
    name: 'naval/themes-and-mobile-layout',
    async run(cdp) {
      await cdp.viewport(1440, 1000);
      const themes = await cdp.evaluate(`window.PORTAL_THEMES.map(theme => ({ id: theme.id, brand: theme.brand }))`);
      for (const theme of themes) {
        await cdp.evaluate(`localStorage.setItem('tiangong.portal.theme', '${theme.id}')`);
        await cdp.send('Page.reload');
        await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '${theme.id}' && !!document.querySelector('.naval-page')`), { label: `${theme.id} 战舰档案` });
        const state = await cdp.evaluate(`(() => ({
          theme: document.documentElement.dataset.theme,
          brand: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim(),
          overflow: document.documentElement.scrollWidth - innerWidth,
          eyebrow: Math.round((document.querySelector('.naval-hero .eyebrow') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height),
        }))()`);
        assertEqual(state.theme, theme.id, `${theme.id} 应在战舰档案页生效`);
        assertEqual(state.brand, theme.brand, `${theme.id} 的品牌色应正确注入`);
        assert(state.overflow <= 1, `${theme.id} 桌面布局横向溢出 ${state.overflow}px`);
        assert(state.eyebrow >= 12, `${theme.id} 的档案页小标签应可见（高度 ${state.eyebrow}px）`);

        // 主题层会整站隐藏 .eyebrow，换到海军总府页再核一遍没有被吞掉
        await cdp.open_('#/navy-command');
        await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-command-page')`), { label: `${theme.id} 海军总府` });
        const command = await cdp.evaluate(`(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          eyebrow: Math.round((document.querySelector('.naval-hero .eyebrow') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height),
          facts: !!document.querySelector('.naval-command-facts'),
          pageWidth: Math.round(document.querySelector('.naval-command-page').getBoundingClientRect().width),
          viewport: document.documentElement.clientWidth,
          shipArtwork: document.querySelectorAll('.naval-hero-art, .naval-ship-mark, .naval-detail-emblem').length,
        }))()`);
        assert(command.overflow <= 1, `${theme.id} 海军总府横向溢出 ${command.overflow}px`);
        assert(command.eyebrow >= 12, `${theme.id} 的海军总府小标签应可见（高度 ${command.eyebrow}px）`);
        assert(command.facts, `${theme.id} 的海军总府页应显示编制概览`);
        assertEqual(command.pageWidth, command.viewport, `${theme.id} 的海军总府页应保持全宽`);
        assertEqual(command.shipArtwork, 0, `${theme.id} 的海军总府页不得显示小船线稿`);
      }

      await cdp.viewport(390, 844);
      await cdp.open_('#/warships');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-page')`), { label: '手机战舰档案' });
      const narrow = await cdp.evaluate(`(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        units: document.querySelectorAll('.naval-unit').length,
        rows: document.querySelectorAll('.naval-ship-row').length,
        unitHeight: Math.round(document.querySelector('.naval-unit').getBoundingClientRect().height),
        rowHeight: Math.round(document.querySelector('.naval-ship-row').getBoundingClientRect().height),
      }))()`);
      assert(narrow.overflow <= 1, `手机布局不应横向滚动（超出 ${narrow.overflow}）`);
      assertEqual(narrow.units, 9, '手机应保留全部编制与全部选项');
      assertEqual(narrow.rows, 25, '手机默认仍应显示 25 艘');
      assert(narrow.unitHeight >= 40, `手机编制按钮高度不足：${narrow.unitHeight}`);
      assert(narrow.rowHeight >= 44, `手机舰船行高度不足：${narrow.rowHeight}`);
      await tap(cdp, '.naval-ship-row');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-detail-title h2')`), { label: '手机舰船详情' });
      await sleep(500);
      const detail = await cdp.evaluate(`(() => { const r = document.querySelector('.naval-detail-title h2').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth }; })()`);
      assert(detail.top >= 0 && detail.bottom <= detail.height, `手机详情标题应进入视口：${JSON.stringify(detail)}`);
      assert(detail.overflow <= 1, `手机详情不应横向溢出（超出 ${detail.overflow}）`);
      await cdp.click('.naval-raw > summary');
      const rawWrap = await cdp.evaluate(`(() => { const pre = document.querySelector('.naval-raw pre'); return { pageOverflow: document.documentElement.scrollWidth - innerWidth, preOverflow: pre.scrollWidth - pre.clientWidth }; })()`);
      assert(rawWrap.pageOverflow <= 1, '展开 JSON 后手机页面仍不应横向溢出');
      assert(rawWrap.preOverflow <= 1, 'JSON 应在容器内换行而非撑宽页面');
      await cdp.screenshot('naval-archive-mobile');
    },
  },
  {
    name: 'content/topic-directory-copy',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/topics');
      const cards = await cdp.evaluate(`(() => ({
        count: document.querySelectorAll('.topic-row').length,
        questions: [...document.querySelectorAll('.topic-row-q')].filter(el => el.textContent.trim()).length,
        related: document.querySelectorAll('.topic-row-meta').length,
        nested: document.querySelectorAll('.topic-row a a').length,
        hero: document.querySelector('.topics-hero .lead-text').textContent,
        note: document.querySelector('.topics-hero-note p').textContent,
        tail: document.querySelector('.topics-tail').textContent,
      }))()`);
      assertEqual(cards.count, 13, '专题目录应保留十三篇');
      assertEqual(cards.questions, 13, '每篇专题均应显示核心问题');
      assertEqual(cards.related, 13, '专题条目应显示关联机构数量');
      assertEqual(cards.nested, 0, '专题条目不得嵌套链接');
      assertIncludes(cards.hero, '集中查阅国家机构设置、职责分工与相互关系。', '专题导语应使用简洁正式表述');
      assertIncludes(cards.note, '专题依据机构名录编制', '专题说明应明确编制依据');
      assertIncludes(cards.tail, '经审定后公开发布', '专题目录应说明发布要求');
      await cdp.screenshot('topics-official-copy-desktop');

      await cdp.viewport(390, 844);
      await cdp.open_('#/topics');
      assert(await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`) <= 1, '专题目录窄屏不应横向滚动');
      await cdp.screenshot('topics-official-copy-mobile');

      await cdp.viewport(1440, 900);
      await cdp.open_('#/topics/administration');
      const detail = await cdp.evaluate(`document.querySelector('#main').textContent`);
      assertIncludes(detail, '国务院首长为国务院总理', '专题正文应保留已确认的职务事实');
      assertExcludes(detail, '直属与部委的分界', '专题正文应使用现代政务表述');
      await cdp.screenshot('topics-official-copy-detail');
    },
  },
  {
    name: 'content/reading-navigation',
    async run(cdp) {
      await cdp.viewport(1440, 900);
      await cdp.open_('#/topics');
      const cards = await cdp.evaluate(`(() => ({
        count: document.querySelectorAll('.topic-card').length,
        questions: [...document.querySelectorAll('.topic-question p')].filter(el => el.textContent.trim()).length,
        related: document.querySelectorAll('.topic-related a').length,
        nested: document.querySelectorAll('.topic-card a a').length,
      }))()`);
      assertEqual(cards.count, 13, '专题目录应保留十三篇');
      assertEqual(cards.questions, 13, '每篇专题均应显示核心问题');
      assert(cards.related >= 39, '专题卡片应显示关联机构');
      assertEqual(cards.nested, 0, '专题卡片不得嵌套链接');
      await cdp.open_('#/topics/three-bodies');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.reading-toc-list, .reading-progress').length`), 0, '单章专题不应显示冗余目录与进度条');
      await cdp.open_('#/governance');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.reading-toc-list li').length`), 7, '国家制度应保留七章目录');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.reading-progress').length`), 1, '长文应显示阅读进度');
      await cdp.scrollTo(await cdp.evaluate(`document.querySelector('#ch-party').offsetTop + 20`));
      await waitFor(() => cdp.evaluate(`document.querySelector('.reading-progress-label')?.textContent.includes('帝国党')`), { label: '章节进度更新' });
      assertEqual(await cdp.evaluate(`document.querySelector('.reading-toc a[aria-current="location"]')?.dataset.anchor`), 'ch-party', '目录应标记当前章节');
      await tap(cdp, '.chapter-return [data-reading-toc]');
      assertEqual(await cdp.evaluate(`document.activeElement.id`), 'reading-toc', '返回目录后应聚焦目录区域');
    },
  },
  {
    name: 'naval/record-quality-and-focus',
    async run(cdp) {
      await cdp.viewport(1100, 900);
      await cdp.open_('#/warships');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.naval-page')`), { label: '中等宽度战舰档案' });
      const layout = await cdp.evaluate(`(() => ({
        columns: getComputedStyle(document.querySelector('.naval-workspace')).gridTemplateColumns.split(' ').length,
        detailTop: document.querySelector('.naval-detail').getBoundingClientRect().top,
        resultsBottom: document.querySelector('.naval-results').getBoundingClientRect().bottom,
      }))()`);
      assertEqual(layout.columns, 2, '721–1199px 应为编制与列表两栏');
      assert(layout.detailTop >= layout.resultsBottom - 1, '中等宽度详情应下移至列表之后');
      const row = await cdp.evaluate(`(() => {
        const el = document.querySelector('.naval-ship-row');
        return { text: el.textContent, state: !!el.querySelector('.naval-ship-state'), complete: el.querySelector('.naval-ship-meta')?.textContent };
      })()`);
      assert(row.state && row.complete?.includes('完整度'), '舰船列表应显示状态与完整度');
      const id = await cdp.evaluate(`document.querySelector('.naval-ship-row').dataset.navalShip`);
      await tap(cdp, `.naval-ship-row[data-naval-ship="${id}"]`);
      await waitFor(() => cdp.evaluate(`document.activeElement === document.querySelector('.naval-detail-title h2')`), { label: '选船后聚焦详情标题' });
      assertEqual(await cdp.evaluate(`document.querySelector('.naval-pending')?.open`), false, '待补字段应默认折叠');
      await tap(cdp, '[data-naval-list-return]');
      await waitFor(() => cdp.evaluate(`document.activeElement === document.querySelector('.naval-ship-row[data-naval-ship="${id}"]')`), { label: '返回列表恢复舰船行焦点' });
      await cdp.viewport(1300, 900);
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.naval-workspace')).gridTemplateColumns.split(' ').length`), 3, '≥1200px 应保持三栏');
    },
  },
  {
    name: 'local/fixed-breadcrumb-and-return',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/local-government');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.local-row[data-name="天州"]')`), { label: '地方州级目录' });
      await tap(cdp, '.local-row[data-name="天州"]');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.local-row[data-name]') && location.hash !== '#/local-government'`), { label: '地方州级详情' });
      const provinceName = await cdp.evaluate(`document.querySelector('.local-list .local-row')?.dataset.name`);
      assert(provinceName, '州级页面应列出下辖省份');
      await tap(cdp, `.local-list .local-row[data-name="${provinceName}"]`);
      await waitFor(() => cdp.evaluate(`!!document.querySelector('.local-parent-back')`), { label: '地方下级页面' });
      const back = await cdp.evaluate(`document.querySelector('.local-parent-back').getAttribute('href')`);
      assertIncludes(back, '#/local-government/', '下级页面应返回直接上级');
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.local-topline')).position`), 'sticky', '地方面包屑应固定');
      await cdp.scrollTo(900);
      const top = await cdp.evaluate(`document.querySelector('.local-topline').getBoundingClientRect().top`);
      const expectedTop = await cdp.evaluate(`document.documentElement.dataset.theme === '05-graphite' ? document.querySelector('.masthead').getBoundingClientRect().bottom : 0`);
      assert(Math.abs(top - expectedTop) <= 1, `滚动后固定面包屑应贴在刊头下方（实际 ${top}，期望 ${expectedTop}）`);
      assert(await cdp.evaluate(`!!document.querySelector('.local-list')`), '手机应保留当前层级列表');
      await cdp.click('.local-parent-back');
      await waitFor(() => cdp.evaluate(`location.hash === '${back}'`), { label: '返回直接上级' });
    },
  },
  {
    name: 'search/group-counts-and-empty-groups',
    async run(cdp) {
      await cdp.open_('#/search?q=%E8%B4%A2%E6%94%BF');
      await waitFor(() => cdp.evaluate(`!document.querySelector('#search-results')?.textContent.includes('载入中')`), { label: '搜索分类完成' });
      const groups = await cdp.evaluate(`[...document.querySelectorAll('.search-group')].map(group => ({ key: group.dataset.searchGroup, title: group.querySelector('h2').textContent, count: group.querySelector('.search-group-head > span').textContent, empty: !!group.querySelector('.search-group-state') }))`);
      assertEqual(groups.length, 6, '全部搜索应始终显示六类分组');
      assertEqual(JSON.stringify(groups.map(group => group.key)), JSON.stringify(['local','doc','org','standard','leader','ship']), '全站搜索应覆盖六类真实数据');
      assert(groups.every(group => group.count && /\d/.test(group.count)), '每个分组应显示本类总数');
      await cdp.click('[data-search-type="doc"]');
      const docs = await cdp.evaluate(`[...document.querySelectorAll('.search-group')].map(group => group.querySelector('h2').textContent)`);
      assertEqual(JSON.stringify(docs), JSON.stringify(['制度与专题']), '分类筛选只应显示所选类型');
    },
  },
  {
    name: 'search/real-data-types-and-deep-links',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/search?q=A4&type=standard');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('[data-search-group="standard"] .search-hit')`), { label: '标准条款真实检索' });
      const standard = await cdp.evaluate(`(() => { const hit = document.querySelector('[data-search-group="standard"] .search-hit'); return { title: hit.querySelector('h3').textContent, href: hit.getAttribute('href') }; })()`);
      assertIncludes(standard.title, '用纸与版面', 'A4 应命中真实标准条款');
      assertEqual(standard.href, '#/standards/clause-2', '标准结果应直达对应条款');
      await cdp.click('[data-search-group="standard"] .search-hit');
      await waitFor(() => cdp.evaluate(`location.hash === '#/standards/clause-2' && document.querySelector('.std-clause.is-on h2')?.textContent === '用纸与版面'`), { label: '标准条款深链接' });

      await cdp.open_('#/search?q=%E9%83%91%E5%A4%A9%E8%8C%89&type=leader');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('[data-search-group="leader"] .search-hit')`), { label: '干部资料库真实检索' });
      const leader = await cdp.evaluate(`(() => { const hit = document.querySelector('[data-search-group="leader"] .search-hit'); return { title: hit.querySelector('h3').textContent, href: hit.getAttribute('href') }; })()`);
      assertEqual(leader.title, '郑天茉', '干部资料库应按真实姓名命中并归并兼任职务');
      assertEqual(leader.href, '#/leader/sovereign', '干部资料库结果应直达人物简历');
      await cdp.click('[data-search-group="leader"] .search-hit');
      await waitFor(() => cdp.evaluate(`location.hash === '#/leader/sovereign' && document.querySelector('.lp-pname')?.textContent.trim() === '郑天茉'`), { label: '人物简历深链接' });

      await cdp.open_('#/search?q=%E9%80%B8%E4%BB%99&type=ship');
      await waitFor(() => cdp.evaluate(`!!document.querySelector('[data-search-group="ship"] .search-hit')`), { label: '战舰真实检索' });
      const ship = await cdp.evaluate(`(() => { const hit = document.querySelector('[data-search-group="ship"] .search-hit'); return { title: hit.querySelector('h3').textContent, href: hit.getAttribute('href') }; })()`);
      assertEqual(ship.title, '逸仙', '战舰应按真实舰名命中');
      assertEqual(ship.href, '#/warships/et-cgn-cl-1', '战舰结果应保留稳定 ID 并直达档案');
      await cdp.click('[data-search-group="ship"] .search-hit');
      await waitFor(() => cdp.evaluate(`location.hash === '#/warships/et-cgn-cl-1' && document.querySelector('.naval-detail h2')?.textContent.includes('逸仙')`), { label: '战舰档案深链接' });
    },
  },
  {
    name: 'search/type-filter-is-shareable',
    async run(cdp) {
      await cdp.viewport(390, 844);
      await cdp.open_('#/search?q=%E6%B5%B7%E5%86%9B');
      await waitFor(() => cdp.evaluate(`!document.querySelector('#search-results')?.textContent.includes('载入中')`), { label: '窄屏全站搜索加载完成' });
      await tap(cdp, '[data-search-type="ship"]');
      await waitFor(() => cdp.evaluate(`location.hash.includes('type=ship') && document.querySelectorAll('.search-group').length === 1`), { label: '战舰分类地址同步' });
      const state = await cdp.evaluate(`({ hash: location.hash, pressed: document.querySelector('[data-search-type="ship"]').getAttribute('aria-pressed'), title: document.querySelector('.search-group h2').textContent, overflow: document.documentElement.scrollWidth - innerWidth })`);
      assertEqual(state.pressed, 'true', '当前分类应显示为选中');
      assertEqual(state.title, '战舰档案', '窄屏分类只显示战舰分组');
      assert(state.overflow <= 1, `窄屏搜索不应横向溢出（${state.overflow}px）`);
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-search-type="ship"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.search-group').length === 1`), { label: '刷新恢复分类深链接' });
    },
  },
  {
    name: 'settings/privacy-controls',
    async run(cdp) {
      await cdp.open_('#/settings');
      await cdp.evaluate(`(() => {
        localStorage.setItem('tiangong.portal.favorites', JSON.stringify(['education']));
        localStorage.setItem('tiangong.portal.recent', JSON.stringify([{ id: 'education', at: Date.now() }]));
        localStorage.setItem('tiangong.portal.searchRecent', JSON.stringify(['财政']));
        localStorage.setItem('tiangong.portal.theme', '02-plum');
      })()`);
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`document.documentElement.dataset.theme === '02-plum' && !!document.querySelector('#privacy-status')`), { label: '隐私设置与本地数据载入' });
      await tap(cdp, '[data-settings-target="settings-privacy"]');
      await waitFor(() => cdp.evaluate(`document.readyState === 'complete' && scrollY === 0`), { label: '设置页刷新后恢复顶部' });
      await cdp.evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
      const text = await cdp.evaluate(`document.querySelector('#main').textContent`);
      assertIncludes(text, '数据与隐私', '设置应包含数据与隐私说明');
      assertIncludes(text, 'localStorage', '应说明本地保存位置');
      await tap(cdp, '[data-clear-search]');
      const cleared = await cdp.evaluate(`(() => {
        const el = document.querySelector('[data-clear-search]');
        const r = el.getBoundingClientRect();
        return {
          stored: localStorage.getItem('tiangong.portal.searchRecent'),
          status: document.querySelector('#privacy-status')?.textContent,
          scrollY,
          theme: document.documentElement.dataset.theme,
          rect: { top: r.top, left: r.left, width: r.width, height: r.height },
          hit: document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20))?.outerHTML.slice(0, 180),
        };
      })()`);
      assertEqual(cleared.stored, null, `检索记录应被删除（${JSON.stringify(cleared)}）`);
      await tap(cdp, '[data-clear-theme]');
      assertEqual(await cdp.evaluate(`localStorage.getItem('tiangong.portal.theme')`), null, '恢复默认应清除主题偏好');
      assertEqual(await cdp.evaluate(`document.documentElement.dataset.theme`), '01-navy', '应恢复默认主题');
      await tap(cdp, '[data-clear-favorites]');
      await tap(cdp, '[data-clear-recent]');
      assertEqual(await cdp.evaluate(`localStorage.getItem('tiangong.portal.favorites')`), '[]', '收藏应清空');
      assertEqual(await cdp.evaluate(`localStorage.getItem('tiangong.portal.recent')`), '[]', '最近浏览应清空');
      assertIncludes(await cdp.evaluate(`document.querySelector('.privacy-list').textContent`), '当前收藏 0 条 · 最近浏览 0 条', '清空后页内计数应同步更新');
    },
  },
  {
    name: 'resources/hub',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/');
      await waitFor(() => cdp.evaluate(`location.hash === '#/' && !!document.querySelector('.hero-content h1')`), { label: '首页初始化完成' });
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`location.hash === '#/' && document.readyState === 'complete' && !!document.querySelector('.hero-content h1')`), { label: '首页刷新完成' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('script[src*="colors-react"]').length`), 0, '首页不应预先加载 React 色彩库');
      await cdp.open_('#/resources');
      const hub = await cdp.evaluate(`(() => {
        const nav = document.querySelector('.main-nav [data-nav="resources"]');
        const card = document.querySelector('.rs-resource');
        return {
          title: document.title,
          heading: document.querySelector('.rs-hero h1')?.textContent.trim(),
          navHref: nav?.getAttribute('href'),
          navCurrent: nav?.getAttribute('aria-current'),
          cardHref: card?.getAttribute('href'),
          cardText: card?.textContent.replace(/\s+/g, ' ').trim(),
          pageText: document.querySelector('.rs-hub')?.textContent.replace(/\s+/g, ' ').trim(),
          cardHeight: card?.getBoundingClientRect().height || 0,
          scripts: document.querySelectorAll('script[src*="colors-react"]').length,
          roots: document.querySelectorAll('.color-react-root').length,
        };
      })()`);
      assertEqual(hub.title, '资源库中转中心 — 天华帝国 · 国家综合门户', '资源库中转中心应设置页面标题');
      assertEqual(hub.heading, '资源库中转中心', '资源库一级页面应显示中转中心标题');
      assertEqual(hub.navHref, '#/resources', '主导航资源库应进入中转中心');
      assertEqual(hub.navCurrent, 'page', '中转页应高亮资源库导航');
      assertEqual(hub.cardHref, '#/resources/colors', '中转页应提供色彩库入口');
      assertIncludes(hub.cardText, '色彩库', '中转页应登记色彩库');
      assertIncludes(hub.cardText, '36', '中转页应显示真实色彩记录数');
      assertIncludes(hub.cardText, '6', '中转页应显示真实色彩分系数');
      assertExcludes(hub.pageText, '在册', '中转页不应使用在册等旧式措辞');
      assert(hub.cardHeight >= 44, '色彩库入口应具有足够触控高度');
      assertEqual(hub.scripts, 0, '中转页不应预先加载 React 色彩库');
      assertEqual(hub.roots, 0, '中转页不应挂载色彩库');
      await cdp.screenshot('resources-hub-desktop');

      await cdp.click('.rs-resource');
      await waitFor(() => cdp.evaluate(`location.hash === '#/resources/colors' && !!document.querySelector('#color-name')`), { label: '从中转页进入色彩库' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('script[src*="colors-react"]').length`), 1, '进入色彩库时应按需加载 React 模块');
      assertEqual(await cdp.evaluate(`document.title`), '色彩库 — 资源库中转中心 — 天华帝国 · 国家综合门户', '色彩库应设置页面标题');
      await cdp.evaluate(`history.go(-1)`);
      await waitFor(() => cdp.evaluate(`location.hash === '#/resources' && !!document.querySelector('.rs-hub')`), { label: '返回中转页并完成渲染' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.color-react-root').length`), 0, '返回中转页后应卸载色彩库');
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`location.hash === '#/resources' && document.readyState === 'complete' && !!document.querySelector('.rs-hub')`), { label: '中转页刷新完成' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('script[src*="colors-react"]').length`), 0, '中转页刷新后不应加载 React 色彩库');
      await cdp.evaluate(`history.forward()`);
      await waitFor(() => cdp.evaluate(`location.hash === '#/resources/colors' && !!document.querySelector('#color-name')`), { label: '前进到色彩库' });

      await cdp.viewport(390, 844);
      await cdp.open_('#/resources');
      const mobile = await cdp.evaluate(`(() => {
        const card = document.querySelector('.rs-resource');
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          cardHeight: card.getBoundingClientRect().height,
          navHref: document.querySelector('.main-nav [data-nav="resources"]')?.getAttribute('href'),
        };
      })()`);
      assert(mobile.overflow <= 1, `资源库中转中心窄屏不应横向滚动（超出 ${mobile.overflow}px）`);
      assert(mobile.cardHeight >= 44, '窄屏色彩库入口应具有足够触控高度');
      assertEqual(mobile.navHref, '#/resources', '窄屏资源库导航应进入中转中心');
      await cdp.screenshot('resources-hub-mobile');
      await cdp.evaluate(`document.querySelector('.rs-registry').scrollIntoView({ block: 'start' })`);
      await sleep(200);
      await cdp.screenshot('resources-hub-mobile-registry');

      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await cdp.open_('#/settings');
        await cdp.evaluate(`document.querySelector('[data-theme-button="${theme}"]').click()`);
        await cdp.open_('#/resources');
        assertEqual(await cdp.evaluate(`document.documentElement.dataset.theme`), theme, `资源库中转中心应保留${theme}主题`);
        assertEqual(await cdp.evaluate(`document.querySelector('.rs-hero h1')?.textContent.trim()`), '资源库中转中心', `${theme}主题下应显示中转中心标题`);
        assert((await cdp.evaluate(`document.documentElement.scrollWidth - innerWidth`)) <= 1, `资源库中转中心在${theme}主题下不应横向溢出`);
      }
      await cdp.open_('#/settings');
      await cdp.evaluate(`document.querySelector('[data-theme-button="01-navy"]').click()`);
    },
  },
  {
    name: 'resources/color-library',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.send('Page.navigate', { url: `${BASE}/index.html#/` });
      await waitFor(() => cdp.evaluate(`location.hash === '#/' && !!document.querySelector('.hero-content h1')`), { label: '首页初始化完成' });
      await cdp.send('Page.reload');
      await waitFor(() => cdp.evaluate(`location.hash === '#/' && document.readyState === 'complete' && !!document.querySelector('.hero-content h1')`), { label: '首页刷新完成' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('script[src*="colors-react"]').length`), 0, '首页不应预先加载 React 配色库');
      await cdp.evaluate(`localStorage.setItem('tianhua-color-mode', '3d')`);
      await cdp.open_('#/resources/colors/zhusha', { ready: '#color-name' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('script[src*="colors-react"]').length`), 1, '深链进入色彩库时应按需加载 React 模块');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('canvas, [data-mode-button], [data-color-mode]').length`), 0, '配色库应只保留 2D，不创建 WebGL 画布或模式切换');
      assertEqual(await cdp.evaluate(`localStorage.getItem('tianhua-color-mode')`), null, '应清除旧版 3D 模式偏好');
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.color-stage')).backgroundColor`), 'rgb(255, 70, 17)', '2D 色场应准确显示选中色');
      const stageLayout = await cdp.evaluate(`(() => {
        const shell = document.querySelector('.color-lab-shell').getBoundingClientRect();
        const stage = document.querySelector('.color-stage').getBoundingClientRect();
        const center = document.querySelector('.color-stage-center').getBoundingClientRect();
        const title = document.querySelector('#color-name').getBoundingClientRect();
        return { shellHeight: shell.height, stageHeight: stage.height, centerTop: center.top, centerBottom: center.bottom, titleTop: title.top, titleBottom: title.bottom };
      })()`);
      assert(Math.abs(stageLayout.shellHeight - stageLayout.stageHeight) <= 1, `色场不应被色卡列表撑高：${JSON.stringify(stageLayout)}`);
      assert(stageLayout.titleTop >= stageLayout.centerTop && stageLayout.titleBottom <= stageLayout.centerBottom, `色名应保持在色场中部：${JSON.stringify(stageLayout)}`);
      assertEqual(await cdp.evaluate(`document.title`), '色彩库 — 资源库中转中心 — 天华帝国 · 国家综合门户', '色彩库应设置页面标题');
      assertEqual(await cdp.evaluate(`document.querySelector('.main-nav [data-nav="resources"]')?.getAttribute('aria-current')`), 'page', '主导航应高亮资源库');
      assertEqual(await cdp.evaluate(`document.querySelector('#color-name').textContent`), '朱砂', '深链接应选中对应颜色');
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.color-stage')).backgroundColor`), 'rgb(255, 70, 17)', '色场应使用选中颜色作为背景');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-color-id]').length`), 36, '首批色卡应完整显示');
      assert(await cdp.evaluate(`[...document.querySelectorAll('.color-swatch-fill')].every(el => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)')`), '全部色卡都应显示真实填色');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-color-id="zhusha"]').getAttribute('aria-pressed')`), 'true', '选中色卡应保持按下状态');

      await cdp.evaluate(`(() => {
        const input = document.querySelector('[data-color-query]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '黛蓝');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('[data-color-id]').length === 1`), { label: '色名检索收敛为一条' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-color-id]').length`), 1, '色名检索应筛选为一条');
      await sleep(420);
      await cdp.evaluate(`document.querySelector('[data-color-id="dailan"]').scrollIntoView({ block: 'center' })`);
      await sleep(120);
      const hit = await cdp.evaluate(`(() => {
        const el = document.querySelector('[data-color-id="dailan"]');
        const r = el.getBoundingClientRect();
        const target = document.elementFromPoint(r.x + r.width / 2, r.y + 20);
        return { tag: target?.tagName, cls: target?.className, id: target?.closest('[data-color-id]')?.dataset.colorId, rect: { x:r.x,y:r.y,w:r.width,h:r.height } };
      })()`);
      assertEqual(hit.id, 'dailan', `色卡点击位置不应被遮挡：${JSON.stringify(hit)}`);
      const titleAnchor = await cdp.evaluate(`(() => {
        const title = document.querySelector('#color-name').getBoundingClientRect();
        return { x: title.x + title.width / 2, y: title.y + title.height / 2 };
      })()`);
      await cdp.click('[data-color-id="dailan"]');
      const titleDuringSwitch = await cdp.evaluate(`(() => {
        const title = document.querySelector('#color-name').getBoundingClientRect();
        const center = document.querySelector('.color-stage-center').getBoundingClientRect();
        return {
          count: document.querySelectorAll('#color-name').length,
          x: title.x + title.width / 2,
          y: title.y + title.height / 2,
          top: title.top,
          bottom: title.bottom,
          centerTop: center.top,
          centerBottom: center.bottom,
        };
      })()`);
      assertEqual(titleDuringSwitch.count, 1, '色名过渡期间应只保留一个固定标题容器');
      assert(Math.abs(titleDuringSwitch.x - titleAnchor.x) <= 1 && Math.abs(titleDuringSwitch.y - titleAnchor.y) <= 1, `色名切换时不应挪动位置：${JSON.stringify({ titleAnchor, titleDuringSwitch })}`);
      assert(titleDuringSwitch.top >= titleDuringSwitch.centerTop && titleDuringSwitch.bottom <= titleDuringSwitch.centerBottom, `色名过渡期间不应溢出色场：${JSON.stringify(titleDuringSwitch)}`);
      await cdp.screenshot('colors-title-transition-desktop');
      await waitFor(() => cdp.evaluate(`document.querySelector('#color-name')?.textContent === '黛蓝'`), { label: '色名切换为黛蓝' });
      assertEqual(await cdp.evaluate(`document.querySelector('#color-name').textContent`), '黛蓝', '点击色卡应切换颜色');
      await sleep(800);
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.color-stage')).backgroundColor`), 'rgb(66, 80, 102)', '切换后色场背景应同步更新');
      assert(await cdp.evaluate(`location.hash.includes('/dailan')`), '选中颜色应写入可分享地址');
      await cdp.evaluate(`document.querySelector('[data-copy-kind="HEX"]').click()`);
      await sleep(120);
      assertEqual(await cdp.evaluate(`document.querySelector('[data-copy-kind="HEX"] [data-copy-state]').textContent`), '已复制', 'HEX 色值应可复制');

      await cdp.evaluate(`(() => {
        const input = document.querySelector('[data-color-query]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        document.querySelector('[data-color-family="purple"]').click();
      })()`);
      assertEqual(await cdp.evaluate(`document.querySelector('[data-color-count]').textContent`), '6 色', '紫色系应显示六个颜色');
      await cdp.evaluate(`(() => {
        const input = document.querySelector('[data-color-query]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '不存在的颜色');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await waitFor(() => cdp.evaluate(`Boolean(document.querySelector('[data-color-empty]'))`), { label: '色库无结果空态' });
      assert(await cdp.evaluate(`Boolean(document.querySelector('[data-color-empty]'))`), '无结果时应显示色库空态');
      await cdp.evaluate(`document.querySelector('[data-color-clear]').click()`);
      await waitFor(() => cdp.evaluate(`document.querySelectorAll('[data-color-id]').length === 36`), { label: '清除筛选恢复全部色卡' });
      assertEqual(await cdp.evaluate(`document.querySelector('[data-color-count]').textContent`), '36 色', '清除筛选应恢复全部颜色');
      await cdp.evaluate(`document.querySelector('[data-color-query]').blur()`);
      const selectedBeforeKey = await cdp.evaluate(`document.querySelector('[data-color-id][aria-pressed="true"]').dataset.colorId`);
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
      await waitFor(() => cdp.evaluate(`document.querySelector('[data-color-id][aria-pressed="true"]')?.dataset.colorId !== ${JSON.stringify(selectedBeforeKey)}`), { label: '方向键切换颜色' });
      assert(await cdp.evaluate(`location.hash.includes(document.querySelector('[data-color-id][aria-pressed="true"]').dataset.colorId)`), '键盘切色应同步可分享地址');
      await cdp.evaluate(`window.scrollTo(0, document.querySelector('.color-browser').offsetTop - 20)`);
      await cdp.screenshot('colors-stage-desktop');
      await cdp.evaluate(`document.querySelector('[data-color-id="tenghuang"]').click()`);
      await waitFor(() => cdp.evaluate(`document.querySelector('#color-name')?.textContent === '藤黄'`), { label: '切换浅色验证文字对比' });
      await waitFor(() => cdp.evaluate(`getComputedStyle(document.querySelector('.color-stage')).backgroundColor === 'rgb(255, 182, 30)'`), { label: '浅色背景完成过渡' });
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.color-stage')).backgroundColor`), 'rgb(255, 182, 30)', '浅色色场应准确显示藤黄');
      assertEqual(await cdp.evaluate(`getComputedStyle(document.querySelector('.color-stage')).color`), 'rgb(21, 21, 21)', '浅色背景应自动使用深色文字');
      await cdp.screenshot('colors-light-desktop');

      await cdp.viewport(390, 844);
      await cdp.open_('#/resources/colors', { ready: '#color-name' });
      await sleep(800);
      const mobile = await cdp.evaluate(`(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        stageHeight: Math.round(document.querySelector('.color-stage').getBoundingClientRect().height),
        swatchOverflow: getComputedStyle(document.querySelector('.color-swatches')).overflowX,
        familyHeights: [...document.querySelectorAll('[data-color-family]')].map(el => Math.round(el.getBoundingClientRect().height)),
        navCount: document.querySelectorAll('.main-nav a').length
      }))()`);
      assert(mobile.overflow <= 1, `配色库窄屏不应横向滚动（超出 ${mobile.overflow}px）`);
      assert(mobile.stageHeight >= 500, `配色库窄屏色场高度不足：${mobile.stageHeight}`);
      assertEqual(mobile.swatchOverflow, 'auto', '配色库窄屏色卡应横向滚动');
      assert(mobile.familyHeights.every(height => height >= 44), `配色库窄屏色系筛选触控高度不足：${JSON.stringify(mobile.familyHeights)}`);
      assertEqual(mobile.navCount, 7, '配色库窄屏主导航应保留七项');
      await cdp.screenshot('colors-mobile');
      const mobileTitleAnchor = await cdp.evaluate(`(() => {
        const title = document.querySelector('#color-name').getBoundingClientRect();
        return { x: title.x + title.width / 2, y: title.y + title.height / 2 };
      })()`);
      await cdp.evaluate(`document.querySelector('[data-color-id="dailan"]').click()`);
      await sleep(90);
      const mobileTitleDuringSwitch = await cdp.evaluate(`(() => {
        const title = document.querySelector('#color-name').getBoundingClientRect();
        const stage = document.querySelector('.color-stage').getBoundingClientRect();
        return { x: title.x + title.width / 2, y: title.y + title.height / 2, top: title.top, bottom: title.bottom, stageTop: stage.top, stageBottom: stage.bottom };
      })()`);
      assert(Math.abs(mobileTitleDuringSwitch.x - mobileTitleAnchor.x) <= 1 && Math.abs(mobileTitleDuringSwitch.y - mobileTitleAnchor.y) <= 1, `窄屏色名切换时不应挪动位置：${JSON.stringify({ mobileTitleAnchor, mobileTitleDuringSwitch })}`);
      assert(mobileTitleDuringSwitch.top >= mobileTitleDuringSwitch.stageTop && mobileTitleDuringSwitch.bottom <= mobileTitleDuringSwitch.stageBottom, `窄屏色名过渡期间不应溢出色场：${JSON.stringify(mobileTitleDuringSwitch)}`);
      await waitFor(() => cdp.evaluate(`document.querySelector('#color-name')?.textContent === '黛蓝'`), { label: '窄屏色名切换为黛蓝' });

      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await cdp.open_('#/settings');
        await cdp.evaluate(`document.querySelector('[data-theme-button="${theme}"]').click()`);
        await cdp.open_('#/resources/colors', { ready: '#color-name' });
        assertEqual(await cdp.evaluate(`document.documentElement.dataset.theme`), theme, `配色库应在${theme}主题下正常渲染`);
        assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-color-id]').length`), 36, `${theme}主题下色卡应完整显示`);
      }

      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await cdp.open_('#/resources/colors', { ready: '#color-name' });
      assertEqual(await cdp.evaluate(`document.querySelectorAll('canvas, [data-mode-button]').length`), 0, '减少动态效果时仍应只显示静态 2D 色场');
      await cdp.open_('#/');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('.color-react-root').length`), 0, '离开配色库后应卸载 React 根');
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });
    },
  },
  {
    name: 'downloads/page',
    async run(cdp) {
      await cdp.viewport(1280, 900);
      await cdp.open_('#/downloads');
      assertEqual(await cdp.evaluate(`document.title`), '下载中心 — 天华帝国 · 国家综合门户', '下载中心应设置页面标题');
      assertEqual(await cdp.evaluate(`document.querySelector('.main-nav [data-nav="downloads"]')?.getAttribute('aria-current')`), 'page', '主导航应高亮下载中心');
      assertEqual(await cdp.evaluate(`document.querySelectorAll('[data-download-category]').length`), 3, '下载中心应显示三个分类');
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-download-list]').textContent`), '文件正在整理中', '空清单应显示待发布状态');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-download-count]').textContent`), '0 份文件', '空清单应显示零份文件');

      await cdp.click('[data-download-category="legal-documents"]');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-download-category="legal-documents"]').getAttribute('aria-pressed')`), 'true', '法律法规分类应可选中');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-download-result-title]').textContent`), '法律法规', '分类选中后应更新列表标题');
      await cdp.evaluate(`(() => {
        const input = document.querySelector('[data-download-query]');
        input.value = '不存在的文件';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await sleep(80);
      assertIncludes(await cdp.evaluate(`document.querySelector('[data-download-list]').textContent`), '未找到匹配文件', '检索无结果时应显示筛选空态');
      await cdp.evaluate(`document.querySelector('[data-download-reset]').click()`);
      assertEqual(await cdp.evaluate(`document.querySelector('[data-download-query]').value`), '', '清除筛选应清空搜索词');
      assertEqual(await cdp.evaluate(`document.querySelector('[data-download-category="legal-documents"]').getAttribute('aria-pressed')`), 'false', '清除筛选应取消分类选中');
      await cdp.screenshot('downloads-desktop');
      await cdp.evaluate(`window.scrollTo(0, document.querySelector('.dl-library').offsetTop - 20)`);
      await cdp.screenshot('downloads-library-desktop');

      await cdp.viewport(390, 844);
      await cdp.open_('#/downloads');
      const mobile = await cdp.evaluate(`(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        categoryHeights: [...document.querySelectorAll('[data-download-category]')].map(el => Math.round(el.getBoundingClientRect().height)),
        searchHeight: Math.round(document.querySelector('.dl-search button').getBoundingClientRect().height),
        formatHeight: Math.round(document.querySelector('.dl-search select').getBoundingClientRect().height),
        navCount: document.querySelectorAll('.main-nav a').length
      }))()`);
      assert(mobile.overflow <= 1, `下载中心窄屏不应横向滚动（超出 ${mobile.overflow}px）`);
      assert(mobile.categoryHeights.every(height => height >= 44), `下载中心窄屏分类触控高度不足：${JSON.stringify(mobile.categoryHeights)}`);
      assert(mobile.searchHeight >= 44, `下载中心窄屏搜索按钮高度不足：${mobile.searchHeight}`);
      assert(mobile.formatHeight >= 44, `下载中心窄屏格式选择高度不足：${mobile.formatHeight}`);
      assertEqual(mobile.navCount, 7, '下载中心窄屏主导航应保留七项');
      await cdp.screenshot('downloads-mobile');
      await cdp.evaluate(`window.scrollTo(0, document.querySelector('.dl-library').offsetTop - 20)`);
      await cdp.screenshot('downloads-mobile-library');

      for (const theme of ['01-navy', '02-plum', '03-burgundy', '05-graphite']) {
        await cdp.open_('#/settings');
        await cdp.evaluate(`document.querySelector('[data-theme-button="${theme}"]').click()`);
        await cdp.open_('#/downloads');
        assertEqual(await cdp.evaluate(`document.documentElement.dataset.theme`), theme, `下载中心应在${theme}主题下正常渲染`);
        assertEqual(await cdp.evaluate(`document.querySelectorAll('.dl-category').length`), 3, `${theme}主题下分类应完整显示`);
      }
    },
  },
  {
    name: 'footer/narrow-wrap',
    async run(cdp) {
      for (const [w, h] of [[360, 740], [336, 700], [425, 890]]) {
        await cdp.viewport(w, h);
        await cdp.open_('#/');
        const info = await cdp.evaluate(`(() => {
          const box = document.querySelector('.footer-links');
          const links = [...box.querySelectorAll('a')];
          const right = Math.max(...links.map(a => a.getBoundingClientRect().right));
          return { count: links.length, wrap: getComputedStyle(box).flexWrap, right: Math.round(right), width: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth, copy: document.querySelector('.footer-bottom').textContent };
        })()`);
        assertEqual(info.count, 8, '页脚应有八个入口');
      assertIncludes(info.copy, '天华帝国国家综合门户', '页脚应使用面向访客的门户说明');
      assertExcludes(info.copy, '界面配色为站点设计', '页脚不应展示内部维护说明');
      assertExcludes(info.copy, '官网设定字段', '页脚不应展示技术字段说明');
        // 断言换行机制而非实际行数：CI 与本机字体度量不同，八个链接在 360px 下可能刚好排在一行，
        // 只要 flex-wrap 生效且没有链接越界/横向滚动，就没有被裁掉。
        if (w <= 390) assertEqual(info.wrap, 'wrap', `${w}px 下页脚应允许换行`);
        assert(info.right <= info.width + 1, `${w}px 下页脚链接超出视口：${info.right} > ${info.width}`);
        assert(info.overflow <= 1, `${w}px 下不应横向滚动（超出 ${info.overflow}）`);
      }
    },
  },
];

async function main() {
  const selected = cases.filter(item => !FILTER || item.name.includes(FILTER));
  if (!selected.length) throw new Error(`没有匹配「${FILTER}」的用例`);

  const server = await startServer();
  const browser = await startBrowser();
  const { client } = browser;

  try {
    for (const testCase of selected) {
      const started = Date.now();
      try {
        await testCase.run(client);
        const scriptErrors = client.errors.filter(Boolean);
        assert(scriptErrors.length === 0, `页面存在未处理脚本错误：${scriptErrors[0]}`);
        results.push({ name: testCase.name, ok: true, ms: Date.now() - started });
        console.log(`PASS  ${testCase.name}`);
      } catch (error) {
        results.push({ name: testCase.name, ok: false, error: error.message });
        console.log(`FAIL  ${testCase.name}\n      ${error.message}`);
        try { await client.screenshot(testCase.name.replaceAll('/', '-')); } catch { /* 截图失败不影响结果 */ }
      }
      client.errors.length = 0;
    }
  } finally {
    try { browser.process.kill(); } catch { /* ignore */ }
    try { server.kill(); } catch { /* ignore */ }
  }

  const failed = results.filter(item => !item.ok);
  console.log(`\n${results.length - failed.length}/${results.length} 用例通过`);
  if (failed.length) {
    console.log('失败用例：' + failed.map(item => item.name).join('、'));
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(`浏览器验证无法启动：${error.message}`);
  process.exitCode = 1;
});
