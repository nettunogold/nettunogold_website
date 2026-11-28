// Email di conferma dell'iscrizione a un torneo.
//
// Il sito la chiama subito dopo un'iscrizione riuscita, con il token
// dell'utente collegato. La funzione legge iscrizione, torneo e profilo
// COME QUELL'UTENTE (regole del database): può scrivere solo a sé stesso, e
// solo per un'iscrizione attiva fatta negli ultimi minuti.
//
// Segreti (supabase secrets set):
//   BREVO_API_KEY       chiave API di Brevo (non la chiave SMTP)
//   NG_PUBLISHABLE_KEY  chiave pubblica di Supabase (sb_publishable_...)

import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const SENDER = { name: "Nettuno Gold", email: "iscrizioni@nettunogold.it" };
const SITE = "https://www.nettunogold.it";
const ADDRESS = "Via Toscanini 7/2, Villanova di Castenaso (BO)";
const MAPS = "https://maps.google.com/?q=Nettuno+Gold+Via+Toscanini+7+Villanova+di+Castenaso";
const RECENT_MS = 10 * 60 * 1000;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function formatStart(iso: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" }).format(d);
  return { day: day.charAt(0).toUpperCase() + day.slice(1), time };
}

function row(label: string, value: string) {
  return `<tr><td style="padding:12px 0;border-bottom:1px solid #26221a;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#8a857b;width:90px;vertical-align:top;">${label}</td><td style="padding:12px 0;border-bottom:1px solid #26221a;font-size:15px;color:#f5f2ea;font-weight:600;">${value}</td></tr>`;
}

function html(name: string, title: string, startsAt: string, slug: string) {
  const { day, time } = formatStart(startsAt);
  const url = `${SITE}/eventi/${slug}`;
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>Iscrizione confermata</title></head>
<body style="margin:0;padding:0;background-color:#050506;" bgcolor="#050506">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#050506" style="background-color:#050506;"><tr><td align="center" style="padding:40px 14px 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:460px;">
<tr><td align="center" style="padding:0 0 28px;">
<img src="${SITE}/logo/nettuno-gold-emblem-180.png" width="52" height="58" alt="Nettuno Gold" style="display:block;margin:0 auto 14px;border:0;">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1;letter-spacing:5px;color:#e2bd55;font-weight:bold;">NETTUNO&nbsp;GOLD</div>
</td></tr>
<tr><td bgcolor="#0f0f12" style="background-color:#0f0f12;border:1px solid #26221a;border-radius:24px;overflow:hidden;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td height="3" bgcolor="#c9a227" style="height:3px;line-height:3px;font-size:0;background-color:#c9a227;background-image:linear-gradient(90deg,#8c6a1d,#f0c75e,#8c6a1d);">&nbsp;</td></tr>
<tr><td style="padding:36px 32px 34px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="font-size:11px;line-height:1;letter-spacing:3px;text-transform:uppercase;color:#c9a227;font-weight:bold;margin:0 0 14px;">&#10003;&nbsp; Iscrizione confermata</div>
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:#f5f2ea;font-weight:800;">${esc(title)}</h1>
<p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#a7a39a;">Ciao ${esc(name)}, il tuo posto è prenotato. Ti aspettiamo in sala!</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
${row("Quando", `${esc(day)}<br><span style="color:#f0c75e;">ore ${esc(time)}</span>`)}
${row("Dove", `<a href="${MAPS}" style="color:#f5f2ea;text-decoration:none;">${esc(ADDRESS)}</a>`)}
${row("Buy-in", "Si paga in sala, all'arrivo")}
</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#d4af37" style="background-color:#d4af37;background-image:linear-gradient(135deg,#f0c75e,#c9a227);border-radius:999px;">
<a href="${url}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:bold;color:#17130a;text-decoration:none;">Vedi il torneo</a>
</td></tr></table>
<p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#8a857b;">Non puoi più venire? Annulla l'iscrizione dalla pagina del torneo o da <a href="${SITE}/account" style="color:#d4af37;text-decoration:none;">Il mio account</a>, fino all'inizio del torneo.</p>
</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:26px 20px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<p style="margin:0;font-size:11px;line-height:1.6;color:#4f4c46;">Nettuno Gold · Villanova di Castenaso (BO) · <a href="${SITE}" style="color:#a8862c;text-decoration:none;">nettunogold.it</a></p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  const brevoKey = Deno.env.get("BREVO_API_KEY");
  const publishable = Deno.env.get("NG_PUBLISHABLE_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  if (!brevoKey || !publishable || !url) return json({ error: "config" }, 500);
  if (!auth.startsWith("Bearer ")) return json({ error: "auth" }, 401);

  let eventKey = "";
  try {
    eventKey = String((await req.json())?.eventKey ?? "");
  } catch {
    return json({ error: "body" }, 400);
  }
  if (!/^[a-z0-9-]{1,200}$/.test(eventKey)) return json({ error: "body" }, 400);

  // Client che agisce come l'utente del token: vale la Row Level Security.
  const supabase = createClient(url, publishable, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(auth.slice(7));
  if (userError || !userData.user) return json({ error: "auth" }, 401);
  const userId = userData.user.id;

  const [{ data: reg }, { data: profile }] = await Promise.all([
    supabase
      .from("registrations")
      .select("status, updated_at, event:events!inner(title, slug, starts_at)")
      .eq("event_key", eventKey)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.from("profiles").select("first_name, email").eq("id", userId).maybeSingle(),
  ]);

  const event = reg?.event as unknown as { title: string; slug: string; starts_at: string } | undefined;
  if (!reg || reg.status !== "registered" || !event || !profile?.email) return json({ error: "not_registered" }, 404);
  if (Date.now() - new Date(reg.updated_at).getTime() > RECENT_MS) return json({ skipped: "old" });

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": brevoKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: SENDER,
      to: [{ email: profile.email, name: profile.first_name ?? undefined }],
      subject: `Iscrizione confermata: ${event.title}`,
      htmlContent: html(profile.first_name ?? "", event.title, event.starts_at, event.slug),
      tags: ["iscrizione"],
    }),
  });
  if (!res.ok) {
    console.error("Brevo", res.status, await res.text());
    return json({ error: "send" }, 502);
  }
  return json({ sent: true });
});
