import type { Metadata } from "next";
import { Suspense } from "react";
import { EventRegistrations } from "@/components/admin/EventRegistrations";

export const metadata: Metadata = { title: "Lista iscritti" };

export default function AdminIscrittiPage() {
  // Suspense: la pagina legge ?torneo= dall'indirizzo, cosa che si sa solo nel browser.
  return (
    <Suspense>
      <EventRegistrations />
    </Suspense>
  );
}
