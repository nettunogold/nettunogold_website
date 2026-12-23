"use client";

import { useEffect, useRef } from "react";

// Neve che cade, disegnata su un <canvas> (un solo elemento, nessun nodo per
// fiocco). Tre profondità: lontani piccoli e lenti, vicini più grandi, più
// veloci e sfumati. Ogni fiocco è un'immagine già pronta (sprite) copiata
// con drawImage: costa poco anche sul telefono.
// - Con «riduci movimento» attivo si disegna un solo fotogramma, fermo.
// - Con la scheda nascosta l'animazione si ferma.
// - Il numero di fiocchi dipende dalla superficie dello schermo.

type Flake = {
  x: number;
  y: number;
  r: number;
  speed: number;
  sway: number;
  phase: number;
  alpha: number;
  layer: 0 | 1 | 2;
};

const LAYERS = [
  { rMin: 0.6, rMax: 1.3, speed: [14, 24], alpha: [0.3, 0.55], share: 0.5 },
  { rMin: 1.3, rMax: 2.2, speed: [26, 40], alpha: [0.5, 0.8], share: 0.35 },
  { rMin: 2.4, rMax: 3.6, speed: [44, 62], alpha: [0.45, 0.75], share: 0.15 },
] as const;

function makeSprite(radius: number, soft: boolean): HTMLCanvasElement {
  const size = Math.ceil(radius * (soft ? 6 : 4));
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(soft ? 0.18 : 0.35, "rgba(240,246,255,0.85)");
  grad.addColorStop(soft ? 0.5 : 0.7, "rgba(210,225,255,0.25)");
  grad.addColorStop(1, "rgba(200,220,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

// "density": moltiplicatore del numero di fiocchi (1 = pagina intera).
export function SnowCanvas({ className, density = 1 }: { className?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Sprite a 3 dimensioni per profondità, generati una volta.
    const sprites = LAYERS.map((l, i) => makeSprite(l.rMax * 2, i === 2));

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = 0;
    let wind = 0;
    let windTarget = 0;
    let windTimer = 0;

    const newFlake = (anywhere: boolean): Flake => {
      const pick = Math.random();
      const layer = (pick < LAYERS[0].share ? 0 : pick < LAYERS[0].share + LAYERS[1].share ? 1 : 2) as 0 | 1 | 2;
      const l = LAYERS[layer];
      const r = rand(l.rMin, l.rMax);
      return {
        x: rand(-20, width + 20),
        y: anywhere ? rand(-20, height) : rand(-40, -8),
        r,
        speed: rand(l.speed[0], l.speed[1]),
        sway: rand(8, 22) * (layer + 1) * 0.5,
        phase: rand(0, Math.PI * 2),
        alpha: rand(l.alpha[0], l.alpha[1]),
        layer,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Circa un fiocco ogni 9.000 px² (tra 60 e 190): il minimo conta sul
      // telefono, dove lo schermo è piccolo.
      const target = Math.round(Math.max(60, Math.min(190, (width * height) / 9000)) * density);
      if (flakes.length > target) flakes = flakes.slice(0, target);
      while (flakes.length < target) flakes.push(newFlake(true));
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        const sprite = sprites[f.layer];
        const size = f.r * (f.layer === 2 ? 6 : 4);
        const x = f.x + Math.sin(t / 1000 + f.phase) * f.sway;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, x - size / 2, f.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    };

    const step = (now: number) => {
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      // Vento leggero che cambia piano piano.
      windTimer -= dt;
      if (windTimer <= 0) {
        windTarget = rand(-14, 14);
        windTimer = rand(4, 9);
      }
      wind += (windTarget - wind) * Math.min(dt * 0.4, 1);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.x += wind * (0.4 + f.layer * 0.3) * dt;
        if (f.y > height + 12 || f.x < -40 || f.x > width + 40) flakes[i] = newFlake(false);
      }
      draw(now);
      raf = requestAnimationFrame(step);
    };

    const start = () => {
      if (reduce || raf) return;
      last = 0;
      raf = requestAnimationFrame(step);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    if (reduce) draw(0);
    else start();

    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) draw(0);
    });
    ro.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [density]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
