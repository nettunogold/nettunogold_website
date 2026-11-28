// Copia l'elenco dei tornei (content/eventi/) nel database delle iscrizioni.
// Parte da solo prima di ogni build ("prebuild" in package.json), quindi a
// ogni «Pubblica sul sito»: lo staff non deve fare niente in più.
//
// Serve la chiave segreta di Supabase (SUPABASE_SECRET_KEY), impostata solo
// su Netlify e, per le prove, in .env.local. Senza chiave lo script avvisa e
// non blocca la build (es. build in locale senza configurazione).

import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { getEvents } from "@/lib/data/events";

// In locale legge .env.local (su Netlify le variabili arrivano dall'ambiente).
function loadLocalEnv() {
  if (!fs.existsSync(".env.local")) return;
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (m && m[2] !== "" && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

async function main() {
  loadLocalEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    console.warn("[sync-events] SUPABASE_SECRET_KEY o NEXT_PUBLIC_SUPABASE_URL mancanti: tornei NON copiati nel database.");
    return;
  }

  const events = getEvents().map((e) => ({
    key: e.key,
    slug: e.slug,
    title: e.title,
    date: e.date,
    time: e.time,
    registrationsOpen: e.registrationsOpen,
  }));

  const supabase = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("sync_events", { p_events: events });
  if (error) {
    // La build continua: il sito resta pubblicabile anche se Supabase non
    // risponde. Le iscrizioni useranno i dati della copia precedente.
    console.error(`[sync-events] ERRORE: ${error.message}`);
    return;
  }
  const open = events.filter((e) => e.registrationsOpen).length;
  console.log(`[sync-events] ${events.length} tornei copiati (${open} con iscrizioni online). Esito: ${JSON.stringify(data)}`);
}

main().catch((err) => {
  console.error("[sync-events] ERRORE:", err);
});
