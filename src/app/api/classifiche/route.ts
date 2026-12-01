import { NextResponse } from "next/server";
import { getRankings } from "@/lib/data/rankings";

// Risposta statica servita dal CDN senza eseguire funzioni (audit A3: niente
// crediti Netlify consumati da chi la chiama in loop). Si rigenera quando un
// admin salva un contenuto dal pannello (/api/admin/aggiorna-sito).
export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json(await getRankings());
}
