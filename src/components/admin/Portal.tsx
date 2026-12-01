"use client";

import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { EventsBoard } from "./EventsBoard";
import { PageHeader } from "./PageHeader";
import { PortalOverview } from "./PortalOverview";

// Portale tornei, pagina iniziale del pannello: riepilogo delle iscrizioni e
// tornei in palinsesto. Su telefono, aperto un torneo, si vede solo quello.
export function Portal() {
  const selectedKey = useSearchParams().get("torneo");
  const focused = Boolean(selectedKey);
  return (
    <>
      <div className={cn(focused && "hidden lg:block")}>
        <PageHeader title="Portale tornei" subtitle="Come vanno le iscrizioni ai tornei in palinsesto." />
        <PortalOverview />
        <h2 className="mb-4 mt-10 font-display text-lg font-bold tracking-tight text-foreground">Tornei</h2>
      </div>
      <EventsBoard selectedKey={selectedKey} />
    </>
  );
}
