import { NextResponse } from "next/server";
import { getEvents } from "@/lib/data/events";

// Tornei pubblicati in JSON, per l'app mobile (vedi SCHEMA_INTEGRATION.md) e
// per il suggerimento della pagina 404. Risposta statica servita dal CDN senza
// eseguire funzioni (audit A3); si rigenera quando un admin salva un torneo
// dal pannello (/api/admin/aggiorna-sito).
export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json(await getEvents());
}
