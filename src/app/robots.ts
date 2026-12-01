import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-config";

// Pannelli e API non vanno scansionati (i pannelli hanno anche il meta
// noindex). /account invece resta scansionabile: è linkata dall'intestazione
// e, se fosse bloccata qui, Google non leggerebbe il suo noindex e potrebbe
// mostrarne l'indirizzo nei risultati.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/cms", "/api"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
