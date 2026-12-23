import type { Metadata } from "next";
import { getEvents } from "@/lib/data/events";
import { getAllSeries } from "@/lib/data/series";
import { todayISO } from "@/lib/today";
import { buildXmasProgram } from "@/lib/xmas-series";
import { XmasSeriesView } from "@/components/xmas/XmasSeriesView";

// Rigenerata al massimo ogni ora: gli eventi passati diventano «Concluso».
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Nettuno XMas Series",
  description:
    "Nettuno XMas Series dal 18 dicembre al 24 gennaio: 400.000 GTD overall, 9 eventi ufficiali, Promo Series e classifica con in palio un Tudor Black Bay GMT.",
  openGraph: {
    title: "Nettuno XMas Series · 400.000 GTD overall",
    description: "Dal 18 dicembre al 24 gennaio: 9 eventi ufficiali, Promo Series e classifica.",
    images: [{ url: "/images/xmas-series/locandina-400000-gtd.jpg", width: 1672, height: 941 }],
  },
};

export default function XmasSeriesPage() {
  const { official, side } = buildXmasProgram(getEvents(), getAllSeries(), todayISO());
  return <XmasSeriesView official={official} side={side} />;
}
