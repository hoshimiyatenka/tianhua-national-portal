import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutGrid,
  User,
  ShieldCheck,
  KeyRound,
  Bell,
  Bookmark,
  Check,
  Copy,
  Clock,
  MapPin,
  Lock,
  Smartphone,
  Mail,
  Monitor,
  AlertTriangle,
  ChevronRight,
  Search,
  RotateCcw,
  LogOut,
  LogIn,
  FileText,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  Ban,
  SlidersHorizontal,
  ArrowUpRight,
  Trash2,
  Send,
  ShieldAlert,
  Menu,
} from 'lucide-react';

/* ============================================================================
   2. 角色上下文与初始业务数据（100% 对齐 assets/account.js）
   ============================================================================ */
const ROLES = {
  citizen: {
    key: 'citizen',
    code: '甲-02',
    name: '本国公民',
    short: '公民',
    person: '沈砚清',
    no: 'TH-2026-0871',
    cred: 'IC-CI',
    credName: '公众访问凭证',
    sec: 'Sec-Public',
    acts: ['阅', '录'],
    scope: '公开栏目 · 本人事项',
    duty: '查阅公开内容，提交实名投书、订阅公报并查看本人回执。',
    limits: ['查阅他人信息', '修改他人信息', '发布信息'],
    stats: [
      { k: '待处理事项', v: 3, u: '件' },
      { k: '未读消息', v: 3, u: '条' },
      { k: '收藏条目', v: 4, u: '项' },
      { k: '本月访问', v: 32, u: '次' },
    ],
    todos: [
      { id: 'c1', t: '实名投书回执待查收', m: '内务部 · 投书编号 TS-2026-0431', time: '11-26', kind: '事务', done: false },
      { id: 'c2', t: '公报订阅已更新至第 47 期', m: '宣传部 · 公报公开栏', time: '11-24', kind: '订阅', done: false },
      { id: 'c3', t: '户籍摘要信息年度核对', m: '内务部 · 每年一次，本人确认', time: '11-20', kind: '提醒', done: false },
    ],
    domains: [
      { n: '机构名录与职责', lv: 'public' },
      { n: '国家制度与律令', lv: 'public' },
      { n: '专题与公报', lv: 'public' },
      { n: '统计与数据', lv: 'public' },
      { n: '地方区划与地方政府', lv: 'public' },
      { n: '户籍与民政', lv: 'self' },
      { n: '人事与干部档案', lv: 'none' },
      { n: '财政与审计', lv: 'none' },
      { n: '外事与出入境', lv: 'none' },
      { n: '军事与国防', lv: 'none' },
      { n: '机要文书', lv: 'none' },
      { n: '系统与账号', lv: 'self' },
    ],
  },
  clerk: {
    key: 'clerk',
    code: '丙-07',
    name: '承办科员',
    short: '承办科员',
    person: '陆知白',
    no: 'TH-2024-1256',
    cred: 'IC-GO',
    credName: '公务访问凭证',
    sec: 'Sec-Con-Basic',
    acts: ['阅', '录'],
    scope: '本司局 · 经办事项',
    duty: '起草、录入本司局经办文书，查阅 Sec-Con-Basic 级材料。',
    limits: ['校核', '签发', '发布', '跨司局调阅'],
    stats: [
      { k: '待处理文稿', v: 3, u: '件' },
      { k: '未读消息', v: 3, u: '条' },
      { k: '本周录入', v: 14, u: '件' },
      { k: '退回修改', v: 1, u: '件' },
    ],
    todos: [
      { id: 'k1', t: '《州治年报摘要》初稿待提交校核', m: '本司局 · 截止 11-30', time: '11-27', kind: '文稿', done: false },
      { id: 'k2', t: '统计表第 3 季度补录', m: '计委统计口径 · 已派单', time: '11-26', kind: '派单', done: false },
      { id: 'k3', t: '上期退回修改意见已回复', m: '处室负责人 · 丙-06', time: '11-25', kind: '校核', done: false },
    ],
    domains: [
      { n: '机构名录与职责', lv: 'public' },
      { n: '国家制度与律令', lv: 'public' },
      { n: '专题与公报', lv: 'public' },
      { n: '统计与数据', lv: 'internal' },
      { n: '地方区划与地方政府', lv: 'public' },
      { n: '人事与干部档案', lv: 'none' },
      { n: '财政与审计', lv: 'none' },
      { n: '外事与出入境', lv: 'none' },
      { n: '军事与国防', lv: 'none' },
      { n: '机要文书', lv: 'none' },
      { n: '户籍与民政', lv: 'none' },
      { n: '系统与账号', lv: 'self' },
    ],
  },
  admin: {
    key: 'admin',
    code: '己-06',
    name: '系统管理员',
    short: '系统管理员',
    person: '程观澜',
    no: 'TH-2023-0007',
    cred: 'IC-CO2',
    credName: '高级管理凭证',
    sec: '限运维工单',
    acts: ['授'],
    scope: '账号与权限工单 · 必要运维记录',
    duty: '执行已批准的账号和权限工单，查看必要运维记录。',
    limits: ['自行授予或停用权限', '查看业务内容', '删改日志', '自我授权'],
    stats: [
      { k: '待处理工单', v: 3, u: '单' },
      { k: '本周已完成', v: 23, u: '单' },
      { k: '应急冻结', v: 1, u: '次' },
      { k: '待复核', v: 2, u: '单' },
    ],
    todos: [
      { id: 'a1', t: '工单 WO-2026-1187：新入职人员 IC-GO 登记', m: '组织部核准 · 需独立审核人签字', time: '11-28', kind: '工单', done: false },
      { id: 'a2', t: '工单 WO-2026-1190：离任人员旧会话终止', m: '人事变动 · 已附任免文件', time: '11-27', kind: '工单', done: false },
      { id: 'a3', t: '应急冻结 ZT-2026-03 待有权人员审核', m: '安全告警 · 24 小时内补充审核', time: '11-27', kind: '复核', done: false },
    ],
    domains: [
      { n: '系统与账号', lv: 'ticket' },
      { n: '机构名录与职责', lv: 'public' },
      { n: '国家制度与律令', lv: 'public' },
      { n: '专题与公报', lv: 'public' },
      { n: '统计与数据', lv: 'public' },
      { n: '地方区划与地方政府', lv: 'public' },
      { n: '户籍与民政', lv: 'none' },
      { n: '人事与干部档案', lv: 'none' },
      { n: '财政与审计', lv: 'none' },
      { n: '外事与出入境', lv: 'none' },
      { n: '军事与国防', lv: 'none' },
      { n: '机要文书', lv: 'none' },
    ],
  },
};

const ALL_OPS = [
  { key: '阅', title: '查阅', desc: '查阅正文，不含下载、打印与导出' },
  { key: '录', title: '录入', desc: '提交表单、起草或录入经办内容' },
  { key: '校', title: '校核', desc: '对草稿进行复核与退回修改' },
  { key: '签', title: '签发', desc: '对经核准文件进行电子签发' },
  { key: '发', title: '发布', desc: '向公众或指定栏目正式发布' },
  { key: '封', title: '封存', desc: '归档锁定或临时封存记录' },
  { key: '稽', title: '稽核', desc: '调阅审计日志与合规核查' },
  { key: '授', title: '授权', desc: '依核准工单配置账号与凭证' },
];

const DOMAIN_META = {
  public: { label: '公开可阅', tone: 'action' },
  internal: { label: '经办可阅', tone: 'gold' },
  self: { label: '本人可办', tone: 'brand' },
  ticket: { label: '依工单', tone: 'slate' },
  none: { label: '无权', tone: 'none' },
};

const INITIAL_MESSAGES = [
  {
    id: 'm1',
    t: '实名投书回执已生成',
    p: '投书编号 TS-2026-0431 已受理，回执可在「概览 · 待处理事项」中查看。经办机关：内务部民政司。',
    time: '11-26 10:22',
    kind: '事务',
    unread: true,
  },
  {
    id: 'm2',
    t: '账号安全提示：异地登录已拒绝',
    p: '11-18 02:07 有一次来自境外地址的登录尝试，已按规则限速并拒绝。如非本人操作，请检查设备与密码。',
    time: '11-18 02:09',
    kind: '系统',
    unread: true,
  },
  {
    id: 'm3',
    t: '第 47 期国家公报已公开',
    p: '您订阅的「国家公报」栏目有新一期发布，可在专题与公报中查阅已签发版本。',
    time: '11-24 16:00',
    kind: '事务',
    unread: false,
  },
  {
    id: 'm4',
    t: '年度信息核对提醒',
    p: '户籍摘要信息每年需本人确认一次，请在 12 月 31 日前完成核对，逾期账号将转为待审核。',
    time: '11-20 09:00',
    kind: '系统',
    unread: true,
  },
  {
    id: 'm5',
    t: '收藏内容已更新',
    p: '您收藏的「地方机构编制通则」已发布 2026 年修订版，原版本继续保留供查阅。',
    time: '11-15 14:31',
    kind: '事务',
    unread: false,
  },
];

const INITIAL_FAVS = [
  { id: 'f1', k: '机构名录', t: '中央政府委员会 · 主要职责', p: '中枢 · 最高机关。含下属机构、平级关系与职责说明。', d: '添加于 11-27', visits: 6, tone: 'action' },
  { id: 'f2', k: '国家制度', t: '地方机构编制通则（2026 修订）', p: '已颁布版本，附修订说明与旧版对照。', d: '添加于 11-26', visits: 3, tone: 'action' },
  { id: 'f3', k: '专题公报', t: '第 47 期国家公报', p: '宣传部签发 · 公开版本。含任免、机构调整与律令公布。', d: '添加于 11-24', visits: 2, tone: 'gold' },
  { id: 'f4', k: '地方区划', t: '天京市 · 辖区与机关', p: '首都辖区名录，含市、县两级机关与驻地。', d: '添加于 11-19', visits: 9, tone: 'action' },
];

const INITIAL_RECENTS = [
  { id: 'r1', t: '中央政府委员会 · 主要职责', m: '机构名录 / 中枢', time: '11-27 21:20' },
  { id: 'r2', t: '《地方机构编制通则》公开版本', m: '国家制度与律令 / 已颁布', time: '11-26 09:42' },
  { id: 'r3', t: '第 47 期国家公报', m: '专题与公报 / 已签发', time: '11-24 16:05' },
];

const INITIAL_DEVICES = [
  { id: 'd1', kind: 'desktop', name: 'Windows · Edge', meta: '天京市 · 当前设备 · 2026-11-27 21:14', current: true },
  { id: 'd2', kind: 'mobile', name: '手机 · 门户应用', meta: '天京市 · 2026-11-21 08:36', current: false },
];

const LOGIN_LOGS = [
  { id: 'l1', t: '密码登录', m: 'Windows · Edge · 天京市', status: 'ok', label: '成功', time: '11-27 21:14' },
  { id: 'l2', t: '短信验证登录', m: '手机 · 门户应用 · 天京市', status: 'ok', label: '成功', time: '11-21 08:36' },
  { id: 'l3', t: '密码登录', m: '未知设备 · 境外地址', status: 'danger', label: '已拒绝 · 已限速', time: '11-18 02:07' },
];

const TABS = [
  { id: 'overview', label: '概览', icon: LayoutGrid },
  { id: 'profile', label: '个人资料', icon: User },
  { id: 'security', label: '账号安全', icon: ShieldCheck },
  { id: 'permission', label: '访问权限', icon: KeyRound },
  { id: 'message', label: '消息通知', icon: Bell },
  { id: 'favorite', label: '收藏内容', icon: Bookmark },
];

/* ============================================================================
   3. 辅助组件：平滑计数、丝滑切换开关、语义胶囊标签
   ============================================================================ */
function AnimatedNumber({ value }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;
    const duration = 360;
    const t0 = performance.now();
    let raf = 0;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
      else prevRef.current = end;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span>{display}</span>;
}

function StatusPill({ tone = 'neutral', children, className = '' }) {
  // 全程禁用绿/青色（HSL 70°–180°），状态语义采用主题 action 蓝 / brand 墨 / accent 琥珀金 / 绯红
  const styles = {
    action: {
      background: 'var(--p-soft)',
      color: 'var(--p-action)',
      borderColor: 'color-mix(in srgb, var(--p-action) 22%, transparent)',
    },
    brand: {
      background: 'color-mix(in srgb, var(--p-brand) 10%, transparent)',
      color: 'var(--p-brand)',
      borderColor: 'color-mix(in srgb, var(--p-brand) 20%, transparent)',
    },
    gold: {
      background: 'rgba(168, 138, 83, 0.13)',
      color: '#8C6B2F',
      borderColor: 'rgba(168, 138, 83, 0.32)',
    },
    danger: {
      background: 'rgba(197, 48, 48, 0.09)',
      color: '#B91C1C',
      borderColor: 'rgba(197, 48, 48, 0.24)',
    },
    slate: {
      background: 'var(--p-paper)',
      color: 'var(--p-muted)',
      borderColor: 'var(--p-line)',
    },
    none: {
      background: 'transparent',
      color: 'var(--p-muted)',
      borderColor: 'var(--p-line)',
      opacity: 0.55,
    },
    neutral: {
      background: 'var(--p-paper)',
      color: 'var(--p-ink)',
      borderColor: 'var(--p-line)',
    },
  };
  const s = styles[tone] || styles.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap transition-all duration-200 ${className}`}
      style={s}
    >
      {children}
    </span>
  );
}

function SecurityRing({ score }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - score / 100);
  const level = score >= 90 ? '优秀' : score >= 75 ? '良好' : '需加固';
  return (
    <div className="relative flex items-center justify-center w-20 h-20 shrink-0">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--p-line)" strokeWidth="6" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="var(--p-action)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1), stroke 300ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold tracking-tight" style={{ color: 'var(--p-ink)' }}>
          <AnimatedNumber value={score} />
        </span>
        <span className="text-[10px] font-medium" style={{ color: 'var(--p-muted)' }}>
          {level}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
   4. 主应用
   ============================================================================ */
function createProfile(name = ROLES.citizen.person, account = null) {
  return {
    name,
    nick: '',
    gender: '女',
    birth: '1996-04-12',
    region: account?.identity?.region || '天京市',
    org: '',
    phone: account?.phone
      ? account.phone.slice(0, 3) + '****' + account.phone.slice(-4)
      : '138****6620',
    mail: account?.demo ? 'shen.yanqing@th.example' : '',
    addr: '',
  };
}

function pendingMessages(identityStatus, receipt) {
  return [
    {
      id: 'pm1',
      t: '账号登记已受理',
      p: `账号当前处于待审核状态，仅可查阅公开内容。审核回执：${receipt || '待生成'}。`,
      time: '刚刚',
      kind: '系统',
      unread: true,
    },
    identityStatus === '待审核'
      ? {
          id: 'pm2',
          t: '实名信息审核中',
          p: '身份核验材料已提交内务部复核。审核结果生成前，账号保持待审核状态，不签发业务访问凭证。',
          time: '刚刚',
          kind: '事务',
          unread: true,
        }
      : {
          id: 'pm2',
          t: '请补充身份核验材料',
          p: '请前往「个人资料 · 实名身份核验」填写姓名、身份核验号或户籍编号及所属辖区。',
          time: '刚刚',
          kind: '事务',
          unread: true,
        },
  ];
}

export default function App({
  session,
  initialTab = 'overview',
  onRoleSwitch,
  onIdentitySubmit,
  onSaveProfile,
  onLogout,
  onReset,
}) {
  const [accountSession, setAccountSession] = useState(() => ({ ...session }));
  const pendingMode = accountSession?.state === '待核' || accountSession?.state === '待审核';
  const identityStatus = accountSession?.identityStatus || (pendingMode ? '未提交' : '已通过');
  const [roleKey, setRoleKey] = useState(() => accountSession?.roleKey || 'citizen');
  const [accountNo, setAccountNo] = useState(() => accountSession?.no || ROLES.citizen.no);
  const [signedIn, setSignedIn] = useState(() => Boolean(accountSession));
  const [activeTab, setActiveTab] = useState(() => TABS.some((tab) => tab.id === initialTab) ? initialTab : 'overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 动态业务状态
  const [todosByRole, setTodosByRole] = useState(() => ({
    citizen: ROLES.citizen.todos,
    clerk: ROLES.clerk.todos,
    admin: ROLES.admin.todos,
  }));
  const [recents, setRecents] = useState(INITIAL_RECENTS);
  const [messages, setMessages] = useState(() =>
    pendingMode
      ? pendingMessages(identityStatus, accountSession?.identityReceipt)
      : INITIAL_MESSAGES
  );
  const [msgFilter, setMsgFilter] = useState('all');
  const [msgQuery, setMsgQuery] = useState('');
  const [expandedMsgId, setExpandedMsgId] = useState('m1');

  const [favs, setFavs] = useState(INITIAL_FAVS);
  const [favCategory, setFavCategory] = useState('全部');
  const [favQuery, setFavQuery] = useState('');

  const [twoFA, setTwoFA] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [devices, setDevices] = useState(INITIAL_DEVICES);
  const [logFilter, setLogFilter] = useState('all');
  const [domainFilter, setDomainFilter] = useState('all');

  // 个人资料表单
  const [profile, setProfile] = useState(() => createProfile(accountSession?.person, accountSession));
  const [savedProfile, setSavedProfile] = useState(() => createProfile(accountSession?.person, accountSession));
  const [identityForm, setIdentityForm] = useState(() => ({
    name: accountSession?.identity?.name || accountSession?.person || '',
    idNo: accountSession?.identity?.idNo || '',
    region: accountSession?.identity?.region || '天京市',
  }));

  // 弹窗与提示
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ oldPwd: '', newPwd: '', confirmPwd: '', show: false });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authForm, setAuthForm] = useState({ scope: '本机构', duration: '90 天', reason: '' });
  const [clockStr, setClockStr] = useState('');

  const role = {
    ...(ROLES[roleKey] || ROLES.citizen),
    person: savedProfile.name || accountSession?.person || ROLES.citizen.person,
    no: accountNo,
    acts: pendingMode ? [] : (ROLES[roleKey] || ROLES.citizen).acts,
    domains: pendingMode
      ? (ROLES[roleKey] || ROLES.citizen).domains.map((domain) =>
          domain.lv === 'public' ? domain : { ...domain, lv: 'none' }
        )
      : (ROLES[roleKey] || ROLES.citizen).domains,
    cred: pendingMode ? '未签发' : (ROLES[roleKey] || ROLES.citizen).cred,
    credName: pendingMode ? '待身份核验' : (ROLES[roleKey] || ROLES.citizen).credName,
    sec: pendingMode ? '仅公开内容' : (ROLES[roleKey] || ROLES.citizen).sec,
    scope: pendingMode ? '公开栏目' : (ROLES[roleKey] || ROLES.citizen).scope,
    duty: pendingMode
      ? '账号已完成登记，身份核验经有权机关审核通过前，仅可查阅公开内容与本人已提交事项。'
      : (ROLES[roleKey] || ROLES.citizen).duty,
  };
  const identityLabel = identityStatus === '已通过'
    ? '已通过'
    : identityStatus === '待审核'
      ? '审核中'
      : '未提交';
  const identityVerificationText = identityStatus === '已通过'
    ? accountSession?.identity?.submittedAt
      ? `已通过 · ${new Date(accountSession.identity.submittedAt).toLocaleDateString('zh-CN')}`
      : '已核验 · 2026-03-02'
    : identityStatus === '待审核'
      ? `审核中 · ${accountSession?.identityReceipt || '回执待生成'}`
      : '未提交';

  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2800);
  };

  // 实时时钟
  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      setClockStr(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
    };
    updateClock();
    const id = setInterval(updateClock, 15000);
    return () => clearInterval(id);
  }, []);

  // 切换角色时同步姓名
  const handleRoleSwitch = (nextKey) => {
    if (!accountSession?.demo || nextKey === roleKey) return;
    setRoleKey(nextKey);
    const nextRole = ROLES[nextKey];
    setAccountNo(nextRole.no);
    onRoleSwitch?.(nextKey);
    setProfile((prev) => ({ ...prev, name: nextRole.person }));
    setSavedProfile((prev) => ({ ...prev, name: nextRole.person }));
    showToast(`已切换至「${nextRole.code} · ${nextRole.name}」演示视图`);
  };

  // 安全分动态计算
  const securityScore = useMemo(() => {
    let s = 78;
    if (twoFA) s += 14;
    if (emailVerified) s += 6;
    if (devices.length === 1) s += 2;
    return Math.min(100, s);
  }, [twoFA, emailVerified, devices.length]);

  const unreadCount = useMemo(
    () => messages.filter((m) => m.unread).length,
    [messages]
  );

  const currentTodos = useMemo(() => {
    if (pendingMode) {
      return [identityStatus === '待审核'
        ? {
            id: 'p2',
            t: '实名信息审核中',
            m: `内务部复核 · 回执 ${accountSession?.identityReceipt || '待生成'}`,
            time: '审核中',
            kind: '复核',
            done: false,
          }
        : {
            id: 'p1',
            t: '补充身份核验材料',
            m: '内务部 · 提交户籍或领事登记核验材料',
            time: '今日',
            kind: '核验',
            done: false,
          }];
    }
    return todosByRole[roleKey] || [];
  }, [pendingMode, identityStatus, accountSession?.identityReceipt, todosByRole, roleKey]);

  const activeTodoCount = useMemo(
    () => currentTodos.filter((t) => !t.done).length,
    [currentTodos]
  );

  const overviewStats = useMemo(() => {
    if (pendingMode) {
      return [
        { k: '待处理事项', v: 1, u: '件', sub: identityStatus === '待审核' ? '实名材料审核中' : '需补充身份核验材料' },
        { k: '未读消息', v: unreadCount, u: '条', sub: '待审核账号仅显示公开内容' },
        { k: '收藏条目', v: 0, u: '项', sub: '审核通过后恢复' },
        { k: '本月访问', v: 0, u: '次', sub: '待审核期间不累计' },
      ];
    }
    const base = role.stats.map((x, idx) => {
      let val = x.v;
      if (idx === 0) val = activeTodoCount;
      if (x.k === '未读消息') val = unreadCount;
      if (x.k === '收藏条目') val = favs.length;
      return { ...x, v: val, sub: '按当前账户类别实时汇总' };
    });
    return base;
  }, [pendingMode, identityStatus, role, activeTodoCount, unreadCount, favs.length]);

  const toggleTodoDone = (id) => {
    if (pendingMode) {
      if (identityStatus === '未提交') navigateTab('profile');
      else showToast('实名信息审核中，复核完成后账号状态将自动更新');
      return;
    }
    setTodosByRole((prev) => ({
      ...prev,
      [roleKey]: prev[roleKey].map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      ),
    }));
  };

  const handleCopyNo = () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(role.no);
      } else {
        const ta = document.createElement('textarea');
        ta.value = role.no;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {}
    showToast(`已复制账号编号 ${role.no}`);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!profile.name.trim()) {
      showToast('姓名不能为空');
      return;
    }
    setSavedProfile({ ...profile });
    onSaveProfile?.(profile.name.trim());
    setAccountSession((prev) => ({ ...prev, person: profile.name.trim(), at: Date.now() }));
    showToast('个人资料已保存至本机账号记录');
  };

  const handleIdentitySubmit = (e) => {
    e.preventDefault();
    if (!onIdentitySubmit) {
      showToast('身份核验服务暂不可用，请稍后重试');
      return;
    }
    const result = onIdentitySubmit(identityForm);
    if (!result?.ok) {
      showToast(result?.message || '实名信息提交失败');
      return;
    }
    if (result.session) setAccountSession(result.session);
    setProfile((prev) => ({ ...prev, name: identityForm.name.trim(), region: identityForm.region.trim() }));
    setSavedProfile((prev) => ({ ...prev, name: identityForm.name.trim(), region: identityForm.region.trim() }));
    setMessages(pendingMessages('待审核', result.session?.identityReceipt));
    showToast(result.message);
  };

  const isProfileDirty = JSON.stringify(profile) !== JSON.stringify(savedProfile);

  const handleResetDemo = () => {
    setRoleKey('citizen');
    setAccountNo(ROLES.citizen.no);
    setTwoFA(false);
    setEmailVerified(false);
    setDevices(INITIAL_DEVICES);
    setMessages(INITIAL_MESSAGES);
    setFavs(INITIAL_FAVS);
    setRecents(INITIAL_RECENTS);
    setTodosByRole({
      citizen: ROLES.citizen.todos,
      clerk: ROLES.clerk.todos,
      admin: ROLES.admin.todos,
    });
    const initProf = createProfile(ROLES.citizen.person);
    setProfile(initProf);
    setSavedProfile(initProf);
    setMessages(INITIAL_MESSAGES);
    showToast('已重置本机演示数据');
    onReset?.();
  };

  const pwdStrength = useMemo(() => {
    const v = pwdForm.newPwd;
    let sc = 0;
    if (v.length >= 8) sc++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) sc++;
    if (/\d/.test(v)) sc++;
    if (/[^A-Za-z0-9]/.test(v)) sc++;
    return sc;
  }, [pwdForm.newPwd]);

  const handlePwdSubmit = (e) => {
    e.preventDefault();
    if (!pwdForm.oldPwd || pwdForm.newPwd.length < 8) {
      showToast('请输入原密码并设置至少 8 位新密码');
      return;
    }
    if (pwdForm.newPwd !== pwdForm.confirmPwd) {
      showToast('两次输入的新密码不一致');
      return;
    }
    setPwdModalOpen(false);
    setPwdForm({ oldPwd: '', newPwd: '', confirmPwd: '', show: false });
    showToast('登录密码已更新，建议同步核对在线设备');
  };

  const handleAuthRequestSubmit = (e) => {
    e.preventDefault();
    if (pendingMode) {
      showToast('实名信息审核通过后方可申请变更授权');
      return;
    }
    if (!authForm.reason.trim()) {
      showToast('请简要写明变更目的与业务依据');
      return;
    }
    const newTodo = {
      id: 'req-' + Date.now(),
      t: `授权变更申请：${authForm.scope}（${authForm.duration}）`,
      m: `待资源主管方核准 · 依据：${authForm.reason.trim().slice(0, 26)}`,
      time: '刚刚',
      kind: '申请',
      done: false,
    };
    setTodosByRole((prev) => ({
      ...prev,
      [roleKey]: [newTodo, ...(prev[roleKey] || [])],
    }));
    setAuthModalOpen(false);
    setAuthForm({ scope: '本机构', duration: '90 天', reason: '' });
    showToast('授权变更申请已提交并同步至待处理事项');
  };

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (msgFilter === 'unread' && !m.unread) return false;
      if ((msgFilter === '事务' || msgFilter === '系统') && m.kind !== msgFilter) return false;
      if (msgQuery.trim() && !`${m.t} ${m.p}`.toLowerCase().includes(msgQuery.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [messages, msgFilter, msgQuery]);

  const filteredFavs = useMemo(() => {
    return favs.filter((f) => {
      if (favCategory !== '全部' && f.k !== favCategory) return false;
      if (favQuery.trim() && !`${f.t} ${f.p} ${f.k}`.toLowerCase().includes(favQuery.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [favs, favCategory, favQuery]);

  const filteredDomains = useMemo(() => {
    if (domainFilter === 'all') return role.domains;
    return role.domains.filter((d) => d.lv === domainFilter);
  }, [role.domains, domainFilter]);

  const themeVars = {
    '--p-brand': 'var(--brand)',
    '--p-action': 'var(--action)',
    '--p-accent': 'var(--accent)',
    '--p-paper': 'var(--paper)',
    '--p-surface': 'var(--surface)',
    '--p-ink': 'var(--ink)',
    '--p-muted': 'var(--muted)',
    '--p-line': 'var(--line)',
    '--p-soft': 'var(--soft)',
    '--p-hero': 'var(--hero)',
    '--p-hero-ink': 'var(--hero-ink)',
    '--p-hero-muted': 'var(--hero-muted)',
    '--p-on-brand': 'var(--on-brand)',
  };

  const isGraphite = document.documentElement.dataset.theme === '05-graphite';
  const radiusCard = isGraphite ? 'rounded-xl' : 'rounded-2xl';
  const navigateTab = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    const hash = tabId === 'overview' ? '#/account' : `#/account/${tabId}`;
    if (window.location.hash !== hash) window.location.hash = hash;
  };

  return (
    <div
      style={themeVars}
      className="th-account-root min-h-screen w-full transition-colors duration-300 ease-out selection:bg-blue-500/20"
    >
      <style>{`
        .th-root {
          background-color: var(--p-paper);
          color: var(--p-ink);
          font-family: Inter, "HarmonyOS Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
        }
        @keyframes thFadeSlide {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes thToastIn {
          from { opacity: 0; transform: translate(-50%, 14px) scale(0.96); }
          to { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        @keyframes thModalIn {
          from { opacity: 0; transform: translateY(12px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .th-panel-enter {
          animation: thFadeSlide 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .th-stagger-1 { animation: thFadeSlide 340ms cubic-bezier(0.22, 1, 0.36, 1) 30ms both; }
        .th-stagger-2 { animation: thFadeSlide 360ms cubic-bezier(0.22, 1, 0.36, 1) 70ms both; }
        .th-stagger-3 { animation: thFadeSlide 380ms cubic-bezier(0.22, 1, 0.36, 1) 110ms both; }
        .th-card {
          background: var(--p-surface);
          border: 1px solid var(--p-line);
          box-shadow: 0 1px 2px rgba(17, 19, 24, 0.03);
          transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms ease, background-color 280ms ease;
        }
        .th-card-hover:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 26px -10px rgba(17, 19, 24, 0.10);
          border-color: color-mix(in srgb, var(--p-action) 32%, var(--p-line));
        }
        .th-btn-primary {
          background: var(--p-brand);
          color: var(--p-on-brand);
          transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, box-shadow 200ms ease, background-color 220ms ease;
        }
        .th-btn-primary:hover {
          opacity: 0.92;
          transform: translateY(-1px);
          box-shadow: 0 6px 18px -6px color-mix(in srgb, var(--p-brand) 48%, transparent);
        }
        .th-btn-primary:active { transform: translateY(0) scale(0.985); }
        .th-btn-ghost {
          background: var(--p-surface);
          color: var(--p-ink);
          border: 1px solid var(--p-line);
          transition: all 180ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .th-btn-ghost:hover {
          border-color: color-mix(in srgb, var(--p-action) 42%, var(--p-line));
          background: var(--p-soft);
          color: var(--p-action);
        }
        .th-input {
          background: var(--p-surface);
          color: var(--p-ink);
          border: 1px solid var(--p-line);
          transition: border-color 180ms ease, box-shadow 180ms ease, background-color 240ms ease;
        }
        .th-input:focus {
          outline: none;
          border-color: var(--p-action);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--p-action) 14%, transparent);
        }
        .th-input:disabled {
          background: var(--p-paper);
          color: var(--p-muted);
          cursor: not-allowed;
        }
        .th-toast {
          animation: thToastIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .th-modal {
          animation: thModalIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div className="th-root min-h-screen flex flex-col">
        {/* ================= 顶部极简门户栏 ================= */}
        <header
          className="sticky top-0 z-30 backdrop-blur-md border-b transition-colors duration-300"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--p-surface) 88%, transparent)',
            borderColor: 'var(--p-line)',
          }}
        >
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            {/* 左侧品牌与面包屑 */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden p-2 rounded-lg border transition-colors"
                style={{ borderColor: 'var(--p-line)', color: 'var(--p-ink)' }}
                aria-label="展开导航菜单"
                data-acct-menu
                aria-expanded={mobileMenuOpen}
              >
                <Menu className="w-4 h-4" />
              </button>
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 shadow-sm"
                style={{ backgroundColor: 'var(--p-brand)', color: 'var(--p-on-brand)' }}
              >
                天
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold tracking-wider text-sm sm:text-base truncate" style={{ color: 'var(--p-ink)' }}>
                    天华帝国 · 国家综合门户
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 hidden sm:block" style={{ color: 'var(--p-muted)' }} />
                  <span className="text-xs sm:text-sm font-medium hidden sm:inline" style={{ color: 'var(--p-action)' }}>
                    个人中心
                  </span>
                </div>
                <div className="text-[11px] flex items-center gap-2" style={{ color: 'var(--p-muted)' }}>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> 天京市 · 晴 12°C
                  </span>
                  {clockStr && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {clockStr}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* ================= 未登录门禁态 ================= */}
        {!signedIn ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className={`th-card th-panel-enter max-w-md w-full p-8 text-center ${radiusCard}`}>
              <div
                className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-5"
                style={{ backgroundColor: 'var(--p-soft)', color: 'var(--p-action)' }}
              >
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight mb-2" style={{ color: 'var(--p-ink)' }}>
                您已退出个人中心会话
              </h2>
              <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--p-muted)' }}>
                为保护您的身份凭证与办理记录，退出后已清除当前视图会话。点击下方即可快速重新进入演示个人中心。
              </p>
              <button
                type="button"
                onClick={() => {
                  setSignedIn(true);
                  showToast(`欢迎回来，${savedProfile.name}`);
                }}
                className="th-btn-primary w-full py-2.5 px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" /> 重新登录（{role.code} · {savedProfile.name}）
              </button>
            </div>
          </div>
        ) : (
          /* ================= 主工作区：左侧固定身份导航栏 + 右侧现代 Bento 内容区 ================= */
          <div className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
            {/* 待审核醒目横幅 */}
            {pendingMode && (
              <div
                className={`th-panel-enter mb-6 px-4 py-3.5 ${radiusCard} border flex items-start gap-3`}
                style={{
                  backgroundColor: 'rgba(168, 138, 83, 0.10)',
                  borderColor: 'rgba(168, 138, 83, 0.35)',
                }}
              >
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#8C6B2F' }} />
                <div className="text-sm leading-relaxed" style={{ color: 'var(--p-ink)' }}>
                  <span className="font-semibold" style={{ color: '#8C6B2F' }}>
                    账号待审核：
                  </span>
                  {identityStatus === '待审核'
                    ? `实名信息已提交内务部复核，回执 ${accountSession?.identityReceipt || '待生成'}。审核结果生成前仅可查阅公开内容与本人已提交事项，不签发业务访问凭证。`
                    : '账号登记后须完成实名身份核验并经有权机关审核。当前仅可查阅公开内容与本人已提交事项，不签发业务访问凭证。'}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[292px_minmax(0,1fr)] gap-6 items-start">
              {/* ---------- 左侧身份卡片与主导航 ---------- */}
              <aside className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:block lg:sticky lg:top-24 space-y-4`}>
                {/* 数字身份凭证卡 */}
                <div
                  className={`relative overflow-hidden p-5 ${radiusCard} border transition-all duration-300`}
                  style={{
                    backgroundColor: 'var(--p-brand)',
                    borderColor: 'color-mix(in srgb, var(--p-brand) 85%, white)',
                    color: 'var(--p-on-brand)',
                    boxShadow: '0 14px 32px -16px color-mix(in srgb, var(--p-brand) 55%, transparent)',
                  }}
                >
                  {/* 极简几何纹理背景 */}
                  <div
                    className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full opacity-15"
                    style={{ background: 'radial-gradient(circle, var(--p-action), transparent 70%)' }}
                  />
                  <div className="relative flex items-center gap-3.5">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-bold shrink-0 border"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.12)',
                        borderColor: 'rgba(255,255,255,0.22)',
                      }}
                    >
                      {(savedProfile.name || '?').slice(0, 1)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold truncate">{savedProfile.name}</h2>
                        <span
                          className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                          style={{
                            backgroundColor: pendingMode ? 'rgba(234, 179, 8, 0.25)' : 'rgba(255,255,255,0.16)',
                            color: pendingMode ? '#FEF08A' : '#FFFFFF',
                          }}
                        >
                          {pendingMode ? '待审核' : '正常'}
                        </span>
                      </div>
                      <button
                        type="button"
                        data-account-no
                        aria-label={`复制账号编号 ${role.no}`}
                        onClick={handleCopyNo}
                        className="mt-1 inline-flex items-center gap-1 text-xs opacity-90 hover:opacity-100 transition-opacity cursor-pointer"
                        title="点击复制账号编号"
                        style={{
                          appearance: 'none',
                          background: 'transparent',
                          border: 0,
                          boxShadow: 'none',
                          color: 'inherit',
                          padding: 0,
                          minHeight: 0,
                          lineHeight: '1rem',
                        }}
                      >
                        <span className="font-mono tracking-wide">{role.no}</span>
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div
                    className="relative mt-4 pt-3.5 border-t flex items-center justify-between text-xs"
                    style={{ borderColor: 'rgba(255,255,255,0.14)' }}
                  >
                    <div>
                      <div className="opacity-65 text-[11px]">{pendingMode ? '申请类别' : '账户类别'}</div>
                      <div className="font-medium mt-0.5">
                        {role.code} · {role.name}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="opacity-65 text-[11px]">访问凭证</div>
                      <div className={`mt-0.5 ${pendingMode ? 'text-xs' : 'font-mono font-semibold'}`}>{role.cred}</div>
                    </div>
                  </div>
                </div>

                {/* 角色上下文快速切换 */}
                {accountSession?.demo && (
                <div className={`th-card p-3.5 ${radiusCard}`}>
                  <div className="flex items-center justify-between mb-2 px-1">
                    <span className="text-[11px] font-medium tracking-wide" style={{ color: 'var(--p-muted)' }}>
                      演示环境 · 切换账户类别
                    </span>
                    <span className="text-[11px] font-mono" style={{ color: 'var(--p-action)' }}>
                      {role.code}
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-3 gap-1 p-1 rounded-xl"
                    style={{ backgroundColor: 'var(--p-paper)' }}
                    role="group"
                    aria-label="切换演示账户类别"
                  >
                    {Object.values(ROLES).map((r) => {
                      const active = r.key === roleKey;
                      return (
                        <button
                          key={r.key}
                          type="button"
                          data-role-switch={r.key}
                          aria-pressed={active}
                          onClick={() => handleRoleSwitch(r.key)}
                          className="py-1.5 px-2 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--p-surface)' : 'transparent',
                            color: active ? 'var(--p-ink)' : 'var(--p-muted)',
                            boxShadow: active ? '0 1px 4px rgba(17,19,24,0.08)' : 'none',
                          }}
                        >
                          {r.short}
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                {/* 侧边导航菜单 */}
                <nav className={`th-card p-2 ${radiusCard}`} aria-label="个人中心导航">
                  <div className="space-y-1">
                    {TABS.map((t) => {
                      const Icon = t.icon;
                      const active = activeTab === t.id;
                      const badge =
                        t.id === 'message' && unreadCount > 0
                          ? unreadCount
                          : t.id === 'favorite' && !pendingMode
                          ? favs.length
                          : null;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          data-acct-tab={t.id}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => {
                            navigateTab(t.id);
                          }}
                          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer group"
                          style={{
                            backgroundColor: active ? 'var(--p-soft)' : 'transparent',
                            color: active ? 'var(--p-action)' : 'var(--p-ink)',
                          }}
                        >
                          <span className="flex items-center gap-3">
                            <Icon
                              className="w-4 h-4 transition-transform duration-200 group-hover:scale-110"
                              style={{ color: active ? 'var(--p-action)' : 'var(--p-muted)' }}
                            />
                            <span>{t.label}</span>
                          </span>
                          {badge !== null && (
                            <span
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-full transition-colors"
                              style={{
                                backgroundColor: active ? 'var(--p-action)' : 'var(--p-paper)',
                                color: active ? '#FFFFFF' : 'var(--p-muted)',
                              }}
                            >
                              {badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </nav>

                {/* 底部演示控制 */}
                <div className="px-2 pt-1 flex items-center justify-between text-xs" style={{ color: 'var(--p-muted)' }}>
                  <button
                    type="button"
                    data-acct-logout
                    onClick={() => onLogout ? onLogout() : setSignedIn(false)}
                    className="inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> 退出登录
                  </button>
                  <button
                    type="button"
                    data-acct-reset
                    onClick={handleResetDemo}
                    className="inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 重置本机数据
                  </button>
                </div>
              </aside>

              {/* ---------- 右侧主内容画布 ---------- */}
              <section key={`${activeTab}-${roleKey}-${pendingMode}-${identityStatus}`} className="min-w-0 space-y-6 th-panel-enter">
                {/* ==================== TAB 1: 概览 ==================== */}
                {activeTab === 'overview' && (
                  <>
                    {/* 顶部欢迎头 */}
                    <div
                      className={`p-6 ${radiusCard} border flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
                      style={{
                        backgroundColor: 'var(--p-hero)',
                        borderColor: 'var(--p-line)',
                      }}
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span
                            className="text-[11px] font-semibold tracking-widest uppercase"
                            style={{ color: 'var(--p-action)' }}
                          >
                            PORTAL ACCOUNT · 个人中心
                          </span>
                          <StatusPill tone={accountSession?.demo ? 'slate' : pendingMode ? 'gold' : 'action'}>
                            {accountSession?.demo ? '静态演示 · 本机数据' : `实名核验 · ${identityLabel}`}
                          </StatusPill>
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--p-hero-ink)' }}>
                          {savedProfile.name}，您好
                        </h1>
                        <p className="text-sm mt-1" style={{ color: 'var(--p-hero-muted)' }}>
                          {role.code} · {role.name} · 凭证 {role.cred}（{role.credName}）· 密级上限 {role.sec}
                        </p>
                      </div>
                      <div className="text-xs sm:text-right shrink-0" style={{ color: 'var(--p-hero-muted)' }}>
                        <div className="font-medium" style={{ color: 'var(--p-hero-ink)' }}>
                          {pendingMode ? '首次登录 · 本机' : '最近登录 2026-11-27 21:14'}
                        </div>
                        <div className="mt-0.5">登录地点：天京市 · Windows Edge</div>
                      </div>
                    </div>

                    {/* 4 枚丝滑动态指标卡 */}
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 th-stagger-1">
                      {overviewStats.map((st, idx) => (
                        <div
                          key={st.k}
                          className={`th-card th-card-hover p-4 sm:p-5 ${radiusCard} relative overflow-hidden`}
                        >
                          {idx === 0 && (
                            <div
                              className="absolute top-0 left-0 right-0 h-0.5"
                              style={{ backgroundColor: 'var(--p-action)' }}
                            />
                          )}
                          <div className="text-xs font-medium" style={{ color: 'var(--p-muted)' }}>
                            {st.k}
                          </div>
                          <div className="mt-2 flex items-baseline gap-1">
                            <span
                              className="text-3xl font-bold tracking-tight"
                              style={{ color: idx === 0 ? 'var(--p-action)' : 'var(--p-ink)' }}
                            >
                              <AnimatedNumber value={st.v} />
                            </span>
                            <span className="text-xs font-medium" style={{ color: 'var(--p-muted)' }}>
                              {st.u}
                            </span>
                          </div>
                          <div className="mt-2 text-[11px] truncate" style={{ color: 'var(--p-muted)' }}>
                            {st.sub}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Bento 双栏主体 */}
                    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-6 th-stagger-2">
                      {/* 左栏：待处理 + 最近访问 */}
                      <div className="space-y-6">
                        <div className={`th-card ${radiusCard} overflow-hidden`}>
                          <div
                            className="px-5 py-4 border-b flex items-center justify-between gap-3"
                            style={{ borderColor: 'var(--p-line)' }}
                          >
                            <div>
                              <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                待处理事项
                              </h3>
                              <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                点击条目可标记已办结，逾期未处理将同步推送至消息栏。
                              </p>
                            </div>
                            <StatusPill tone="action">{activeTodoCount} 项待办</StatusPill>
                          </div>
                          <div data-todo-list>
                            {currentTodos.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                data-todo-item
                                aria-pressed={item.done}
                                onClick={() => toggleTodoDone(item.id)}
                                className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <span
                                    className="mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all duration-200"
                                    style={{
                                      backgroundColor: item.done ? 'var(--p-action)' : 'transparent',
                                      borderColor: item.done ? 'var(--p-action)' : 'var(--p-line)',
                                      color: '#FFFFFF',
                                    }}
                                  >
                                    {item.done && <Check className="w-3 h-3" />}
                                  </span>
                                  <div className="min-w-0">
                                    <div
                                      className={`text-sm font-medium transition-all ${
                                        item.done ? 'line-through opacity-50' : ''
                                      }`}
                                      style={{ color: 'var(--p-ink)' }}
                                    >
                                      {item.t}
                                    </div>
                                    <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--p-muted)' }}>
                                      {item.m}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <StatusPill tone={item.kind === '复核' || item.kind === '核验' ? 'gold' : 'slate'}>
                                    {item.kind}
                                  </StatusPill>
                                  <span className="text-xs font-mono" style={{ color: 'var(--p-muted)' }}>
                                    {item.time}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className={`th-card ${radiusCard} overflow-hidden`}>
                          <div
                            className="px-5 py-4 border-b flex items-center justify-between gap-3"
                            style={{ borderColor: 'var(--p-line)' }}
                          >
                            <div>
                              <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                最近访问
                              </h3>
                              <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                仅记录标题与时间，不留存正文；支持随时清空本机浏览记录。
                              </p>
                            </div>
                            {!pendingMode && recents.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRecents([]);
                                  showToast('已清除最近访问记录');
                                }}
                                className="text-xs font-medium hover:underline cursor-pointer"
                                style={{ color: 'var(--p-muted)' }}
                              >
                                清空记录
                              </button>
                            )}
                          </div>
                          {pendingMode || recents.length === 0 ? (
                            <div className="px-5 py-10 text-center text-sm" style={{ color: 'var(--p-muted)' }}>
                              {pendingMode ? '待审核期间暂无访问记录' : '暂无最近访问记录'}
                            </div>
                          ) : (
                            <div className="divide-y" style={{ borderColor: 'var(--p-line)' }}>
                              {recents.map((r) => (
                                <div
                                  key={r.id}
                                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-black/[0.015] transition-colors"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                      style={{ backgroundColor: 'var(--p-soft)', color: 'var(--p-action)' }}
                                    >
                                      <FileText className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-sm font-medium truncate" style={{ color: 'var(--p-ink)' }}>
                                        {r.t}
                                      </div>
                                      <div className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                        {r.m}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-xs font-mono shrink-0" style={{ color: 'var(--p-muted)' }}>
                                    {r.time}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 右栏：账号安全评分环 + 当前授权速览 */}
                      <div className="space-y-6">
                        <div className={`th-card p-5 ${radiusCard}`}>
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                              账号安全评估
                            </h3>
                            <button
                              type="button"
                              onClick={() => navigateTab('security')}
                              className="text-xs font-medium inline-flex items-center gap-1 hover:underline cursor-pointer"
                              style={{ color: 'var(--p-action)' }}
                            >
                              管理安全 <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div
                            className="p-4 rounded-xl flex items-center gap-4 mb-4"
                            style={{ backgroundColor: 'var(--p-paper)' }}
                          >
                            <SecurityRing score={securityScore} />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                {securityScore >= 90 ? '安全防护状态优秀' : '建议开启登录二次验证'}
                              </div>
                              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--p-muted)' }}>
                                {twoFA
                                  ? '已启用二次验证，登录、签发与授权变更均受强核验保护。'
                                  : '开启二次验证并验证邮箱后，账号安全评分可提升至 98 分。'}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2.5 text-sm">
                            <div className="flex items-center justify-between py-1.5">
                              <span style={{ color: 'var(--p-muted)' }}>登录二次验证</span>
                              <StatusPill tone={twoFA ? 'action' : 'danger'}>
                                {twoFA ? '已启用' : '未启用'}
                              </StatusPill>
                            </div>
                            <div
                              className="flex items-center justify-between py-1.5 border-t"
                              style={{ borderColor: 'var(--p-line)' }}
                            >
                              <span style={{ color: 'var(--p-muted)' }}>在线认证设备</span>
                              <StatusPill tone="brand">{devices.length} 台正常</StatusPill>
                            </div>
                          </div>
                        </div>

                        <div className={`th-card p-5 ${radiusCard}`}>
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                              当前授权概览
                            </h3>
                            <button
                              type="button"
                              onClick={() => navigateTab('permission')}
                              className="text-xs font-medium inline-flex items-center gap-1 hover:underline cursor-pointer"
                              style={{ color: 'var(--p-action)' }}
                            >
                              权限明细 <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <dl className="space-y-3 text-sm">
                            {[
                              ['账号状态', <StatusPill key="st" tone={pendingMode ? 'gold' : 'action'}>{pendingMode ? '待审核' : '正常'}</StatusPill>],
                              ['访问凭证', `${role.cred} · ${role.credName}`],
                              ['密级上限', role.sec],
                              ['授权范围', role.scope],
                            ].map(([k, v]) => (
                              <div
                                key={k}
                                className="flex items-center justify-between gap-3 py-1.5 border-b last:border-b-0"
                                style={{ borderColor: 'var(--p-line)' }}
                              >
                                <dt className="text-xs shrink-0" style={{ color: 'var(--p-muted)' }}>
                                  {k}
                                </dt>
                                <dd className="text-xs sm:text-sm font-medium text-right" style={{ color: 'var(--p-ink)' }}>
                                  {v}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* ==================== TAB 2: 个人资料 ==================== */}
                {activeTab === 'profile' && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--p-ink)' }}>
                          个人资料
                        </h1>
                        <p className="text-sm mt-1" style={{ color: 'var(--p-muted)' }}>
                          姓名与身份核验号以权威记录为准，变更须提交复核。
                        </p>
                      </div>
                      <StatusPill tone="gold">部分字段只读</StatusPill>
                    </div>

                    <form data-profile-form onSubmit={handleSaveProfile} className={`th-card p-6 ${radiusCard}`}>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            姓名
                          </label>
                          <input
                            type="text"
                            value={profile.name}
                            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            常用称呼 <span className="font-normal opacity-60">选填</span>
                          </label>
                          <input
                            type="text"
                            placeholder="请输入常用称呼"
                            value={profile.nick}
                            onChange={(e) => setProfile({ ...profile, nick: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            性别
                          </label>
                          <select
                            value={profile.gender}
                            onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          >
                            <option value="男">男</option>
                            <option value="女">女</option>
                            <option value="不便告知">不便告知</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            出生日期
                          </label>
                          <input
                            type="date"
                            value={profile.birth}
                            onChange={(e) => setProfile({ ...profile, birth: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            所属辖区
                          </label>
                          <input
                            type="text"
                            value={profile.region}
                            onChange={(e) => setProfile({ ...profile, region: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            所属单位 <span className="font-normal opacity-60">选填</span>
                          </label>
                          <input
                            type="text"
                            placeholder="无固定单位时可不填"
                            value={profile.org}
                            onChange={(e) => setProfile({ ...profile, org: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            手机号 <span className="font-normal opacity-60">只读</span>
                          </label>
                          <input
                            type="tel"
                            value={profile.phone}
                            disabled
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                          <p className="text-[11px] mt-1.5" style={{ color: 'var(--p-muted)' }}>
                            更换手机号需通过原认证强度复核，并注销旧会话。
                          </p>
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            电子邮箱
                          </label>
                          <input
                            type="email"
                            value={profile.mail}
                            onChange={(e) => setProfile({ ...profile, mail: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                            通讯地址 <span className="font-normal opacity-60">选填</span>
                          </label>
                          <input
                            type="text"
                            placeholder="仅用于本人事项回执寄送"
                            value={profile.addr}
                            onChange={(e) => setProfile({ ...profile, addr: e.target.value })}
                            className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                          />
                        </div>
                      </div>

                      <div
                        className="mt-6 pt-5 border-t flex items-center justify-between gap-3"
                        style={{ borderColor: 'var(--p-line)' }}
                      >
                        <span className="text-xs" style={{ color: 'var(--p-muted)' }}>
                          {isProfileDirty ? '有未保存的修改' : '当前资料已同步'}
                        </span>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setProfile({ ...savedProfile });
                              showToast('已恢复上次保存的资料');
                            }}
                            className="th-btn-ghost px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                          >
                            重置
                          </button>
                          <button
                            type="submit"
                            className="th-btn-primary px-5 py-2 rounded-xl text-xs font-medium cursor-pointer"
                          >
                            保存修改
                          </button>
                        </div>
                      </div>
                    </form>

                    {pendingMode && (
                      <div className={`th-card p-6 ${radiusCard}`} data-identity-review>
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                          <div>
                            <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                              实名身份核验
                            </h3>
                            <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                              身份材料由内务部复核；提交不会自动通过审核，也不会签发访问凭证。
                            </p>
                          </div>
                          <StatusPill tone={identityStatus === '待审核' ? 'gold' : 'danger'}>
                            {identityLabel}
                          </StatusPill>
                        </div>

                        {identityStatus === '未提交' ? (
                          <form data-identity-form onSubmit={handleIdentitySubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label htmlFor="acct-identity-name" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                                  登记姓名
                                </label>
                                <input
                                  id="acct-identity-name"
                                  data-identity-name
                                  type="text"
                                  required
                                  value={identityForm.name}
                                  onChange={(e) => setIdentityForm({ ...identityForm, name: e.target.value })}
                                  className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                                  placeholder="请输入与户籍登记一致的姓名"
                                />
                              </div>
                              <div>
                                <label htmlFor="acct-identity-id" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                                  身份核验号或户籍编号
                                </label>
                                <input
                                  id="acct-identity-id"
                                  data-identity-id
                                  type="text"
                                  required
                                  value={identityForm.idNo}
                                  onChange={(e) => setIdentityForm({ ...identityForm, idNo: e.target.value })}
                                  className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                                  placeholder="至少 8 位"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label htmlFor="acct-identity-region" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                                  所属辖区
                                </label>
                                <input
                                  id="acct-identity-region"
                                  data-identity-region
                                  type="text"
                                  required
                                  value={identityForm.region}
                                  onChange={(e) => setIdentityForm({ ...identityForm, region: e.target.value })}
                                  className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                                  placeholder="请输入户籍或领事登记辖区"
                                />
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <p className="text-[11px] max-w-xl leading-relaxed" style={{ color: 'var(--p-muted)' }}>
                                提交即表示同意为身份核验目的处理所填信息。材料仅用于本次审核，审核通过前不开放业务权限。
                              </p>
                              <button type="submit" data-identity-submit className="th-btn-primary px-5 py-2 rounded-xl text-xs font-medium cursor-pointer">
                                提交实名核验
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {[
                              ['登记姓名', accountSession?.identity?.name || savedProfile.name],
                              ['身份核验号', accountSession?.identity?.idNo || '已提交'],
                              ['所属辖区', accountSession?.identity?.region || savedProfile.region],
                              ['审核回执编号', accountSession?.identityReceipt || '待生成'],
                              ['提交时间', accountSession?.identity?.submittedAt
                                ? new Date(accountSession.identity.submittedAt).toLocaleString('zh-CN')
                                : '已提交'],
                              ['账号状态', '待审核 · 凭证未签发'],
                            ].map(([k, v]) => (
                              <div key={k} data-identity-detail={k} className="p-3.5 rounded-xl border" style={{ backgroundColor: 'var(--p-paper)', borderColor: 'var(--p-line)' }}>
                                <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>{k}</div>
                                <div className="text-sm font-semibold mt-1 break-words" style={{ color: 'var(--p-ink)' }}>{v}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 权威身份档案卡 */}
                    <div className={`th-card p-6 ${radiusCard}`}>
                      <div className="mb-4">
                        <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                          权威身份信息
                        </h3>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                          账号标识个人；身份记录国籍与居留类别，职业单独记录。
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[
                          ['账号编号', role.no],
                          ['身份类别', role.name],
                          ['身份核验', identityVerificationText],
                          ['访问凭证', `${role.cred} · ${role.credName}`],
                          ['职业状态', '在职'],
                          ['核验周期', '每年一次'],
                        ].map(([k, v]) => (
                          <div
                            key={k}
                            className="p-3.5 rounded-xl border"
                            style={{ backgroundColor: 'var(--p-paper)', borderColor: 'var(--p-line)' }}
                          >
                            <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                              {k}
                            </div>
                            <div className="text-sm font-semibold mt-1" style={{ color: 'var(--p-ink)' }}>
                              {v}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* ==================== TAB 3: 账号安全 ==================== */}
                {activeTab === 'security' && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--p-ink)' }}>
                          账号安全
                        </h1>
                        <p className="text-sm mt-1" style={{ color: 'var(--p-muted)' }}>
                          凭据变更、二次验证与设备管理。异常登录会触发限速与安全告警。
                        </p>
                      </div>
                      <div
                        className={`px-4 py-2.5 ${radiusCard} border flex items-center gap-3`}
                        style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-line)' }}
                      >
                        <div className="text-right">
                          <div className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                            当前安全评估
                          </div>
                          <div className="text-sm font-bold" style={{ color: 'var(--p-action)' }}>
                            <AnimatedNumber value={securityScore} /> 分 ·{' '}
                            {securityScore >= 90 ? '优秀' : '良好'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 登录凭据 */}
                    <div className={`th-card ${radiusCard} overflow-hidden`}>
                      <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--p-line)' }}>
                        <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                          登录凭据
                        </h3>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                          工号、证号与审批记录不能充当登录第二因子。
                        </p>
                      </div>
                      <div className="divide-y" style={{ borderColor: 'var(--p-line)' }}>
                        {/* 密码 */}
                        <div className="px-5 py-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: 'var(--p-soft)', color: 'var(--p-action)' }}
                            >
                              <Lock className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                登录密码
                              </div>
                              <div className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                上次修改 2026-08-14 · 建议每 180 天更换
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPwdModalOpen(true)}
                            className="th-btn-ghost px-3.5 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer"
                          >
                            修改密码
                          </button>
                        </div>

                        {/* 手机 */}
                        <div className="px-5 py-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: 'var(--p-soft)', color: 'var(--p-action)' }}
                            >
                              <Smartphone className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                绑定手机号
                              </div>
                              <div className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                {profile.phone} · 已绑定，用于接收核验通知
                              </div>
                            </div>
                          </div>
                          <StatusPill tone="action">已绑定</StatusPill>
                        </div>

                        {/* 邮箱 */}
                        <div className="px-5 py-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: 'var(--p-soft)', color: 'var(--p-action)' }}
                            >
                              <Mail className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                电子邮箱
                              </div>
                              <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--p-muted)' }}>
                                {profile.mail} · {emailVerified ? '已完成实名邮箱验证' : '未验证'}
                              </div>
                            </div>
                          </div>
                          {emailVerified ? (
                            <StatusPill tone="action">已验证</StatusPill>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEmailVerified(true);
                                showToast('验证链接已确认，邮箱状态已更新为「已验证」');
                              }}
                              className="th-btn-ghost px-3.5 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer"
                            >
                              立即验证
                            </button>
                          )}
                        </div>

                        {/* 二次验证 2FA */}
                        <div className="px-5 py-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: 'var(--p-soft)', color: 'var(--p-action)' }}
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                登录二次验证（2FA）
                              </div>
                              <div className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                签发、批量导出、变更授权等高风险操作前再次核验
                              </div>
                            </div>
                          </div>
                          <label className="th-2fa-switch">
                            <input
                              className="th-2fa-input"
                              type="checkbox"
                              role="switch"
                              data-2fa
                              checked={twoFA}
                              aria-checked={twoFA}
                              aria-label={twoFA ? '关闭登录二次验证' : '启用登录二次验证'}
                              onChange={() => {
                                const next = !twoFA;
                                setTwoFA(next);
                                showToast(next ? '已启用登录二次验证，安全评分已提升' : '已关闭登录二次验证');
                              }}
                            />
                            <span className="th-2fa-slider" aria-hidden="true">
                              <span className="th-2fa-sun-moon">
                                <svg className="th-2fa-moon-dot" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-moon-dot" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-moon-dot" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-light-ray" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-light-ray" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-light-ray" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-cloud th-2fa-cloud-dark" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-cloud th-2fa-cloud-dark" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-cloud th-2fa-cloud-dark" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-cloud th-2fa-cloud-light" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-cloud th-2fa-cloud-light" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                                <svg className="th-2fa-cloud th-2fa-cloud-light" viewBox="0 0 100 100" focusable="false">
                                  <circle cx="50" cy="50" r="50" />
                                </svg>
                              </span>
                              <span className="th-2fa-stars">
                                <svg className="th-2fa-star" viewBox="0 0 20 20" focusable="false">
                                  <path d="M 0 10 C 10 10,10 10 ,0 10 C 10 10 , 10 10 , 10 20 C 10 10 , 10 10 , 20 10 C 10 10 , 10 10 , 10 0 C 10 10,10 10 ,0 10 Z" />
                                </svg>
                                <svg className="th-2fa-star" viewBox="0 0 20 20" focusable="false">
                                  <path d="M 0 10 C 10 10,10 10 ,0 10 C 10 10 , 10 10 , 10 20 C 10 10 , 10 10 , 20 10 C 10 10 , 10 10 , 10 0 C 10 10,10 10 ,0 10 Z" />
                                </svg>
                                <svg className="th-2fa-star" viewBox="0 0 20 20" focusable="false">
                                  <path d="M 0 10 C 10 10,10 10 ,0 10 C 10 10 , 10 10 , 10 20 C 10 10 , 10 10 , 20 10 C 10 10 , 10 10 , 10 0 C 10 10,10 10 ,0 10 Z" />
                                </svg>
                                <svg className="th-2fa-star" viewBox="0 0 20 20" focusable="false">
                                  <path d="M 0 10 C 10 10,10 10 ,0 10 C 10 10 , 10 10 , 10 20 C 10 10 , 10 10 , 20 10 C 10 10 , 10 10 , 10 0 C 10 10,10 10 ,0 10 Z" />
                                </svg>
                              </span>
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* 登录设备 */}
                    <div className={`th-card ${radiusCard} overflow-hidden`}>
                      <div
                        className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
                        style={{ borderColor: 'var(--p-line)' }}
                      >
                        <div>
                          <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                            登录设备
                          </h3>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                            离任、转任或凭证挂失时，应停用旧权限并终止相关会话。
                          </p>
                        </div>
                        {devices.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDevices((prev) => prev.filter((d) => d.current));
                              showToast('已终止所有其他设备会话');
                            }}
                            className="th-btn-ghost px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                          >
                            终止其他设备会话
                          </button>
                        )}
                      </div>
                      <div className="divide-y" style={{ borderColor: 'var(--p-line)' }}>
                        {devices.map((dev) => (
                          <div key={dev.id} className="px-5 py-4 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3.5">
                              <div
                                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                                style={{ backgroundColor: 'var(--p-paper)', color: 'var(--p-ink)' }}
                              >
                                {dev.kind === 'desktop' ? (
                                  <Monitor className="w-4 h-4" />
                                ) : (
                                  <Smartphone className="w-4 h-4" />
                                )}
                              </div>
                              <div>
                                <div className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                                  {dev.name}
                                </div>
                                <div className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                  {dev.meta}
                                </div>
                              </div>
                            </div>
                            {dev.current ? (
                              <StatusPill tone="action">当前设备</StatusPill>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setDevices((prev) => prev.filter((x) => x.id !== dev.id));
                                  showToast(`已终止「${dev.name}」会话`);
                                }}
                                className="th-btn-ghost px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                              >
                                终止会话
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 登录记录 */}
                    <div className={`th-card ${radiusCard} overflow-hidden`}>
                      <div
                        className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
                        style={{ borderColor: 'var(--p-line)' }}
                      >
                        <div>
                          <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                            近 30 天登录记录
                          </h3>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                            记录包含时间、方式、来源与结果；拒绝记录同样留痕。
                          </p>
                        </div>
                        <div className="flex items-center gap-1 p-1 rounded-lg" style={{ backgroundColor: 'var(--p-paper)' }}>
                          {[
                            ['all', '全部'],
                            ['ok', '成功'],
                            ['danger', '异常拒绝'],
                          ].map(([k, lbl]) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setLogFilter(k)}
                              className="px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer"
                              style={{
                                backgroundColor: logFilter === k ? 'var(--p-surface)' : 'transparent',
                                color: logFilter === k ? 'var(--p-ink)' : 'var(--p-muted)',
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="divide-y" style={{ borderColor: 'var(--p-line)' }}>
                        {LOGIN_LOGS.filter((l) => logFilter === 'all' || l.status === logFilter).map((log) => (
                          <div key={log.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                            <div>
                              <div className="text-sm font-medium" style={{ color: 'var(--p-ink)' }}>
                                {log.t}
                              </div>
                              <div className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                                {log.m}
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <StatusPill tone={log.status === 'ok' ? 'action' : 'danger'}>
                                {log.label}
                              </StatusPill>
                              <span className="text-xs font-mono" style={{ color: 'var(--p-muted)' }}>
                                {log.time}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* ==================== TAB 4: 访问权限 ==================== */}
                {activeTab === 'permission' && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--p-ink)' }}>
                          访问权限
                        </h1>
                        <p className="text-sm mt-1" style={{ color: 'var(--p-muted)' }}>
                          账户类别列明可申请的权限；实际授权须逐项注明范围、期限与依据。
                        </p>
                      </div>
                      {pendingMode ? (
                        <StatusPill tone="gold">实名审核通过后可申请</StatusPill>
                      ) : (
                        <button
                          type="button"
                          data-auth-request
                          onClick={() => setAuthModalOpen(true)}
                          className="th-btn-primary px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" /> 申请变更授权
                        </button>
                      )}
                    </div>

                    {/* 角色凭证大卡片 */}
                    <div
                      className={`p-6 ${radiusCard} border flex flex-col md:flex-row md:items-center justify-between gap-5`}
                      style={{
                        backgroundColor: 'var(--p-brand)',
                        borderColor: 'var(--p-brand)',
                        color: 'var(--p-on-brand)',
                      }}
                    >
                      <div className="max-w-xl">
                        <div className="text-[11px] uppercase tracking-widest opacity-70">
                          CURRENT ACCOUNT · 当前账户类别
                        </div>
                        <h2 className="text-xl font-bold mt-1">
                          {role.code} · {role.name}
                        </h2>
                        <p className="text-sm opacity-85 mt-1.5 leading-relaxed">{role.duty}</p>
                      </div>
                      <div
                        className="px-4 py-3 rounded-xl border shrink-0 md:text-right"
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.08)',
                          borderColor: 'rgba(255,255,255,0.16)',
                        }}
                      >
                        <div className="text-lg font-mono font-bold tracking-wider">{role.cred}</div>
                        <div className="text-xs opacity-80 mt-0.5">密级上限：{role.sec}</div>
                      </div>
                    </div>

                    {/* 八类可执行操作矩阵 */}
                    <div className={`th-card p-5 ${radiusCard}`}>
                      <div className="mb-4">
                        <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                          可执行操作（八类逐项授权）
                        </h3>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                          未启用的操作当前不可用。「阅」不含下载、打印、复制、转发与导出，这些须另行授权。
                        </p>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {ALL_OPS.map((op) => {
                          const on = role.acts.includes(op.key);
                          return (
                            <div
                              key={op.key}
                              className="p-3.5 rounded-xl border transition-all duration-200"
                              style={{
                                backgroundColor: on ? 'var(--p-soft)' : 'var(--p-paper)',
                                borderColor: on
                                  ? 'color-mix(in srgb, var(--p-action) 35%, transparent)'
                                  : 'var(--p-line)',
                                opacity: on ? 1 : 0.55,
                              }}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className="text-base font-bold"
                                  style={{ color: on ? 'var(--p-action)' : 'var(--p-muted)' }}
                                >
                                  {op.key}
                                </span>
                                <span data-operation-status className="text-[11px] font-medium" style={{ color: on ? 'var(--p-action)' : 'var(--p-muted)' }}>
                                  {on ? '已授权' : '未启用'}
                                </span>
                              </div>
                              <div className="text-xs font-semibold mt-1.5" style={{ color: 'var(--p-ink)' }}>
                                {op.title}
                              </div>
                              <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--p-muted)' }}>
                                {op.desc}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 十二个资源范围 */}
                    <div className={`th-card p-5 ${radiusCard}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div>
                          <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                            十二项资源范围
                          </h3>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--p-muted)' }}>
                            按公开可阅、经办可阅、本人可办、依工单与无权分类标注。
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            ['all', '全部'],
                            ['public', '公开可阅'],
                            ['internal', '经办可阅'],
                            ['self', '本人可办'],
                            ['ticket', '依工单'],
                            ['none', '无权'],
                          ].map(([k, lbl]) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setDomainFilter(k)}
                              className="px-2.5 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer"
                              style={{
                                backgroundColor: domainFilter === k ? 'var(--p-brand)' : 'var(--p-surface)',
                                borderColor: domainFilter === k ? 'var(--p-brand)' : 'var(--p-line)',
                                color: domainFilter === k ? 'var(--p-on-brand)' : 'var(--p-muted)',
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {filteredDomains.map((d) => {
                          const meta = DOMAIN_META[d.lv];
                          return (
                            <div
                              key={d.n}
                              className="px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all"
                              style={{
                                backgroundColor: d.lv === 'none' ? 'var(--p-paper)' : 'var(--p-surface)',
                                borderColor: 'var(--p-line)',
                                opacity: d.lv === 'none' ? 0.6 : 1,
                              }}
                            >
                              <span className="text-xs font-medium truncate" style={{ color: 'var(--p-ink)' }}>
                                {d.n}
                              </span>
                              <span data-domain-status><StatusPill tone={meta.tone}>{meta.label}</StatusPill></span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 禁止操作 + 数据范围 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className={`th-card p-5 ${radiusCard}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <Ban className="w-4 h-4" style={{ color: '#B91C1C' }} />
                          <h3 className="text-sm font-semibold" style={{ color: 'var(--p-ink)' }}>
                            明确禁止操作
                          </h3>
                        </div>
                        <p className="text-xs mb-4" style={{ color: 'var(--p-muted)' }}>
                          禁止项优先于一般允许或临时授权。
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {role.limits.map((lim) => (
                            <StatusPill key={lim} tone="danger">
                              {lim}
                            </StatusPill>
                          ))}
                        </div>
                        {role.key === 'admin' && (
                          <div
                            className="mt-4 p-3.5 rounded-xl border text-xs leading-relaxed"
                            style={{
                              backgroundColor: 'rgba(168,138,83,0.09)',
                              borderColor: 'rgba(168,138,83,0.28)',
                              color: 'var(--p-ink)',
                            }}
                          >
                            <span className="font-semibold" style={{ color: '#8C6B2F' }}>
                              运维权限说明：
                            </span>
                            系统管理员仅执行已批准的账号与权限工单，不得查看业务内容、自行授予或停用权限，也不得删改日志。
                          </div>
                        )}
                      </div>

                      <div className={`th-card p-5 ${radiusCard}`}>
                        <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--p-ink)' }}>
                          数据范围边界
                        </h3>
                        <p className="text-xs mb-4" style={{ color: 'var(--p-muted)' }}>
                          同一动作在不同范围下的授权彼此独立。
                        </p>
                        <dl className="space-y-2.5 text-xs">
                          {[
                            ['本人', pendingMode ? '仅本人已提交事项' : '本人事项与回执', !pendingMode],
                            ['本机构', role.key === 'clerk' ? '本司局经办事项' : '未获授权', role.key === 'clerk'],
                            ['本辖区', '未获授权', false],
                            ['全域', role.key === 'admin' ? '仅限已批运维工单' : '未获授权', role.key === 'admin'],
                          ].map(([k, v, active]) => (
                            <div
                              key={k}
                              className="flex items-center justify-between py-2 border-b last:border-b-0"
                              style={{ borderColor: 'var(--p-line)' }}
                            >
                              <dt style={{ color: 'var(--p-muted)' }}>{k}</dt>
                              <dd
                                className="font-medium"
                                style={{ color: active ? 'var(--p-ink)' : 'var(--p-muted)' }}
                              >
                                {v}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </div>
                  </>
                )}

                {/* ==================== TAB 5: 消息通知 ==================== */}
                {activeTab === 'message' && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--p-ink)' }}>
                          消息通知
                        </h1>
                        <p className="text-sm mt-1" style={{ color: 'var(--p-muted)' }}>
                          事务回执、待处理提醒与安全告警。涉密事项不在此栏推送正文。
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMessages((prev) => prev.map((m) => ({ ...m, unread: false })));
                          showToast('已将全部消息标记为已读');
                        }}
                        className="th-btn-ghost px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> 全部标记为已读
                      </button>
                    </div>

                    <div className={`th-card ${radiusCard} overflow-hidden`}>
                      {/* 过滤与搜索工具栏 */}
                      <div
                        className="px-5 py-3.5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        style={{ borderColor: 'var(--p-line)' }}
                      >
                        <div className="flex items-center gap-1 p-1 rounded-xl self-start" style={{ backgroundColor: 'var(--p-paper)' }}>
                          {[
                            ['all', '全部'],
                            ['unread', `未读 (${messages.filter((m) => m.unread).length})`],
                            ['事务', '事务'],
                            ['系统', '系统'],
                          ].map(([k, lbl]) => (
                            <button
                              key={k}
                              type="button"
                              data-message-filter={k}
                              onClick={() => setMsgFilter(k)}
                              className="px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer"
                              style={{
                                backgroundColor: msgFilter === k ? 'var(--p-surface)' : 'transparent',
                                color: msgFilter === k ? 'var(--p-ink)' : 'var(--p-muted)',
                                boxShadow: msgFilter === k ? '0 1px 3px rgba(17,19,24,0.06)' : 'none',
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                        <div className="relative sm:w-60">
                          <Search
                            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                            style={{ color: 'var(--p-muted)' }}
                          />
                          <input
                            type="text"
                            data-message-search
                            placeholder="检索通知标题或内容..."
                            value={msgQuery}
                            onChange={(e) => setMsgQuery(e.target.value)}
                            className="th-input w-full pl-8 pr-3 py-1.5 rounded-xl text-xs"
                          />
                        </div>
                      </div>

                      {filteredMessages.length === 0 ? (
                        <div className="px-5 py-12 text-center text-sm" style={{ color: 'var(--p-muted)' }}>
                          当前筛选条件下暂无消息通知
                        </div>
                      ) : (
                        <div className="divide-y" style={{ borderColor: 'var(--p-line)' }}>
                          {filteredMessages.map((m) => {
                            const expanded = expandedMsgId === m.id;
                            return (
                              <div
                                key={m.id}
                                data-message-item={m.id}
                                onClick={() => {
                                  setExpandedMsgId(expanded ? null : m.id);
                                  if (m.unread) {
                                    setMessages((prev) =>
                                      prev.map((x) => (x.id === m.id ? { ...x, unread: false } : x))
                                    );
                                  }
                                }}
                                className="px-5 py-4 transition-colors hover:bg-black/[0.015] cursor-pointer"
                                style={{
                                  backgroundColor: m.unread ? 'color-mix(in srgb, var(--p-soft) 55%, transparent)' : 'transparent',
                                }}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-3 min-w-0">
                                    <span
                                      className="mt-1.5 w-2 h-2 rounded-full shrink-0 transition-opacity"
                                      style={{
                                        backgroundColor: m.kind === '系统' ? '#B91C1C' : 'var(--p-action)',
                                        opacity: m.unread ? 1 : 0.2,
                                      }}
                                    />
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <h4
                                          className={`text-sm ${m.unread ? 'font-semibold' : 'font-medium'}`}
                                          style={{ color: 'var(--p-ink)' }}
                                        >
                                          {m.t}
                                        </h4>
                                        <StatusPill tone={m.kind === '系统' ? 'gold' : 'action'}>
                                          {m.kind}
                                        </StatusPill>
                                      </div>
                                      <p
                                        className={`text-xs mt-1.5 leading-relaxed ${expanded ? '' : 'line-clamp-1'}`}
                                        style={{ color: 'var(--p-muted)' }}
                                      >
                                        {m.p}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="text-xs font-mono shrink-0" style={{ color: 'var(--p-muted)' }}>
                                    {m.time}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* ==================== TAB 6: 收藏内容 ==================== */}
                {activeTab === 'favorite' && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div>
                        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--p-ink)' }}>
                          收藏内容
                        </h1>
                        <p className="text-sm mt-1" style={{ color: 'var(--p-muted)' }}>
                          收藏数据仅存于本机，可按浏览记录清除；受限内容不可收藏。
                        </p>
                      </div>
                      <StatusPill tone="slate">{pendingMode ? '0' : favs.length} 项收藏</StatusPill>
                    </div>

                    {pendingMode ? (
                      <div className={`th-card p-12 text-center ${radiusCard}`}>
                        <ShieldAlert className="w-8 h-8 mx-auto mb-3" style={{ color: '#8C6B2F' }} />
                        <div className="text-sm font-medium" style={{ color: 'var(--p-ink)' }}>
                          待审核期间收藏功能暂不可用
                        </div>
                        <p className="text-xs mt-1" style={{ color: 'var(--p-muted)' }}>
                          请先完成身份核验，审核通过后自动恢复全部收藏条目。
                        </p>
                      </div>
                    ) : (
                      <>
                        {/* 分类筛选 + 搜索 */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {['全部', '机构名录', '国家制度', '专题公报', '地方区划'].map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                data-favorite-category={cat}
                                onClick={() => setFavCategory(cat)}
                                className="px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer"
                                style={{
                                  backgroundColor: favCategory === cat ? 'var(--p-brand)' : 'var(--p-surface)',
                                  borderColor: favCategory === cat ? 'var(--p-brand)' : 'var(--p-line)',
                                  color: favCategory === cat ? 'var(--p-on-brand)' : 'var(--p-muted)',
                                }}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                          <div className="relative sm:w-56">
                            <Search
                              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                              style={{ color: 'var(--p-muted)' }}
                            />
                            <input
                              type="text"
                              data-favorite-search
                              placeholder="筛选收藏条目..."
                              value={favQuery}
                              onChange={(e) => setFavQuery(e.target.value)}
                              className="th-input w-full pl-8 pr-3 py-1.5 rounded-xl text-xs"
                            />
                          </div>
                        </div>

                        {filteredFavs.length === 0 ? (
                          <div className={`th-card p-12 text-center text-sm ${radiusCard}`} style={{ color: 'var(--p-muted)' }}>
                            暂无匹配的收藏内容
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {filteredFavs.map((f) => (
                              <article
                                key={f.id}
                                data-favorite-item={f.id}
                                className={`th-card th-card-hover p-5 ${radiusCard} flex flex-col justify-between gap-4`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 mb-3">
                                    <StatusPill tone={f.tone}>{f.k}</StatusPill>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFavs((prev) => prev.filter((x) => x.id !== f.id));
                                        showToast(`已取消收藏「${f.t}」`);
                                      }}
                                      className="p-1.5 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
                                      style={{ color: 'var(--p-muted)' }}
                                      title="取消收藏"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  <h4 className="text-base font-semibold" style={{ color: 'var(--p-ink)' }}>
                                    {f.t}
                                  </h4>
                                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--p-muted)' }}>
                                    {f.p}
                                  </p>
                                </div>
                                <div
                                  className="pt-3 border-t flex items-center justify-between text-xs"
                                  style={{ borderColor: 'var(--p-line)', color: 'var(--p-muted)' }}
                                >
                                  <span>
                                    {f.d} · 访问 {f.visits} 次
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFavs((prev) =>
                                        prev.map((x) => (x.id === f.id ? { ...x, visits: x.visits + 1 } : x))
                                      );
                                      showToast(`正在查阅「${f.t}」`);
                                    }}
                                    className="inline-flex items-center gap-1 font-medium hover:underline cursor-pointer"
                                    style={{ color: 'var(--p-action)' }}
                                  >
                                    查阅 <ArrowUpRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </article>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ================= 修改密码弹窗 ================= */}
        {pwdModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <div className={`th-card th-modal max-w-md w-full p-6 ${radiusCard}`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold" style={{ color: 'var(--p-ink)' }}>
                  修改登录密码
                </h3>
                <button
                  type="button"
                  onClick={() => setPwdModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                  style={{ color: 'var(--p-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handlePwdSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                    当前密码
                  </label>
                  <input
                    type={pwdForm.show ? 'text' : 'password'}
                    value={pwdForm.oldPwd}
                    onChange={(e) => setPwdForm({ ...pwdForm, oldPwd: e.target.value })}
                    placeholder="请输入当前密码"
                    className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium" style={{ color: 'var(--p-ink)' }}>
                      新密码（至少 8 位）
                    </label>
                    <button
                      type="button"
                      onClick={() => setPwdForm({ ...pwdForm, show: !pwdForm.show })}
                      className="text-xs inline-flex items-center gap-1 cursor-pointer"
                      style={{ color: 'var(--p-muted)' }}
                    >
                      {pwdForm.show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {pwdForm.show ? '隐藏' : '显示'}
                    </button>
                  </div>
                  <input
                    type={pwdForm.show ? 'text' : 'password'}
                    value={pwdForm.newPwd}
                    onChange={(e) => setPwdForm({ ...pwdForm, newPwd: e.target.value })}
                    placeholder="含大小写字母、数字与符号更佳"
                    className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                  {/* 四段密码强度条 */}
                  <div className="grid grid-cols-4 gap-1.5 mt-2">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className="h-1.5 rounded-full transition-colors duration-200"
                        style={{
                          backgroundColor:
                            pwdStrength >= lvl
                              ? pwdStrength <= 1
                                ? '#B91C1C'
                                : pwdStrength <= 2
                                ? '#A88A53'
                                : 'var(--p-action)'
                              : 'var(--p-line)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                    确认新密码
                  </label>
                  <input
                    type={pwdForm.show ? 'text' : 'password'}
                    value={pwdForm.confirmPwd}
                    onChange={(e) => setPwdForm({ ...pwdForm, confirmPwd: e.target.value })}
                    placeholder="请再次输入新密码"
                    className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>
                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPwdModalOpen(false)}
                    className="th-btn-ghost px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="th-btn-primary px-5 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  >
                    确认更新
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= 申请变更授权弹窗 ================= */}
        {authModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <div className={`th-card th-modal max-w-md w-full p-6 ${radiusCard}`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold" style={{ color: 'var(--p-ink)' }}>
                  申请变更访问授权
                </h3>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                  style={{ color: 'var(--p-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleAuthRequestSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                      目标数据范围
                    </label>
                    <select
                      value={authForm.scope}
                      onChange={(e) => setAuthForm({ ...authForm, scope: e.target.value })}
                      className="th-input w-full px-3 py-2 rounded-xl text-sm"
                    >
                      <option value="本机构">本机构</option>
                      <option value="本辖区">本辖区</option>
                      <option value="专项工单">专项工单</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                      申请期限
                    </label>
                    <select
                      value={authForm.duration}
                      onChange={(e) => setAuthForm({ ...authForm, duration: e.target.value })}
                      className="th-input w-full px-3 py-2 rounded-xl text-sm"
                    >
                      <option value="30 天">30 天</option>
                      <option value="90 天">90 天</option>
                      <option value="180 天">180 天</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--p-ink)' }}>
                    申请目的与业务依据
                  </label>
                  <textarea
                    rows={3}
                    value={authForm.reason}
                    onChange={(e) => setAuthForm({ ...authForm, reason: e.target.value })}
                    placeholder="请写明申请目的、对应文号或业务需求，提交后由资源主管方核准。"
                    className="th-input w-full px-3.5 py-2.5 rounded-xl text-sm resize-none"
                  />
                </div>
                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(false)}
                    className="th-btn-ghost px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="th-btn-primary px-5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> 提交核准
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= 悬浮轻量 Toast ================= */}
        {toastMsg && (
          <div
            className="th-toast fixed bottom-6 left-1/2 z-50 px-4 py-2.5 rounded-full text-xs font-medium shadow-lg flex items-center gap-2"
            style={{
              backgroundColor: 'var(--p-brand)',
              color: 'var(--p-on-brand)',
            }}
            role="status"
            aria-live="polite"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
