"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getImageProps } from "next/image";
import { cn } from "@/lib/utils";

// Sfondo di una riga della lista Tornei tinto con il colore più presente
// nella locandina, scurito e sfumato.
// Il colore si calcola nel browser da una copia piccolissima della
// locandina (64 px, passata dall'ottimizzatore di immagini del sito, quindi
// stesso dominio): si contano i pixel colorati per tonalità e vince la
// tonalità più presente. I pixel scuri pesano un po' di più di quelli
// chiari: lo sfondo conta più delle scritte (es. locandina verde con le
// scritte oro → verde). Grigi puri e bianchi non contano. Il risultato
// resta in memoria (e nella sessione), così tornando sulla pagina il colore
// c'è subito. Se la locandina è tutta grigia, niente tinta.

type Tint = { h: number; s: number } | null;

const memory = new Map<string, Tint>();
const STORAGE_KEY = "ng-poster-tint";

function readStorage(): Record<string, Tint> {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, Tint>;
  } catch {
    return {};
  }
}

function saveStorage(src: string, tint: Tint) {
  try {
    const all = readStorage();
    all[src] = tint;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Sessione piena o non disponibile: pazienza, si ricalcola.
  }
}

function rgbToHsl(r: number, g: number, b: number) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l, d };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l, d };
}

const BUCKETS = 24; // tonalità a spicchi di 15°

function dominantTint(img: HTMLImageElement): Tint {
  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const weight = new Array<number>(BUCKETS).fill(0);
  const sumX = new Array<number>(BUCKETS).fill(0);
  const sumY = new Array<number>(BUCKETS).fill(0);
  const sumS = new Array<number>(BUCKETS).fill(0);
  let colored = 0;
  for (let i = 0; i < data.length; i += 4) {
    const { h, s, l, d } = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    // d = distanza tra il canale più forte e il più debole: sotto 0,04 è
    // un grigio (anche scurissimo), e la sua tonalità non vuol dire nulla.
    if (d < 0.04 || l > 0.92) continue;
    colored++;
    const w = 1 - 0.7 * l;
    const b = Math.floor(h / (360 / BUCKETS)) % BUCKETS;
    weight[b] += w;
    // Media delle tonalità sul cerchio (seno/coseno), non aritmetica.
    sumX[b] += Math.cos((h * Math.PI) / 180) * w;
    sumY[b] += Math.sin((h * Math.PI) / 180) * w;
    sumS[b] += s * w;
  }
  // Meno del 6% di pixel colorati: locandina in bianco e nero.
  if (colored < size * size * 0.06) return null;

  // Spicchio vincente insieme ai due vicini (una tonalità a cavallo di due
  // spicchi non viene divisa a metà).
  let best = 0;
  let bestScore = -1;
  for (let b = 0; b < BUCKETS; b++) {
    const score = weight[b] + 0.5 * (weight[(b + 1) % BUCKETS] + weight[(b + BUCKETS - 1) % BUCKETS]);
    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }
  let x = 0;
  let y = 0;
  let s = 0;
  let w = 0;
  for (const b of [best - 1, best, best + 1].map((v) => (v + BUCKETS) % BUCKETS)) {
    x += sumX[b];
    y += sumY[b];
    s += sumS[b];
    w += weight[b];
  }
  const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return { h: Math.round(h), s: Math.round(Math.min(Math.max((s / w) * 100, 40), 58)) };
}

function smallPosterUrl(src: string): string {
  const { props } = getImageProps({ src, alt: "", width: 64, height: 64, sizes: "64px" });
  return props.src;
}

// Piccolo archivio condiviso: le card si iscrivono e vengono avvisate quando
// il colore di una locandina è pronto.
const listeners = new Set<() => void>();
const pending = new Set<string>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function store(src: string, tint: Tint) {
  memory.set(src, tint);
  pending.delete(src);
  listeners.forEach((listener) => listener());
}

function ensureTint(src: string) {
  if (memory.has(src) || pending.has(src)) return;
  const stored = readStorage();
  if (src in stored) {
    store(src, stored[src]);
    return;
  }
  pending.add(src);
  const img = new window.Image();
  img.decoding = "async";
  img.onload = () => {
    let result: Tint = null;
    try {
      result = dominantTint(img);
    } catch {
      result = null;
    }
    saveStorage(src, result);
    store(src, result);
  };
  img.onerror = () => store(src, null);
  img.src = smallPosterUrl(src);
}

function usePosterTint(src: string): Tint | undefined {
  useEffect(() => ensureTint(src), [src]);
  return useSyncExternalStore(
    subscribe,
    () => memory.get(src),
    () => undefined
  );
}

// Strato da mettere dentro la card (che deve avere "isolate" o comunque
// creare un contesto di sovrapposizione): sta sotto al contenuto.
export function PosterTint({ src, className }: { src: string; className?: string }) {
  const tint = usePosterTint(src);
  const style: React.CSSProperties | undefined = tint
    ? {
        backgroundImage: [
          `radial-gradient(120% 140% at 0% 50%, hsl(${tint.h} ${tint.s}% 26% / 0.42), transparent 60%)`,
          `linear-gradient(100deg, hsl(${tint.h} ${tint.s}% 15% / 0.85) 0%, hsl(${tint.h} ${tint.s}% 10% / 0.55) 45%, hsl(${tint.h} ${tint.s}% 7% / 0.2) 100%)`,
        ].join(","),
        boxShadow: `inset 0 0 0 1px hsl(${tint.h} ${tint.s}% 60% / 0.14)`,
      }
    : undefined;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-700 ease-out",
        tint ? "opacity-100" : "opacity-0",
        className
      )}
      style={style}
    />
  );
}
