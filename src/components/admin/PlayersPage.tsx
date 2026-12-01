"use client";

import { useState } from "react";
import { History, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminUser } from "./AdminShell";
import { LogTab } from "./LogTab";
import { PageHeader } from "./PageHeader";
import { PlayersTab } from "./PlayersTab";

const TABS = [
  { id: "players", label: "Cerca giocatori", icon: Users },
  { id: "log", label: "Registro attività", icon: History },
] as const;

// Sezione Giocatori: ricerca (blocco e sblocco) e registro di chi ha fatto cosa.
export function PlayersPage() {
  const { userId } = useAdminUser();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("players");
  return (
    <>
      <PageHeader title="Giocatori" subtitle="Cerca un giocatore, blocca o sblocca un account, guarda il registro delle azioni." />
      <div role="tablist" aria-label="Sezioni" className="glass mb-6 flex w-full gap-1 self-start rounded-full p-1 sm:w-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm transition-colors sm:flex-none sm:px-6",
              tab === id ? "bg-gold-gradient font-bold text-[#17130a]" : "font-medium text-foreground/75 hover:text-foreground"
            )}
          >
            <Icon size={16} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {tab === "players" ? <PlayersTab currentUserId={userId} /> : <LogTab />}
    </>
  );
}
