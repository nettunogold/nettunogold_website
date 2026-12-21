import { Hero } from "@/components/sections/Hero";
import { ProssimiTornei } from "@/components/sections/ProssimiTornei";
import { XmasSeriesTeaser } from "@/components/sections/XmasSeriesTeaser";
import { getEvents } from "@/lib/data/events";
import { getAllSeries } from "@/lib/data/series";
import { todayISO } from "@/lib/today";
import { buildXmasProgram, isXmasSeriesOn } from "@/lib/xmas-series";
import { ClubIntro } from "@/components/sections/ClubIntro";
import { SalaGallery } from "@/components/sections/SalaGallery";
import { ContattiMappa } from "@/components/sections/ContattiMappa";
import { PartnerBanner } from "@/components/sections/PartnerBanner";

// Le pagine sono generate in anticipo; questa impostazione le rigenera al
// massimo ogni ora, così i tornei che diventano passati spariscono da soli
// anche senza un nuovo salvataggio dal pannello.
export const revalidate = 3600;

export default function Home() {
  // Nettuno XMas Series: la sezione si vede fino all'ultimo giorno della serie.
  const today = todayISO();
  const xmas = isXmasSeriesOn(today) ? buildXmasProgram(getEvents(), getAllSeries(), today) : null;

  return (
    <>
      <Hero />
      {xmas ? <XmasSeriesTeaser officialCount={xmas.official.length} sideCount={xmas.side.length} /> : null}
      <ProssimiTornei />
      <ClubIntro />
      <SalaGallery />
      <ContattiMappa />
      <PartnerBanner />
    </>
  );
}
