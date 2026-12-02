import type { NextConfig } from "next";

// Intestazioni di sicurezza (audit A2).
// CSP: il sito carica solo file propri, il controllo anti-bot di Cloudflare
// (Turnstile) e parla solo con Supabase. 'unsafe-inline' serve agli script
// che Next inserisce nella pagina e al disclaimer 18+; 'unsafe-eval' solo in
// sviluppo (lo usa React per gli strumenti di debug).
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseWs = supabaseUrl.replace(/^https:/, "wss:");
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).hostname : "";
const turnstile = "https://challenges.cloudflare.com";
const isDev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${turnstile}`,
  "style-src 'self' 'unsafe-inline'",
  // Le locandine nuove stanno in Supabase Storage (il pannello le mostra
  // direttamente; sul sito passano dall'ottimizzazione immagini).
  `img-src 'self' data: blob: ${supabaseUrl}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseUrl} ${supabaseWs} ${turnstile}`.trim(),
  `frame-src ${turnstile}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nessun sito può incorporare le nostre pagine (clickjacking).
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: [...securityHeaders, { key: "Content-Security-Policy", value: csp }] },
    ];
  },
  // Locandine e immagini caricate dal pannello (cartella pubblica "media" di
  // Supabase Storage): ammesse dall'ottimizzazione immagini di Next.
  images: {
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/media/**" }]
      : [],
  },
  // "La Sala" (/servizi) è stata unita alla pagina Il Club: i vecchi link
  // (Google, social, segnalibri) portano alla sezione della sala.
  // Il pannello iscrizioni /staff è confluito nel pannello unico /admin.
  async redirects() {
    return [
      { source: "/servizi", destination: "/il-club#la-sala", permanent: true },
      { source: "/staff", destination: "/admin", permanent: false },
      // La sezione «Palinsesto» del pannello si chiama «Tornei» (2/12/2026).
      { source: "/admin/palinsesto", destination: "/admin/tornei", permanent: false },
    ];
  },
};

export default nextConfig;
