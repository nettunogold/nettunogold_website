// Temi stagionali delle pagine dei tornei.
//
// Nettuno XMas Series 2026/27: dall'Evento #01 (8/Max Event, 18/12/2026)
// alla fine del Main Event (24/01/2027). Ogni torneo che si gioca in questi
// giorni, e ogni multi-day che li tocca, ha la pagina con il tema natalizio
// (cielo notturno, neve che cade, luci). Finita la serie il tema sparisce da
// solo. Per una nuova edizione basta cambiare le due date.
export const XMAS_SERIES = { from: "2026-12-18", to: "2027-01-24" } as const;

export type PageTheme = "xmas";

// Tema di un torneo singolo, dalla sua data (AAAA-MM-GG).
export function themeForDate(date: string): PageTheme | undefined {
  return date >= XMAS_SERIES.from && date <= XMAS_SERIES.to ? "xmas" : undefined;
}

// Tema di un multi-day: basta che una parte delle sue date cada nella serie.
export function themeForRange(start: string, end: string): PageTheme | undefined {
  return start <= XMAS_SERIES.to && end >= XMAS_SERIES.from ? "xmas" : undefined;
}
