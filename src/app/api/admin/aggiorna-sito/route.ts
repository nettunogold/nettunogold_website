import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { CONTENT_TAG } from "@/lib/data/db";

// Chiamato dal pannello /admin dopo ogni salvataggio di tornei, series, news
// o classifiche: le pagine del sito che li mostrano si rigenerano alla visita
// successiva (pochi secondi, nessun deploy, nessun credito Netlify).
//
// Solo per gli admin: il pannello manda il token della sessione e qui si
// chiede al database se appartiene a un admin.

export const dynamic = "force-dynamic";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

async function isAdmin(token: string): Promise<boolean> {
  if (!url || !key) return false;
  const res = await fetch(`${url}/rest/v1/rpc/is_admin`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  return res.ok && (await res.json()) === true;
}

export async function POST(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || !(await isAdmin(token))) {
    return NextResponse.json({ error: "not_admin" }, { status: 403 });
  }

  // Tutte le letture dei contenuti hanno questa etichetta: scadono subito,
  // quindi la visita successiva vede già i dati nuovi.
  revalidateTag(CONTENT_TAG, { expire: 0 });
  // Tutte le pagine del sito, più i file JSON e la sitemap.
  revalidatePath("/", "layout");
  for (const path of ["/api/eventi", "/api/serie", "/api/news", "/api/classifiche", "/sitemap.xml"]) {
    revalidatePath(path);
  }
  return NextResponse.json({ ok: true });
}
