/**
 * 适配基线设备表。
 *
 * CSS 视口 = 官方物理分辨率 / 设备像素比；高度取浏览器可视高度，已扣状态栏与工具栏。
 * 折叠形态按展开档位分行登记：同一台机器在不同形态下命中不同断点，是适配的主要风险来源。
 *
 * 断点依据 assets/site.css：720px 以下走内联详情，721–960px 详情落在列表下方，
 * 961px 以上详情与列表并列（1150px 为并列布局的宽度上限）。
 */

export const DEVICES = [
  {
    key: 'mate-x7-cover',
    model: 'HUAWEI Mate X7',
    form: '双折叠 · 外屏',
    physical: [2444, 1080],
    dpr: 3,
    viewport: [360, 740],
    breakpoint: 'compact',
  },
  {
    key: 'mate-xts-single',
    model: 'HUAWEI Mate XTs',
    form: '三折叠 · 单屏',
    physical: [2232, 1008],
    dpr: 3,
    viewport: [336, 700],
    breakpoint: 'compact',
  },
  {
    key: 'pura-80-pro',
    model: 'HUAWEI Pura 80 Pro',
    form: '直板',
    physical: [2848, 1276],
    dpr: 3,
    viewport: [425, 890],
    breakpoint: 'compact',
  },
  {
    key: 'mate-90-pro-max',
    model: 'HUAWEI Mate 90 Pro Max',
    form: '直板',
    physical: [2848, 1320],
    dpr: 3,
    viewport: [440, 890],
    breakpoint: 'compact',
  },
  {
    key: 'mate-xts-dual',
    model: 'HUAWEI Mate XTs',
    form: '三折叠 · 双屏',
    physical: [2232, 2048],
    dpr: 3,
    viewport: [683, 700],
    breakpoint: 'compact',
  },
  {
    key: 'mate-x7-main',
    model: 'HUAWEI Mate X7',
    form: '双折叠 · 内屏',
    physical: [2416, 2210],
    dpr: 3,
    viewport: [805, 700],
    breakpoint: 'stacked',
  },
  {
    key: 'mate-xts-triple',
    model: 'HUAWEI Mate XTs',
    form: '三折叠 · 三屏',
    physical: [2232, 3184],
    dpr: 3,
    viewport: [1061, 700],
    breakpoint: 'side-by-side',
  },
  {
    key: 'matepad-pro-12-2',
    model: 'HUAWEI MatePad Pro 12.2',
    form: '平板',
    physical: [2800, 1840],
    dpr: 2,
    viewport: [1400, 880],
    breakpoint: 'side-by-side',
  },
  {
    key: 'matepad-pro-13-2',
    model: 'HUAWEI MatePad Pro 13.2',
    form: '平板',
    physical: [2880, 1920],
    dpr: 2,
    viewport: [1440, 920],
    breakpoint: 'side-by-side',
  },
];

/** 三种布局形态在 assets/site.css 里的判定边界。 */
export const BREAKPOINTS = {
  compact: { max: 720, detail: 'inline', note: '内联详情，位于搜索框上方，带「返回列表」' },
  stacked: { min: 721, max: 960, detail: 'stacked', note: '详情落在列表下方，缺少返回出口' },
  sideBySide: { min: 961, detail: 'aside', note: '详情与列表并列，1150px 以上为最宽并列' },
};

export const byBreakpoint = () => {
  const groups = { compact: [], stacked: [], sideBySide: [] };
  for (const device of DEVICES) groups[device.breakpoint].push(device);
  return groups;
};
