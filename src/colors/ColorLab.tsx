import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { gsap } from 'gsap';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { colorValues, copyText, inkOf, lineInkOf, softInkOf } from './color';
import type { TraditionalColor } from './types';
import { useReducedMotion } from './useReducedMotion';

type ColorLabProps = {
  initialId?: string;
  onSelect?: (id: string) => void;
};

const easeOut = [0.22, 1, 0.36, 1] as const;

function registry() {
  return window.PORTAL_COLORS_DATA || { schemaVersion: 1, title: '天华配色库', updatedAt: '', families: [], colors: [] };
}

function SplitName({ name }: { name: string }) {
  return (
    <h2 id="color-name" aria-label={name}>
      <AnimatePresence initial={false} mode="sync">
        <motion.span
          key={name}
          className="color-name-layer"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: easeOut }}
        >
          {Array.from(name).map((character, index) => (
            <motion.span
              key={`${name}-${index}`}
              className="js-color-character"
              initial={{ y: '115%', rotateX: -75, opacity: 0 }}
              animate={{ y: 0, rotateX: 0, opacity: 1 }}
              exit={{ y: '-45%', rotateX: 35, opacity: 0 }}
              transition={{ duration: 0.32, delay: index * 0.035, ease: easeOut }}
            >
              {character}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </h2>
  );
}

function SplitPinyin({ value }: { value: string }) {
  return (
    <p className="color-stage-pinyin" aria-label={value}>
      <AnimatePresence initial={false} mode="sync">
        <motion.span
          key={value}
          className="color-pinyin-layer"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: easeOut }}
        >
          {Array.from(value).map((character, index) => (
            <motion.span
              key={`${value}-${index}`}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.24, delay: index * 0.012, ease: easeOut }}
            >
              {character}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </p>
  );
}

function ColorValueButton({
  label,
  value,
  kind,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  kind: string;
  copied: boolean;
  onCopy: (value: string, kind: string) => void;
}) {
  return (
    <motion.button
      type="button"
      className={`color-value${copied ? ' is-copied' : ''}`}
      data-copy-value={value}
      data-copy-kind={kind}
      onClick={() => onCopy(value, kind)}
      whileTap={{ scale: 0.975 }}
      transition={{ duration: 0.16 }}
    >
      <span>{label}</span>
      <strong>
        <AnimatePresence initial={false} mode="sync">
          <motion.span
            key={value}
            className="color-value-text"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: easeOut }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </strong>
      <small data-copy-state>{copied ? '已复制' : '复制'}</small>
    </motion.button>
  );
}

function ColorSwatch({
  color,
  selected,
  onSelect,
}: {
  color: TraditionalColor;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <motion.button
      layout
      type="button"
      className="color-swatch"
      data-color-id={color.id}
      aria-pressed={selected}
      onClick={() => onSelect(color.id)}
      transition={{ layout: { duration: 0.34, ease: easeOut } }}
    >
      <span className="color-swatch-chip" aria-hidden="true">
        <motion.span
          className="color-swatch-fill"
          style={{ background: color.hex }}
          animate={{ scale: selected ? 1 : 0.86 }}
          transition={{ duration: 0.28, ease: easeOut }}
        />
      </span>
      <span className="color-swatch-copy">
        <strong>{color.name}</strong>
        <small>{color.pinyin}</small>
      </span>
      <span className="color-swatch-hex">{color.hex.toUpperCase()}</span>
    </motion.button>
  );
}

export function ColorLab({ initialId, onSelect }: ColorLabProps) {
  const data = useMemo(registry, []);
  const colors = useMemo(() => (Array.isArray(data.colors) ? data.colors : []), [data]);
  const families = useMemo(() => (Array.isArray(data.families) ? data.families : []), [data]);
  const reducedMotion = useReducedMotion();
  const first = colors.find(color => color.id === initialId) || colors[0];
  const [selectedId, setSelectedId] = useState(first?.id || '');
  const [family, setFamily] = useState('all');
  const [query, setQuery] = useState('');
  const [copiedKind, setCopiedKind] = useState('');
  const [toast, setToast] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const scanRef = useRef<HTMLSpanElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const copyTimer = useRef<number | undefined>(undefined);
  const selected = colors.find(color => color.id === selectedId) || first;

  const filtered = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    return colors.filter(color => {
      if (family !== 'all' && color.family !== family) return false;
      const familyName = families.find(item => item.id === color.family)?.name || '';
      const haystack = `${color.name} ${color.pinyin} ${color.hex} ${familyName}`.toLowerCase();
      return tokens.every(token => haystack.includes(token));
    });
  }, [colors, families, family, query]);

  const selectColor = useCallback(
    (id: string) => {
      if (!colors.some(color => color.id === id)) return;
      window.clearTimeout(toastTimer.current);
      window.clearTimeout(copyTimer.current);
      setCopiedKind('');
      setToast('');
      setSelectedId(id);
      onSelect?.(id);
    },
    [colors, onSelect],
  );

  const clearFilters = useCallback(() => {
    setFamily('all');
    setQuery('');
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        inputRef.current?.focus();
        return;
      }
      if (event.key === 'Escape') {
        clearFilters();
        return;
      }
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const pool = filtered.length ? filtered : colors;
      if (!pool.length || !selected) return;
      event.preventDefault();
      const current = Math.max(0, pool.findIndex(color => color.id === selected.id));
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
      const next = pool[(current + direction + pool.length) % pool.length];
      selectColor(next.id);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [clearFilters, colors, filtered, selectColor, selected]);

  useLayoutEffect(() => {
    if (reducedMotion || !scanRef.current) return;
    const tween = gsap.fromTo(
      scanRef.current,
      { xPercent: -110, opacity: 0 },
      { xPercent: 110, opacity: 0.72, duration: 0.95, ease: 'power2.inOut', clearProps: 'transform,opacity' },
    );
    return () => {
      tween.kill();
    };
  }, [selectedId, reducedMotion]);

  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current);
      window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const handleCopy = useCallback(async (value: string, kind: string) => {
    const copied = await copyText(value);
    setCopiedKind(copied ? kind : '');
    setToast(copied ? `已复制 ${kind} · ${value}` : '复制失败，请手动选择色值');
    window.clearTimeout(copyTimer.current);
    window.clearTimeout(toastTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedKind(''), 1500);
    toastTimer.current = window.setTimeout(() => setToast(''), 2200);
  }, []);

  if (!selected) {
    return (
      <div className="colors-page" id="main">
        <div className="color-empty"><strong>暂无配色数据</strong></div>
      </div>
    );
  }

  const ink = inkOf(selected.hex);
  const familyName = families.find(item => item.id === selected.family)?.name || '未分类';
  const values = colorValues(selected);
  const selectedIndex = colors.findIndex(color => color.id === selected.id);
  const rootStyle = {
    '--lab-color': selected.hex,
    '--lab-ink': ink,
    '--lab-soft': softInkOf(selected.hex),
    '--lab-line': lineInkOf(selected.hex),
  } as CSSProperties;

  return (
    <LayoutGroup id="color-library">
      <div
        className="colors-page color-lab"
        id="main"
        style={rootStyle}
      >
        <div className="color-lab-fallback" aria-hidden="true" />
        <div className="color-lab-shell">
          <motion.section
            className="color-stage"
            aria-labelledby="color-name"
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, ease: easeOut }}
            onPanEnd={(_, info) => {
              if (reducedMotion || Math.abs(info.offset.x) < 65) return;
              const pool = filtered.length ? filtered : colors;
              if (!pool.length) return;
              const current = Math.max(0, pool.findIndex(color => color.id === selected.id));
              const direction = info.offset.x < 0 ? 1 : -1;
              selectColor(pool[(current + direction + pool.length) % pool.length].id);
            }}
          >
            <div className="color-stage-grid" aria-hidden="true" />
            <div className="color-stage-orbit" aria-hidden="true">
              <span className="color-orbit-ring color-orbit-ring-a" />
              <span className="color-orbit-ring color-orbit-ring-b" />
            </div>
            <span ref={scanRef} className="color-scan" aria-hidden="true" />
            <header className="color-stage-top">
              <div className="colors-kicker">
                <span>RESOURCE LIBRARY · 中国传统色</span>
                <b>TRUE COLOR</b>
              </div>
              <span className="color-stage-badge">2D 色场</span>
            </header>

            <div className="color-stage-center">
              <div className="color-stage-copy">
                <span className="color-stage-family-slot">
                  <AnimatePresence initial={false} mode="sync">
                    <motion.span
                      key={familyName}
                      className="color-stage-family"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.28, ease: easeOut }}
                    >
                      {familyName}色系
                    </motion.span>
                  </AnimatePresence>
                </span>
                <SplitName name={selected.name} />
                <SplitPinyin value={selected.pinyin} />
                <motion.div
                  className="color-values"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: 0.2, ease: easeOut }}
                >
                  {values.map(value => (
                    <ColorValueButton
                      key={value.kind}
                      {...value}
                      copied={copiedKind === value.kind}
                      onCopy={handleCopy}
                    />
                  ))}
                </motion.div>
              </div>
            </div>

            <footer className="color-stage-bottom">
              <span>点击色卡或使用 ← → 切换颜色</span>
              <span>{String(selectedIndex + 1).padStart(2, '0')} / {String(colors.length).padStart(2, '0')}</span>
            </footer>
          </motion.section>

          <motion.aside
            className="color-browser"
            aria-label="颜色索引"
            initial={reducedMotion ? false : { opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.68, delay: 0.12, ease: easeOut }}
          >
            <header className="color-browser-head">
              <div><h2>色卡</h2><span>COLOR INDEX</span></div>
              <span className="color-result-count" data-color-count role="status" aria-live="polite">{filtered.length} 色</span>
            </header>
            <div className="color-browser-controls">
              <label className="colors-search" htmlFor="color-query">
                <span className="colors-search-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
                </span>
                <span className="color-sr-only">搜索颜色</span>
                <input
                  ref={inputRef}
                  id="color-query"
                  type="search"
                  data-color-query
                  autoComplete="off"
                  placeholder="搜索色名、拼音或 HEX"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                />
              </label>
              <div className="color-families" role="group" aria-label="按色系筛选">
                <button type="button" data-color-family="all" aria-pressed={family === 'all'} onClick={() => setFamily('all')}>全部</button>
                {families.map(item => (
                  <button key={item.id} type="button" data-color-family={item.id} aria-pressed={family === item.id} onClick={() => setFamily(item.id)}>
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="color-swatches" data-color-list>
              <AnimatePresence initial={false}>
                {filtered.map(color => (
                  <ColorSwatch key={color.id} color={color} selected={color.id === selected.id} onSelect={selectColor} />
                ))}
              </AnimatePresence>
            </div>
            <AnimatePresence>
              {!filtered.length && (
                <motion.div
                  className="color-empty"
                  data-color-empty
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                >
                  <strong>没有匹配的颜色</strong>
                  <p>试试其他色名、拼音或色值。</p>
                  <button type="button" data-color-clear onClick={clearFilters}>清除筛选</button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.aside>
        </div>

        <section className="colors-source" aria-label="配色数据说明">
          <div><strong>数据说明</strong><span>{data.updatedAt || '待更新'} · {colors.length} 色 / {families.length} 色系</span></div>
          <p>{data.source?.note || '传统色静态整理值。'}</p>
          {data.source?.url && (
            <a href={data.source.url} target="_blank" rel="noopener noreferrer">
              参考：{data.source.name} <span aria-hidden="true">↗</span>
            </a>
          )}
        </section>

        <AnimatePresence>
          {toast && (
            <motion.div
              className="color-toast"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.24, ease: easeOut }}
            >
              <span aria-hidden="true">✓</span>{toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
