import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { PageHero } from "@/components/sections/PageHero";
import { AccountApp } from "@/components/account/AccountApp";

// Area personale dei giocatori. La pagina è statica: accesso, profilo e dati
// vengono gestiti nel browser (vedi AccountApp). Fuori da sitemap e motori di
// ricerca.
export const metadata: Metadata = {
  title: "Il mio account",
  description: "Accedi al tuo account Nettuno Gold.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <>
      <PageHero title="Il mio account" subtitle="Accedi per gestire il tuo profilo e, presto, le iscrizioni ai tornei." />
      <div className="pb-16 md:pb-24">
        <Container>
          <div className="mx-auto max-w-lg">
            <AccountApp />
          </div>
        </Container>
      </div>
    </>
  );
}
