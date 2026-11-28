import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Unico punto di accesso a Supabase dal browser. Tutto il resto del sito passa
// da qui, così un domani si può cambiare fornitore toccando pochi file.
//
// Usa solo la chiave pubblica (publishable): cosa può leggere o scrivere ogni
// utente lo decidono le regole del database (Row Level Security), non il sito.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Falso se mancano le variabili d'ambiente (es. deploy senza configurazione). */
export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!url || !key) throw new Error("Supabase non configurato: mancano le variabili NEXT_PUBLIC_SUPABASE_*");
  client ??= createClient(url, key, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}
