import { getSupabase } from "@/lib/supabase/client";

// Dati del profilo e accesso alla tabella "profiles".
// La regola "profilo completo" NON sta qui ma nel database
// (funzione profile_missing_fields): il sito chiede solo quali campi mancano.

export type Profile = {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  birth_date: string | null; // AAAA-MM-GG
  phone: string | null;
  privacy_accepted_at: string | null;
  marketing_consent: boolean;
  completed_at: string | null;
  status: "active" | "blocked";
};

/** Chiavi restituite da profile_missing_fields() nel database. */
export type ProfileField = "first_name" | "last_name" | "birth_date" | "phone" | "email" | "privacy";

const COLUMNS =
  "id, email, first_name, last_name, birth_date, phone, privacy_accepted_at, marketing_consent, completed_at, status";

export async function loadProfile(userId: string): Promise<{ profile: Profile; missing: ProfileField[] }> {
  const supabase = getSupabase();
  const [profileRes, missingRes] = await Promise.all([
    supabase.from("profiles").select(COLUMNS).eq("id", userId).single<Profile>(),
    supabase.rpc("my_missing_fields"),
  ]);
  if (profileRes.error) throw profileRes.error;
  if (missingRes.error) throw missingRes.error;
  return { profile: profileRes.data, missing: (missingRes.data ?? []) as ProfileField[] };
}

export type ProfileUpdate = Partial<
  Pick<Profile, "first_name" | "last_name" | "birth_date" | "phone" | "privacy_accepted_at" | "marketing_consent">
>;

export async function updateProfile(userId: string, changes: ProfileUpdate) {
  const { error } = await getSupabase().from("profiles").update(changes).eq("id", userId);
  if (error) throw error;
}

export async function deleteMyAccount() {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;
  await supabase.auth.signOut({ scope: "local" });
}

/**
 * Porta un numero al formato internazionale (+393331234567).
 * Senza prefisso si assume l'Italia. Restituisce null se non è valido.
 */
export function normalizePhone(raw: string): string | null {
  let s = raw.replace(/[\s.\-()/]/g, "");
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  if (!s.startsWith("+")) s = `+39${s}`;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

/** +393331234567 → +39 333 123 4567 (solo per la visualizzazione). */
export function formatPhone(phone: string): string {
  const m = /^\+39(\d{3})(\d{3})(\d+)$/.exec(phone);
  return m ? `+39 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

/** Messaggio in italiano per gli errori di Supabase. */
/**
 * Riga tecnica breve (codice e messaggio originale) da mostrare sotto un
 * errore generico: serve a capire la causa quando il giocatore o l'admin la
 * riferiscono al club.
 */
export function technicalDetail(err: unknown): string {
  const e = (err ?? {}) as { message?: string; code?: string; status?: number; name?: string };
  const parts = [e.code, e.status ? `HTTP ${e.status}` : null, e.message ?? e.name ?? String(err)].filter(Boolean);
  return parts.join(" · ").slice(0, 180);
}

export function errorMessage(err: unknown): string {
  const e = (err ?? {}) as { message?: string; code?: string; status?: number };
  const msg = e.message ?? "";
  if (msg.includes("underage")) return "Per creare un account devi essere maggiorenne.";
  if (msg.includes("invalid_birth_date")) return "La data di nascita non è valida.";
  if (msg.includes("locked_fields")) return "Nome, cognome e data di nascita li può correggere solo il club: contattaci.";
  if (e.code === "23505" && msg.includes("phone")) return "Questo numero di telefono è già associato a un altro account.";
  if (msg.includes("profiles_phone_format")) return "Il numero di telefono non è valido.";
  if (/token has expired|invalid.*otp|otp.*invalid|token.*invalid/i.test(msg))
    return "Codice errato o scaduto. Controlla l'ultima email ricevuta o richiedi un nuovo codice.";
  if (/captcha/i.test(msg)) return "Controllo anti-bot non riuscito. Riprova.";
  if (/rate limit|too many|security purposes/i.test(msg))
    return "Troppe richieste in poco tempo. Attendi un minuto e riprova.";
  if (/invalid.*email|email.*invalid/i.test(msg)) return "L'indirizzo email non è valido.";
  if (/already.*registered|already been registered|email_exists/i.test(msg))
    return "Questa email è già usata da un altro account.";
  if (/fetch|network/i.test(msg)) return "Connessione non riuscita. Controlla la rete e riprova.";
  return "Qualcosa non ha funzionato. Riprova tra poco.";
}
