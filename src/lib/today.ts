// Data di oggi (AAAA-MM-GG) secondo l'ora italiana. Con toISOString() si
// userebbe l'ora UTC: tra mezzanotte e l'1/le 2 di notte in Italia
// risulterebbe ancora "ieri" (e i tornei del giorno prima resterebbero
// visibili come "in programma").
export function todayISO(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

const romeParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Data (AAAA-MM-GG) e orario (HH:MM) in ora italiana di un istante. */
export function romeDateTime(iso: string): { date: string; time: string } {
  const parts = Object.fromEntries(romeParts.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
