import { Snowflake } from "lucide-react";
import { SnowCanvas } from "@/components/theme/SnowCanvas";

// Sfondo natalizio delle pagine dei tornei della XMas Series (vedi
// src/lib/temi.ts). Copre tutta la scheda del torneo, dietro ai contenuti:
// - cielo notturno blu profondo, con la luce della luna in alto a destra;
// - stelle (alcune brillano) e neve che cade, ferme rispetto allo schermo
//   mentre la pagina scorre;
// - un filo di luci sotto l'header;
// - in fondo, colline innevate con gli abeti.
// Tutto è decorativo (aria-hidden) e non riceve clic.

// Numeri pseudo-casuali ma sempre uguali (stesso disegno sul server e nel
// browser, nessuna differenza tra una visita e l'altra).
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const STARS = (() => {
  const r = seeded(20261218);
  return Array.from({ length: 90 }, (_, i) => {
    const y = Math.pow(r(), 1.6) * 760; // più fitte in alto
    return {
      x: +(r() * 1000).toFixed(1),
      y: +y.toFixed(1),
      r: +(0.5 + r() * 1.1).toFixed(2),
      o: +(0.35 + r() * 0.55 * (1 - y / 1100)).toFixed(2),
      twinkle: i % 5 === 0,
      delay: +(r() * 6).toFixed(2),
    };
  });
})();

export function Stars() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
      {STARS.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#eaf1ff"
          opacity={s.o}
          className={s.twinkle ? "xmas-twinkle" : "xmas-star-still"}
          style={s.twinkle ? { animationDelay: `-${s.delay}s` } : undefined}
        />
      ))}
    </svg>
  );
}

// Filo di luci a festoni: il filo è un SVG che si allarga con lo schermo, le
// lampadine sono elementi a parte (non si deformano).
const BULB_COLORS = ["#ffcf6b", "#e9f2ff", "#ff7a59", "#e9f2ff"];

function Garland({ swags, className }: { swags: number; className?: string }) {
  const depth = 22;
  const perSwag = 3;
  const path = Array.from({ length: swags }, (_, i) => {
    const x0 = (i / swags) * 1000;
    const x1 = ((i + 1) / swags) * 1000;
    const mx = (x0 + x1) / 2;
    return `${i === 0 ? `M${x0},2` : ""} Q${mx},${depth * 2 - 2} ${x1},2`;
  }).join(" ");

  const bulbs: { left: number; top: number; color: string; delay: number }[] = [];
  for (let i = 0; i < swags; i++) {
    for (let k = 1; k <= perSwag; k++) {
      const t = k / (perSwag + 1);
      // Punto sulla curva quadratica (y: 2 → 2·depth−2 → 2).
      const y = (1 - t) * (1 - t) * 2 + 2 * (1 - t) * t * (depth * 2 - 2) + t * t * 2;
      bulbs.push({
        left: ((i + t) / swags) * 100,
        top: y,
        color: BULB_COLORS[(i * perSwag + k) % BULB_COLORS.length],
        delay: ((i * 7 + k * 3) % 10) * 0.37,
      });
    }
  }

  return (
    <div className={className}>
      <svg className="absolute inset-x-0 top-0 h-[44px] w-full" viewBox="0 0 1000 44" preserveAspectRatio="none">
        <path d={path} fill="none" stroke="rgba(20,32,26,0.95)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {bulbs.map((b, i) => (
        <span
          key={i}
          className="xmas-bulb absolute h-[9px] w-[6px] -translate-x-1/2 rounded-b-full rounded-t-[2px]"
          style={
            {
              left: `${b.left}%`,
              top: `${b.top + 1}px`,
              "--bulb": b.color,
              animationDelay: `-${b.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

// Abeti stilizzati: tre livelli di rami.
function tree(x: number, base: number, h: number) {
  const w = h * 0.42;
  const tiers = [
    [0, 0.36, 1],
    [0.26, 0.64, 0.78],
    [0.52, 1, 0.56],
  ];
  return tiers
    .map(([from, to, scale]) => {
      const yTop = base - h * to;
      const yBot = base - h * from;
      const half = (w * scale) / 2;
      return `M${x},${yTop.toFixed(1)} L${(x + half).toFixed(1)},${yBot.toFixed(1)} L${(x - half).toFixed(1)},${yBot.toFixed(1)} Z`;
    })
    .join(" ");
}

const TREES = (() => {
  const r = seeded(24012027);
  const list: string[] = [];
  for (let i = 0; i < 26; i++) {
    const x = 20 + r() * 1400;
    // Altezza della collina di fondo in quel punto (stessa forma del path).
    const hill = 120 - 28 * Math.sin((x / 1440) * Math.PI * 2.2 + 0.6) - 14 * Math.sin((x / 1440) * Math.PI * 5.3);
    list.push(tree(x, hill + 6, 26 + r() * 34));
  }
  return list.join(" ");
})();

function hillPath(base: number, a1: number, f1: number, p1: number, a2: number, f2: number) {
  const pts: string[] = [];
  for (let x = 0; x <= 1440; x += 24) {
    const y = base - a1 * Math.sin((x / 1440) * Math.PI * f1 + p1) - a2 * Math.sin((x / 1440) * Math.PI * f2);
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M0,220 L${pts.join(" L")} L1440,220 Z`;
}

function Landscape() {
  return (
    <svg
      className="absolute inset-x-0 bottom-0 h-[130px] w-full sm:h-[180px] lg:h-[210px]"
      viewBox="0 0 1440 220"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="xmas-snow-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b3463" />
          <stop offset="1" stopColor="#0a1530" />
        </linearGradient>
        <linearGradient id="xmas-snow-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fb6dc" stopOpacity="0.34" />
          <stop offset="0.35" stopColor="#3b5584" stopOpacity="0.5" />
          <stop offset="1" stopColor="#08080a" />
        </linearGradient>
      </defs>
      <path d={hillPath(120, 28, 2.2, 0.6, 14, 5.3)} fill="url(#xmas-snow-back)" opacity="0.9" />
      <path d={TREES} fill="#081226" opacity="0.95" />
      <path d={hillPath(176, 18, 1.6, 2.1, 9, 4.1)} fill="url(#xmas-snow-front)" />
      <path
        d={hillPath(176, 18, 1.6, 2.1, 9, 4.1).replace(/^M0,220 L/, "M").replace(/ L1440,220 Z$/, "")}
        fill="none"
        stroke="rgba(226,236,255,0.35)"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function XmasBackdrop() {
  return (
    <div aria-hidden="true" className="xmas-backdrop pointer-events-none absolute inset-0 [overflow:clip]">
      {/* Cielo */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0b2048_0%,#081834_28%,#061127_58%,#050b1c_85%,#08080a_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(900px_520px_at_85%_-4%,rgba(168,198,255,0.2),transparent_62%),radial-gradient(760px_520px_at_-6%_30%,rgba(46,96,190,0.16),transparent_65%),radial-gradient(700px_380px_at_50%_-8%,rgba(201,162,39,0.08),transparent_65%)]" />

      {/* Stelle e neve: restano ferme rispetto allo schermo */}
      <div className="sticky top-0 h-screen w-full">
        <Stars />
        <SnowCanvas className="absolute inset-0 h-full w-full" />
      </div>

      {/* Luci sotto l'header */}
      <Garland swags={5} className="absolute inset-x-0 top-[calc(var(--header-h)-2px)] h-12 sm:hidden" />
      <Garland swags={9} className="absolute inset-x-0 top-[calc(var(--header-h)+2px)] hidden h-12 sm:block lg:hidden" />
      <Garland swags={14} className="absolute inset-x-0 top-[calc(var(--header-h)+2px)] hidden h-12 lg:block" />

      {/* Colline innevate in fondo */}
      <Landscape />
    </div>
  );
}

// Etichetta della serie, nella riga in alto della scheda.
export function XmasBadge() {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[#a9c4ff]/25 bg-[linear-gradient(135deg,rgba(120,160,240,0.18),rgba(40,70,140,0.12))] px-4 py-1.5 text-sm font-semibold text-[#dbe7ff] shadow-[0_0_24px_-8px_rgba(150,190,255,0.6)]">
      <Snowflake size={15} className="text-[#bcd3ff]" />
      XMas Series
    </span>
  );
}
