import { NextResponse } from "next/server";
import { getEvents } from "@/lib/data/events";

// Espone gli stessi contenuti di content/eventi/ in JSON, per il consumo
// dall'app mobile (vedi SCHEMA_INTEGRATION.md). I tornei cambiano solo con
// un deploy: la risposta è un file statico generato alla build, servito dal
// CDN senza eseguire funzioni (audit A3).
export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json(getEvents());
}
