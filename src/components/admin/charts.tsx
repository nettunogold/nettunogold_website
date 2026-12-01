"use client";

import { useEffect, useRef, useState } from "react";
import { Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Grafici semplici del Portale tornei, disegnati a mano in SVG (niente
// librerie). Regole: segni sottili, griglia appena visibile, testi sempre nei
// colori del testo (mai nel colore della serie), dettaglio al passaggio del
// mouse o al tocco, e una vista a tabella per chi preferisce i numeri.
//
// Colori verificati per il fondo scuro del sito (fascia di luminosità, colore
// sufficiente, distinguibili anche da chi non vede bene rosso/verde/blu):
export const SERIES_GOLD = "#b8921f"; // serie principale
export const SERIES_BLUE = "#5b8fd9"; // confronto (edizione precedente)

const GRID = "rgba(255,255,255,0.07)";
const AXIS_TEXT = "#9b978f"; // --muted
const SURFACE = "#111114"; // --surface, per l'anello dei punti

const M = { top: 14, right: 16, bottom: 26, left: 30 };

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Tacche "pulite" dell'asse verticale: al massimo 4, a passi 1/2/5/10... */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  const step = steps.find((s) => Math.ceil(max / s) <= 4) ?? Math.ceil(max / 4);
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return ticks;
}

function Tooltip({
  x,
  y,
  width,
  inside,
  children,
}: {
  x: number;
  y: number;
  width: number;
  /** true: il riquadro scende dal punto y invece di stare sopra. */
  inside?: boolean;
  children: React.ReactNode;
}) {
  // Resta dentro il riquadro del grafico anche vicino ai bordi.
  const left = Math.min(Math.max(x, 80), Math.max(width - 80, 80));
  return (
    <div
      className={cn(
        "pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-xl border border-white/10 bg-[#1a1a1f] px-3 py-2 text-xs shadow-lg",
        !inside && "-translate-y-full"
      )}
      style={{ left, top: inside ? y : y - 8 }}
    >
      {children}
    </div>
  );
}

function Key({ color }: { color: string }) {
  return <span aria-hidden className="inline-block h-0.5 w-3 rounded-full align-middle" style={{ background: color }} />;
}

/** Interruttore grafico / tabella sotto ogni grafico. */
export function ChartFrame({
  title,
  subtitle,
  legend,
  table,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  legend?: React.ReactNode;
  table: React.ReactNode;
  children: React.ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="flex flex-col gap-3">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          aria-pressed={showTable}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/10 px-3 text-xs font-medium text-muted transition-colors hover:border-gold/40 hover:text-gold-light"
        >
          <Table2 size={13} aria-hidden />
          {showTable ? "Mostra grafico" : "Mostra tabella"}
        </button>
      </header>
      {legend && !showTable && <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{legend}</div>}
      {showTable ? <div className="max-h-72 overflow-y-auto rounded-xl border border-white/[0.06]">{table}</div> : children}
    </section>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-left text-xs">
      <thead className="sticky top-0 bg-surface text-muted">
        <tr>
          {head.map((h, i) => (
            <th key={h} className={cn("px-3 py-2 font-semibold", i > 0 && "text-right")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-t border-white/[0.05]">
            {r.map((c, j) => (
              <td key={j} className={cn("px-3 py-1.5 text-foreground/85", j > 0 && "text-right tabular-nums")}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// --- Barre giornaliere --------------------------------------------------------

export type BarDatum = { key: string; label: string; longLabel: string; value: number };

/** Barre verticali di una sola serie (es. iscrizioni per giorno). */
export function DailyBars({
  title,
  subtitle,
  data,
  unit,
  height = 180,
}: {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  unit: [singolare: string, plurale: string];
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const top = ticks.at(-1)!;
  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = height - M.top - M.bottom;
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(24, band - 2));
  const y = (v: number) => M.top + plotH - (v / top) * plotH;
  const words = (v: number) => `${v} ${v === 1 ? unit[0] : unit[1]}`;
  // Etichette dell'asse orizzontale: poche, senza sovrapporsi.
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 64))));
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      table={<SimpleTable head={["Giorno", unit[1]]} rows={[...data].reverse().map((d) => [d.longLabel, d.value])} />}
    >
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`${title}: ${words(total)} in totale, massimo ${max} in un giorno.`}
            onMouseLeave={() => setHover(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
                <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={AXIS_TEXT} className="tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = M.left + i * band + (band - barW) / 2;
              const h = y(0) - y(d.value);
              const r = Math.min(4, barW / 2, h);
              const y0 = y(0);
              const yt = y(d.value);
              return (
                <g key={d.key}>
                  {d.value > 0 && (
                    <path
                      d={`M${x},${y0} V${yt + r} Q${x},${yt} ${x + r},${yt} H${x + barW - r} Q${x + barW},${yt} ${x + barW},${yt + r} V${y0} Z`}
                      fill={SERIES_GOLD}
                      opacity={hover === null || hover === i ? 1 : 0.45}
                    />
                  )}
                  {i % every === 0 && (
                    <text x={x + barW / 2} y={height - 8} textAnchor="middle" fontSize={10} fill={AXIS_TEXT}>
                      {d.label}
                    </text>
                  )}
                  {/* Area sensibile più grande della barra */}
                  <rect
                    x={M.left + i * band}
                    y={M.top}
                    width={band}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onTouchStart={() => setHover(i)}
                  />
                </g>
              );
            })}
          </svg>
        )}
        {hover !== null && data[hover] && (
          <Tooltip x={M.left + hover * band + band / 2} y={y(data[hover].value)} width={width}>
            <p className="text-muted">{data[hover].longLabel}</p>
            <p className="font-semibold text-foreground">{words(data[hover].value)}</p>
          </Tooltip>
        )}
      </div>
    </ChartFrame>
  );
}

// --- Andamento iscrizioni di un torneo ---------------------------------------

export type Cumulative = { label: string; color: string; byDay: Map<number, number>; lastDay: number };

const dayLabel = (d: number) => (d === 0 ? "Giorno del torneo" : d === 1 ? "1 giorno prima" : `${d} giorni prima`);

/**
 * Iscritti accumulati, giorno per giorno, fino al torneo. L'asse orizzontale
 * conta i giorni che mancano al torneo, così due edizioni si confrontano anche
 * se cadono in date diverse.
 */
export function CumulativeLines({
  title,
  subtitle,
  series,
  maxDay,
  height = 200,
}: {
  title: string;
  subtitle?: string;
  /** Prima serie = principale. byDay: giorni prima → iscritti accumulati. */
  series: Cumulative[];
  maxDay: number;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...series.flatMap((s) => [...s.byDay.values()]));
  const ticks = niceTicks(max);
  const top = ticks.at(-1)!;
  const right = M.right + 22; // spazio per il numero a fine linea
  const plotW = Math.max(0, width - M.left - right);
  const plotH = height - M.top - M.bottom;
  const x = (d: number) => M.left + (maxDay === 0 ? plotW : ((maxDay - d) / maxDay) * plotW);
  const y = (v: number) => M.top + plotH - (v / top) * plotH;
  const days = Array.from({ length: maxDay + 1 }, (_, i) => maxDay - i);
  const tickCount = Math.max(2, Math.min(6, Math.floor(plotW / 70)));
  const xTicks = [...new Set(Array.from({ length: tickCount }, (_, i) => Math.round(maxDay - (i * maxDay) / (tickCount - 1))))];

  const pathOf = (s: Cumulative) =>
    days
      .filter((d) => d >= s.lastDay)
      .map((d, i) => `${i === 0 ? "M" : "L"}${x(d).toFixed(1)},${y(s.byDay.get(d) ?? 0).toFixed(1)}`)
      .join(" ");

  function onMove(clientX: number, target: SVGSVGElement) {
    const box = target.getBoundingClientRect();
    const px = clientX - box.left;
    if (plotW <= 0) return;
    const d = Math.round(maxDay - ((px - M.left) / plotW) * maxDay);
    setHover(Math.min(maxDay, Math.max(0, d)));
  }

  const legend =
    series.length > 1
      ? series.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <Key color={s.color} />
            {s.label}
          </span>
        ))
      : undefined;

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      legend={legend}
      table={
        <SimpleTable
          head={["Giorni al torneo", ...series.map((s) => s.label)]}
          rows={days.map((d) => [dayLabel(d), ...series.map((s) => (d >= s.lastDay ? s.byDay.get(d) ?? 0 : "—"))])}
        />
      }
    >
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`${title}. ${series.map((s) => `${s.label}: ${s.byDay.get(s.lastDay) ?? 0} iscritti`).join("; ")}.`}
            onMouseMove={(e) => onMove(e.clientX, e.currentTarget)}
            onTouchStart={(e) => onMove(e.touches[0].clientX, e.currentTarget)}
            onTouchMove={(e) => onMove(e.touches[0].clientX, e.currentTarget)}
            onMouseLeave={() => setHover(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={width - right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
                <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={AXIS_TEXT} className="tabular-nums">
                  {t}
                </text>
              </g>
            ))}
            {xTicks.map((d) => (
              <text
                key={d}
                x={x(d)}
                y={height - 8}
                textAnchor={d === maxDay ? "start" : d === 0 ? "end" : "middle"}
                fontSize={10}
                fill={AXIS_TEXT}
              >
                {d === 0 ? "torneo" : `−${d} g`}
              </text>
            ))}
            {hover !== null && (
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + plotH} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />
            )}
            {/* La serie principale per ultima, sopra le altre */}
            {[...series].reverse().map((s) => (
              <g key={s.label}>
                <path d={pathOf(s)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                <circle cx={x(s.lastDay)} cy={y(s.byDay.get(s.lastDay) ?? 0)} r={4} fill={s.color} stroke={SURFACE} strokeWidth={2} />
                {hover !== null && hover >= s.lastDay && (
                  <circle cx={x(hover)} cy={y(s.byDay.get(hover) ?? 0)} r={4} fill={s.color} stroke={SURFACE} strokeWidth={2} />
                )}
              </g>
            ))}
            {/* Numero a fine linea solo per la serie principale */}
            {series[0] && (
              <text
                x={x(series[0].lastDay) + 8}
                y={y(series[0].byDay.get(series[0].lastDay) ?? 0)}
                dy="0.32em"
                fontSize={11}
                fontWeight={600}
                fill="#f5f2ea"
                className="tabular-nums"
              >
                {series[0].byDay.get(series[0].lastDay) ?? 0}
              </text>
            )}
          </svg>
        )}
        {hover !== null && (
          <Tooltip x={x(hover)} y={M.top} width={width} inside>
            <p className="mb-1 text-muted">{dayLabel(hover)}</p>
            {series.map((s) => (
              <p key={s.label} className="flex items-center gap-2 text-foreground">
                <Key color={s.color} />
                <span className="text-foreground/80">{s.label}</span>
                <span className="ml-auto pl-3 font-semibold tabular-nums">{hover >= s.lastDay ? s.byDay.get(hover) ?? 0 : "—"}</span>
              </p>
            ))}
          </Tooltip>
        )}
      </div>
    </ChartFrame>
  );
}
