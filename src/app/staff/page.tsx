import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { StaffApp } from "@/components/staff/StaffApp";

// Pannello iscrizioni, riservato agli admin. Pagina statica: i dati arrivano
// nel browser solo se il database riconosce l'account come admin.
// Fuori da menu, sitemap e motori di ricerca.
export const metadata: Metadata = {
  title: "Gestione iscrizioni",
  robots: { index: false, follow: false },
};

export default function StaffPage() {
  return (
    <div className="pb-16 pt-8 md:pb-24 md:pt-12">
      <Container>
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-light">Area riservata</span>
          <h1 className="font-display text-3xl font-bold tracking-tight text-heading-gradient sm:text-4xl">Gestione iscrizioni</h1>
        </div>
        <StaffApp />
      </Container>
    </div>
  );
}
