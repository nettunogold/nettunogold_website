import type { Metadata } from "next";
import { Sora, Plus_Jakarta_Sans, Cinzel } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/components/layout/MotionProvider";
import { AGE_GATE_SCRIPT } from "@/lib/age-gate";
import { SHARE_IMAGE, SITE_URL, businessInfo } from "@/lib/site-config";

// Titoli: Sora (geometrico, moderno). Testo: Plus Jakarta Sans.
const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

// Marchio "NETTUNO GOLD": Cinzel, alternativa libera ispirata al Trajan del logo.
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Nettuno Gold — Poker Room a Bologna",
    template: "%s — Nettuno Gold",
  },
  description:
    "Nettuno Gold, poker room a Villanova di Castenaso (Bologna): tornei di Texas Hold'em quasi ogni giorno, 18 tavoli, staff professionale. Scopri il calendario tornei e vieni a giocare.",
  keywords: [
    "poker Bologna",
    "poker room Bologna",
    "tornei poker Bologna",
    "Texas Hold'em Bologna",
    "Nettuno Gold",
  ],
  openGraph: {
    type: "website",
    locale: "it_IT",
    // Niente "url" qui: verrebbe ereditato da tutte le pagine, e Facebook
    // mostrerebbe la home anche condividendo per esempio /tornei.
    siteName: "Nettuno Gold",
    title: "Nettuno Gold — Poker Room a Bologna",
    description:
      "Tornei di Texas Hold'em quasi ogni giorno a Villanova di Castenaso (Bologna). 18 tavoli, staff professionale, area di 500 m².",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nettuno Gold — Poker Room a Bologna",
    description:
      "Tornei di Texas Hold'em quasi ogni giorno a Villanova di Castenaso (Bologna).",
    images: [SHARE_IMAGE.url],
  },
  // L'icona principale è src/app/favicon.ico (stemma, quadrata, 16–256 px:
  // Google la mostra nei risultati solo se è quadrata). Questa è l'icona per la
  // schermata Home dell'iPhone.
  icons: {
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${SITE_URL}/#organization`,
    name: businessInfo.name,
    image: `${SITE_URL}/logo/nettuno-gold-full.png`,
    url: SITE_URL,
    telephone: businessInfo.phone,
    email: businessInfo.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: businessInfo.address.street,
      addressLocality: businessInfo.address.city,
      postalCode: businessInfo.address.postalCode,
      addressRegion: businessInfo.address.region,
      addressCountry: "IT",
    },
    sameAs: [businessInfo.social.instagram, businessInfo.social.facebook],
  };

  return (
    // suppressHydrationWarning: lo script del disclaimer aggiunge data-age-ok
    // a <html> prima che React prenda il controllo della pagina.
    <html
      lang="it"
      className={`${sora.variable} ${jakarta.variable} ${cinzel.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: AGE_GATE_SCRIPT }} />
        <noscript>
          <style>{`.age-gate{display:none!important}html body{overflow:auto}`}</style>
        </noscript>
      </head>
      <body className="relative min-h-full flex flex-col bg-background text-foreground">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {/* Intestazione, piè di pagina e disclaimer 18+ stanno nel layout del
            sito pubblico, (site)/layout.tsx: il pannello /admin ha i suoi. */}
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
