"use client";

import { useSyncExternalStore } from "react";

// Preferenza «Riduci movimento» del dispositivo, senza errori di idratazione
// (audit A1). useReducedMotion() di framer-motion vale null sul server e true
// nel browser fin dal primo disegno: la pagina disegnata dal server e quella
// del browser non combaciavano e React rigenerava tutto, cancellando anche il
// segno del disclaimer 18+. Qui il primo disegno usa sempre «false» come il
// server, poi React aggiorna subito con la preferenza vera.
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useReducedMotionSafe(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false
  );
}
