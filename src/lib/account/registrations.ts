import { getSupabase } from "@/lib/supabase/client";

// Iscrizioni ai tornei. Le regole (profilo completo, account bloccato,
// iscrizioni aperte, torneo non ancora iniziato) stanno nel database, nelle
// funzioni register_for_event e cancel_registration.

export type DbEvent = {
  key: string;
  slug: string;
  title: string;
  starts_at: string;
  registrations_open: boolean;
  removed: boolean;
};

export type RegistrationStatus = "registered" | "cancelled" | "removed";

export type MyRegistration = {
  status: RegistrationStatus;
  created_at: string;
  event: DbEvent;
};

const EVENT_COLUMNS = "key, slug, title, starts_at, registrations_open, removed";

/** Torneo come lo vede il database (aggiornato a ogni pubblicazione). */
export async function fetchEvent(eventKey: string): Promise<DbEvent | null> {
  const { data, error } = await getSupabase().from("events").select(EVENT_COLUMNS).eq("key", eventKey).maybeSingle<DbEvent>();
  if (error) throw error;
  return data;
}

/** Stato dell'iscrizione dell'utente collegato a un torneo, o null. */
export async function fetchMyStatus(eventKey: string, userId: string): Promise<RegistrationStatus | null> {
  const { data, error } = await getSupabase()
    .from("registrations")
    .select("status")
    .eq("event_key", eventKey)
    .eq("user_id", userId)
    .maybeSingle<{ status: RegistrationStatus }>();
  if (error) throw error;
  return data?.status ?? null;
}

export async function registerForEvent(eventKey: string) {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("register_for_event", { p_event_key: eventKey, p_source: "web" });
  if (error) throw error;
  // Nessuna email di conferma per ora: la quota Brevo gratuita (300/giorno) è
  // riservata ai codici di accesso. La funzione `registration-email` resta pronta
  // per quando ci sarà un piano email più ampio (vedi idee-e-iniziative.md).
}

export async function cancelRegistration(eventKey: string) {
  const { error } = await getSupabase().rpc("cancel_registration", { p_event_key: eventKey });
  if (error) throw error;
}

/**
 * Iscrizioni attive dell'utente. Non si mostrano le annullate e nemmeno quelle
 * ai tornei eliminati dal club: un torneo eliminato sparisce dal sito senza
 * lasciare traccia (se il club lo rimette, l'iscrizione ricompare).
 */
export async function fetchMyRegistrations(userId: string): Promise<MyRegistration[]> {
  const { data, error } = await getSupabase()
    .from("registrations")
    .select(`status, created_at, event:events!inner(${EVENT_COLUMNS})`)
    .eq("user_id", userId)
    .neq("status", "cancelled")
    .returns<MyRegistration[]>();
  if (error) throw error;
  return (data ?? [])
    .filter((r) => !r.event.removed)
    .sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at));
}

/** Quante iscrizioni a tornei non ancora iniziati ha l'utente. */
export async function countUpcomingRegistrations(userId: string): Promise<number> {
  const now = Date.now();
  const list = await fetchMyRegistrations(userId);
  return list.filter((r) => r.status === "registered" && new Date(r.event.starts_at).getTime() > now).length;
}

/** Messaggi in italiano per gli errori delle funzioni di iscrizione. */
export function registrationErrorMessage(err: unknown): string | null {
  const msg = ((err ?? {}) as { message?: string }).message ?? "";
  if (msg.includes("account_blocked")) return "Il tuo account è sospeso. Per informazioni contatta il club.";
  if (msg.includes("registrations_closed")) return "Le iscrizioni online per questo torneo sono chiuse.";
  if (msg.includes("event_started")) return "Il torneo è già iniziato: le iscrizioni online sono chiuse.";
  if (msg.includes("event_not_found")) return "Questo torneo non è più disponibile.";
  if (msg.includes("removed_by_club")) return "La tua iscrizione a questo torneo è stata annullata dal club. Per informazioni contattaci.";
  return null;
}

/** Data e ora del torneo in italiano, es. "sabato 28 novembre · 20:00". */
export function formatEventStart(iso: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long" }).format(d);
  const time = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" }).format(d);
  return `${day} · ${time}`;
}

/** Percorso a cui tornare dopo l'accesso: pagine dei tornei o pannello /admin. */
export function safeNextPath(raw: string | null): string | null {
  return raw && (/^\/eventi\/[a-z0-9-]+$/.test(raw) || /^\/admin(\/[a-z-]+)?$/.test(raw)) ? raw : null;
}
