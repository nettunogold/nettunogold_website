import { NextResponse } from "next/server";
import { getRankings } from "@/lib/data/rankings";

// I contenuti cambiano solo con un deploy: la risposta diventa un file
// statico generato alla build, servito dal CDN senza eseguire funzioni
// (audit A3: niente crediti Netlify consumati da chi la chiama in loop).
export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json(getRankings());
}
