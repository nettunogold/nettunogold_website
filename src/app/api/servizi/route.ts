import { NextResponse } from "next/server";
import { services } from "@/lib/data/services";

// I contenuti cambiano solo con un deploy: la risposta diventa un file
// statico generato alla build, servito dal CDN senza eseguire funzioni
// (audit A3: niente crediti Netlify consumati da chi la chiama in loop).
export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json(services);
}
