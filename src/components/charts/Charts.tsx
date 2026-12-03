import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './Charts.module.css';
import common from '../../pages/admin/admin-common.module.css';
import { SERIES, fmt } from './format';

// Shared chart kit for the dashboards. Marks follow the dataviz spec: bars
// <= 24px with a 4px rounded value end, a 2px surface gap between touching
// marks, hairline grid, legends for 2+ series, text in ink (never series)
// colours, tooltips that never gate (every chart has a table or labels).


// ---------- Stat tile ----------

export function StatTile({ label, value, hint, delta = null, deltaText = null, upIsGood = true, unit = '' }: {
  label: string; value: ReactNode; hint?: string; delta?: number | null; deltaText?: string | null; upIsGood?: boolean; unit?: string;
}) {
  const showDelta = delta !== null && deltaText;
  const good = delta === null || delta === 0 ? null : (delta > 0) === upIsGood;
  return (
    <div className={styles.tile}>
      <div className={styles.tileLabel}>{label}</div>
      <div className={styles.tileValue}>{value}</div>
      {showDelta ? (
        <div className={`${styles.tileDelta} ${good === true ? styles.deltaGood : good === false ? styles.deltaBad : ''}`}>
          <span aria-hidden="true">{delta! > 0 ? '▲' : delta! < 0 ? '▼' : '■'}</span>{' '}
          {delta! > 0 ? '+' : ''}{delta}{unit} <span className={styles.tileDeltaText}>{deltaText}</span>
        </div>
      ) : hint ? (
        <div className={styles.tileHint}>{hint}</div>
      ) : null}
    </div>
  );
}

// Tiles flow into as many columns as fit (one row on a wide screen).
export function StatRow({ children }: { children: ReactNode }) {
  return <div className={styles.kpis}>{children}</div>;
}

// ---------- Legend (rect for bars, short line for lines) ----------

export function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <ul className={styles.legend}>
      {items.map((i) => (
        <li key={i.label}>
          <span className={i.line ? styles.keyLine : styles.keySwatch} style={{ background: i.color }} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

// ---------- Ranked horizontal bars (one hue, largest first, value at tip) ----------

export function RankedBars({ rows, color = SERIES[0], format = fmt }: {
  rows: { label: string; value: number; note?: string; href?: string }[]; color?: string; format?: (n: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className={styles.bars}>
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${format(r.value)}${r.note ? ` (${r.note})` : ''}`}>
          <span className={styles.barLabel}>{r.href ? <Link to={r.href}>{r.label}</Link> : r.label}</span>
          <span className={styles.barTrack}>
            <span className={styles.barFill} style={{ width: `${(r.value / max) * 100}%`, background: color }} />
            <span className={styles.barValue}>{format(r.value)}{r.note && <span className={styles.barNote}> · {r.note}</span>}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------- Stacked horizontal bars (parts in fixed series order) ----------

export function StackedBars({ rows, names, colors = SERIES }: {
  rows: { label: string; parts: number[]; note?: string; href?: string }[]; names: string[]; colors?: readonly string[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.parts.reduce((a, b) => a + b, 0)));
  return (
    <ul className={styles.bars}>
      {rows.map((r) => {
        const total = r.parts.reduce((a, b) => a + b, 0);
        return (
          <li key={r.label} title={`${r.label}: ${r.parts.map((p, i) => `${p} ${names[i].toLowerCase()}`).join(', ')}`}>
            <span className={styles.barLabel}>{r.href ? <Link to={r.href}>{r.label}</Link> : r.label}</span>
            <span className={styles.barTrack}>
              <span className={styles.stack} style={{ width: `${(total / max) * 100}%` }}>
                {r.parts.map((p, i) => p > 0 && <span key={i} className={styles.segment} style={{ flexGrow: p, background: colors[i] }} />)}
              </span>
              <span className={styles.barValue}>{fmt(total)}{r.note && <span className={styles.barNote}> · {r.note}</span>}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Column chart (1-2 series), tooltip per bucket + table view ----------

export interface ColumnBucket {
  key: string | number;
  tick: string;
  title: string;
  values: number[];
}

export function ColumnChart({ buckets, series, ariaLabel, tableHeading, format = fmt, height = 240 }: {
  buckets: ColumnBucket[]; series: { name: string; color: string }[]; ariaLabel: string; tableHeading: string; format?: (n: number) => string; height?: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = { top: 14, right: 8, bottom: 28, left: 48 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const rawMax = Math.max(1, ...buckets.flatMap((b) => b.values));
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => rawMax / s <= 5) ?? magnitude * 10;
  const yMax = Math.max(step, Math.ceil(rawMax / step) * step);
  const ticks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);
  const y = (v: number) => pad.top + innerH - (v / yMax) * innerH;
  const band = innerW / buckets.length;
  const n = series.length;
  const barW = Math.max(3, Math.min(n === 1 ? 24 : 12, (band - 8) / n));
  const groupW = barW * n + 2 * (n - 1);
  const labelEvery = Math.max(1, Math.ceil(buckets.length / Math.max(2, Math.floor(innerW / 90))));
  const compactTick = (v: number) => (v >= 1_000_000 ? `${v / 1_000_000}M` : v >= 10_000 ? `${v / 1000}K` : fmt(v));

  // Column with a 4px rounded top and a square base on the baseline.
  const column = (left: number, v: number) => {
    if (v <= 0) return '';
    const top = y(v);
    const base = y(0);
    const r = Math.min(4, barW / 2, base - top);
    const right = left + barW;
    return `M${left},${base} L${left},${top + r} Q${left},${top} ${left + r},${top} L${right - r},${top} Q${right},${top} ${right},${top + r} L${right},${base} Z`;
  };

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    setHover(Math.min(buckets.length - 1, Math.max(0, Math.floor((px - pad.left) / band))));
  }
  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    setHover((h) => Math.min(buckets.length - 1, Math.max(0, (h ?? buckets.length - 1) + (e.key === 'ArrowRight' ? 1 : -1))));
  }

  const h = hover !== null ? buckets[hover] : null;
  return (
    <div className={styles.chartWrap} ref={wrapRef}>
      <svg width={width} height={height} role="img" aria-label={`${ariaLabel}. Use left and right arrow keys to read values.`} tabIndex={0}
        onPointerMove={onMove} onPointerLeave={() => setHover(null)} onFocus={() => setHover(buckets.length - 1)} onBlur={() => setHover(null)} onKeyDown={onKey}
        className={styles.chartSvg}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} className={styles.grid} />
            <text x={pad.left - 8} y={y(t)} className={styles.axisText} textAnchor="end" dominantBaseline="middle">{compactTick(t)}</text>
          </g>
        ))}
        {hover !== null && <rect x={pad.left + hover * band} y={pad.top} width={band} height={innerH} className={styles.bandHover} />}
        {buckets.map((b, i) => {
          const start = pad.left + i * band + (band - groupW) / 2;
          return <g key={b.key}>{b.values.map((v, k) => <path key={k} d={column(start + k * (barW + 2), v)} fill={series[k].color} />)}</g>;
        })}
        {buckets.map((b, i) => (i % labelEvery === 0 || i === buckets.length - 1) && (
          <text key={b.key} x={pad.left + i * band + band / 2} y={height - 8} className={styles.axisText} textAnchor="middle">{b.tick}</text>
        ))}
      </svg>
      {h && hover !== null && (
        <div className={styles.tooltip} style={{ left: Math.min(width - 180, Math.max(0, pad.left + (hover + 1) * band + 8)), top: 8 }} role="status">
          <div className={styles.tooltipTitle}>{h.title}</div>
          {series.map((s, k) => (
            <div key={s.name} className={styles.tooltipRow}><span className={styles.keyLine} style={{ background: s.color }} /> <strong>{format(h.values[k])}</strong> {s.name.toLowerCase()}</div>
          ))}
        </div>
      )}
      <button type="button" className={styles.tableToggle} onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
        {showTable ? 'Hide data table' : 'Show data table'}
      </button>
      {showTable && (
        <div className={common.tableWrap}>
          <table className={common.table}>
            <thead><tr><th>{tableHeading}</th>{series.map((s) => <th key={s.name} className={styles.num}>{s.name}</th>)}</tr></thead>
            <tbody>
              {buckets.map((b) => <tr key={b.key}><td>{b.title}</td>{b.values.map((v, k) => <td key={k} className={styles.num}>{format(v)}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------- Stage stepper (process highlight) ----------

export function Stepper({ steps, current }: { steps: { label: string; meta?: string | null }[]; current: number }) {
  return (
    <ol className={styles.stepper}>
      {steps.map((s, i) => (
        <li key={s.label} className={i < current ? styles.stepDone : i === current ? styles.stepCurrent : styles.stepTodo} aria-current={i === current ? 'step' : undefined}>
          <span className={styles.stepDot} aria-hidden="true">{i < current ? '✓' : i + 1}</span>
          <span className={styles.stepLabel}>{s.label}</span>
          {s.meta && <span className={styles.stepMeta}>{s.meta}</span>}
        </li>
      ))}
    </ol>
  );
}

// Section card used across the dashboards.
export function Card({ title, subtitle, actions, children, className }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${common.panel} ${styles.card} ${className ?? ''}`}>
      <div className={styles.cardHead}>
        <div>
          <h2>{title}</h2>
          {subtitle && <p className={styles.cardSub}>{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
