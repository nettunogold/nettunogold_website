"use client";

import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { EventsBoard } from "./EventsBoard";
import { PageHeader } from "./PageHeader";

// Panoramica, pagina iniziale del pannello: i tornei (prossimi e passati) e,
// per il torneo scelto, iscritti, andamento ed Excel. Su telefono, aperto un
// torneo, si vede solo quello.
export function Portal() {
  const selectedKey = useSearchParams().get("torneo");
  const focused = Boolean(selectedKey);
  return (
    <>
      <div className={cn(focused && "hidden lg:block")}>
        <PageHeader title="Panoramica" />
      </div>
      <EventsBoard selectedKey={selectedKey} />
    </>
  );
}
