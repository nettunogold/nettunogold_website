import { getSupabase } from "@/lib/supabase/client";
import { buildXlsx, downloadFile, XLSX_MIME } from "./xlsx";

// Dati del pannello /admin. Ogni funzione del database controlla che chi la
// chiama sia admin: senza permesso risponde "not_admin".

export type AdminEvent = {
  key: string;
  slug: string;
  title: string;
  starts_at: string;
  registrations_open: boolean;
  removed: boolean;
  published: boolean;
  registered_count: number;
};

export type AdminRegistration = {
  user_id: string | null;
  // registered = iscritto · removed = tolto dal club · cancelled = ha annullato lui
  status: "registered" | "removed" | "cancelled";
  source: "web" | "app";
  registered_at: string;
  cancelled_at: string | null;
  first_name: string | null;
  last_name: string | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  account_status: "active" | "blocked" | null;
  possible_duplicate: boolean;
};

export type AdminPlayer = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  account_status: "active" | "blocked";
  admin_note: string | null;
  created_at: string;
  active_registrations: number;
  possible_duplicate: boolean;
};

export type AdminOverview = {
  today: string;
  registrations_7d: number;
  registrations_prev_7d: number;
  cancellations_7d: number;
  players_total: number;
  players_new_7d: number;
  players_new_prev_7d: number;
  upcoming_events: number;
  upcoming_registered: number;
  /** Ultimi 30 giorni, dal più vecchio a oggi. */
  daily: { day: string; registrations: number; players: number }[];
};

/** Iscrizioni valide per "giorni prima del torneo" (d = 0: il giorno stesso). */
export type DaysBeforePoint = { d: number; n: number };

export type EventTimeline = {
  starts_at: string;
  points: DaysBeforePoint[];
  cancelled: number;
  previous: { key: string; title: string; starts_at: string; points: DaysBeforePoint[] } | null;
};

export type AuditEntry = {
  at: string;
  action: "remove_registration" | "restore_registration" | "block" | "unblock" | string;
  admin_name: string | null;
  target_name: string | null;
  event_title: string | null;
  details: { reason?: string | null; note?: string | null; title?: string; published?: boolean } | null;
};

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export async function isAdmin(): Promise<boolean> {
  return call<boolean>("is_admin");
}

export const adminEvents = () => call<AdminEvent[]>("admin_events");
export const adminOverview = () => call<AdminOverview>("admin_overview");
export const adminEventTimeline = (eventKey: string) => call<EventTimeline>("admin_event_timeline", { p_event_key: eventKey });
export const adminEventRegistrations = (eventKey: string) =>
  call<AdminRegistration[]>("admin_event_registrations", { p_event_key: eventKey });
export const adminSearchPlayers = (query: string) => call<AdminPlayer[]>("admin_search_players", { p_query: query });
export const adminAuditLog = () => call<AuditEntry[]>("admin_audit_log", { p_limit: 150 });
export const adminRemoveRegistration = (eventKey: string, userId: string, reason?: string) =>
  call<void>("admin_remove_registration", { p_event_key: eventKey, p_user_id: userId, p_reason: reason ?? null });
export const adminRestoreRegistration = (eventKey: string, userId: string) =>
  call<void>("admin_restore_registration", { p_event_key: eventKey, p_user_id: userId });
export const adminSetBlocked = (userId: string, blocked: boolean, note?: string) =>
  call<void>("admin_set_blocked", { p_user_id: userId, p_blocked: blocked, p_note: note ?? null });

// --- Formattazione -----------------------------------------------------------

const rome = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", ...opts });

/** 2026-11-28T19:00:00Z → "28/11/2026" (ora italiana) */
export const fmtDate = (iso: string) => rome({ day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
/** → "20:00" */
export const fmtTime = (iso: string) => rome({ hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
/** → "28/11/2026 20:00" */
export const fmtDateTime = (iso: string) => `${fmtDate(iso)} ${fmtTime(iso)}`;
/** Data di nascita AAAA-MM-GG → GG/MM/AAAA */
export const fmtBirth = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
/** → "sab 28 nov · 20:00" */
export const fmtEventShort = (iso: string) =>
  `${rome({ weekday: "short", day: "numeric", month: "short" }).format(new Date(iso))} · ${fmtTime(iso)}`;

// --- Excel -------------------------------------------------------------------

// ⚠️ COLONNE FISSE: non cambiare ordine o nomi. Il file è pensato per essere
// importato in futuro nel gestionale del club. Nuove colonne solo in fondo.
export const EXPORT_COLUMNS = [
  "Torneo",
  "Data torneo",
  "Ora torneo",
  "Cognome",
  "Nome",
  "Data di nascita",
  "Telefono",
  "Email",
  "Iscritto il",
  "Provenienza",
  "ID giocatore",
] as const;

const EXPORT_WIDTHS = [28, 12, 10, 18, 16, 14, 16, 30, 17, 11, 38];

export function exportRegistrations(event: AdminEvent, regs: AdminRegistration[]) {
  const rows = regs
    .filter((r) => r.status === "registered")
    .map((r) => [
      event.title,
      fmtDate(event.starts_at),
      fmtTime(event.starts_at),
      r.last_name ?? "",
      r.first_name ?? "",
      fmtBirth(r.birth_date),
      r.phone ?? "",
      r.email ?? "",
      fmtDateTime(r.registered_at),
      r.source === "app" ? "App" : "Sito",
      r.user_id ?? "",
    ]);
  const bytes = buildXlsx("Iscritti", [...EXPORT_COLUMNS], rows, EXPORT_WIDTHS);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(event.starts_at));
  downloadFile(bytes, `iscritti-${date}-${event.slug}.xlsx`, XLSX_MIME);
}

export function adminErrorMessage(err: unknown): string {
  const msg = ((err ?? {}) as { message?: string }).message ?? "";
  if (msg.includes("not_admin")) return "Il tuo account non ha accesso a questo pannello.";
  if (msg.includes("cannot_block_self")) return "Non puoi bloccare il tuo stesso account.";
  if (msg.includes("registration_not_found")) return "Iscrizione non trovata: forse è già stata modificata. Aggiorna la pagina.";
  if (msg.includes("player_not_found")) return "Giocatore non trovato.";
  if (msg.includes("event_not_found")) return "Torneo non trovato: forse è stato eliminato. Aggiorna la pagina.";
  if (/fetch|network/i.test(msg)) return "Connessione non riuscita. Controlla la rete e riprova.";
  return "Qualcosa non ha funzionato. Riprova tra poco.";
}
