"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ClipboardList, History, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Panel, Spinner } from "@/components/account/ui";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { isAdmin } from "@/lib/staff/admin";
import { cn } from "@/lib/utils";
import { EventsTab } from "./EventsTab";
import { PlayersTab } from "./PlayersTab";
import { LogTab } from "./LogTab";

// Pannello di gestione iscrizioni, riservato agli admin (D8).
// Chi non è admin vede solo un messaggio: i dati li protegge comunque il
// database, che rifiuta ogni richiesta di chi non è nella tabella admins.

const TABS = [
  { id: "events", label: "Tornei", icon: ClipboardList },
  { id: "players", label: "Giocatori", icon: Users },
  { id: "log", label: "Registro", icon: History },
] as const;

type TabId = (typeof TABS)[number]["id"];

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-lg">{children}</div>;
}

export function StaffApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [admin, setAdmin] = useState<{ userId: string; ok: boolean } | null>(null);
  const [tab, setTab] = useState<TabId>("events");

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    isAdmin().then(
      (ok) => !cancelled && setAdmin({ userId, ok }),
      () => !cancelled && setAdmin({ userId, ok: false })
    );
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!isSupabaseConfigured) {
    return (
      <Centered>
        <Panel title="Pannello non disponibile" subtitle="Configurazione di Supabase mancante.">
          <span />
        </Panel>
      </Centered>
    );
  }

  const checked = admin && admin.userId === userId ? admin : null;
  if (session === undefined || (session && !checked)) {
    return (
      <div className="flex justify-center py-20 text-gold-light">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (!session) {
    return (
      <Centered>
        <Panel title="Accedi" subtitle="Il pannello è riservato agli amministratori del club. Accedi con il tuo account.">
          <Button href={`/account?next=${encodeURIComponent("/staff")}`} className="w-full">
            Accedi
          </Button>
        </Panel>
      </Centered>
    );
  }

  if (!checked?.ok) {
    return (
      <Centered>
        <Panel title="Accesso riservato" subtitle="Il tuo account non ha accesso al pannello di gestione.">
          <Button href="/account" variant="secondary" className="w-full">
            Vai al tuo account
          </Button>
        </Panel>
      </Centered>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Sezioni del pannello" className="glass flex w-full gap-1 self-center rounded-full p-1 sm:w-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm transition-colors sm:flex-none sm:px-6",
              tab === id ? "bg-gold-gradient font-bold text-[#17130a]" : "font-medium text-foreground/75 hover:text-foreground"
            )}
          >
            <Icon size={16} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {tab === "events" && <EventsTab />}
      {tab === "players" && <PlayersTab currentUserId={checked.userId} />}
      {tab === "log" && <LogTab />}
    </div>
  );
}
