import { Hero } from "@/components/sections/Hero";
import { ProssimiTornei } from "@/components/sections/ProssimiTornei";
import { ClubIntro } from "@/components/sections/ClubIntro";
import { SalaGallery } from "@/components/sections/SalaGallery";
import { ContattiMappa } from "@/components/sections/ContattiMappa";
import { PartnerBanner } from "@/components/sections/PartnerBanner";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-config";

// Le pagine sono generate in anticipo; questa impostazione le rigenera al
// massimo ogni ora, così i tornei che diventano passati spariscono da soli
// anche senza un nuovo salvataggio dal pannello.
export const revalidate = 3600;

// Indirizzo ufficiale della home: i domini .com e senza www mostrano lo stesso
// sito (dopo il merge rimandano qui con un 301), così Google sa quale tenere.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Nome del sito nei risultati di Google (al posto del dominio): va solo nella
// home, con lo stesso indirizzo dell'indirizzo ufficiale.
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Nettuno Gold",
  alternateName: ["NettunoGold", "Nettuno Gold Poker Room"],
  url: `${SITE_URL}/`,
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
      <Hero />
      <ProssimiTornei />
      <ClubIntro />
      <SalaGallery />
      <ContattiMappa />
      <PartnerBanner />
    </>
  );
}
