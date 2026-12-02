"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import {
  CalendarDays,
  ExternalLink,
  Layers,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Newspaper,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Panel, Spinner } from "@/components/account/ui";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { isAdmin } from "@/lib/admin/admin";
import { technicalDetail } from "@/lib/account/profile";
import { cn } from "@/lib/utils";

// Pannello di gestione unico, riservato agli admin (D8).
// Chi non è admin vede solo un messaggio: i dati li protegge comunque il
// database, che rifiuta ogni richiesta di chi non è nella tabella admins.

// also: altre pagine che appartengono alla stessa sezione (voce evidenziata).
type NavItem = { href: string; label: string; icon: LucideIcon; also?: string[] };

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Panoramica", icon: LayoutDashboard, also: ["/admin/iscritti"] },
  { href: "/admin/tornei", label: "Tornei", icon: CalendarDays },
  { href: "/admin/serie", label: "Series", icon: Layers },
  { href: "/admin/classifiche", label: "Classifiche", icon: ListOrdered },
  { href: "/admin/news", label: "News", icon: Newspaper },
  { href: "/admin/giocatori", label: "Giocatori", icon: Users },
];

type AdminUser = { userId: string; email: string | null };
const AdminContext = createContext<AdminUser | null>(null);

/** Account admin collegato. Si usa solo dentro il pannello. */
export function useAdminUser(): AdminUser {
  const user = useContext(AdminContext);
  if (!user) throw new Error("useAdminUser fuori dal pannello admin");
  return user;
}

function isActive(pathname: string, item: NavItem) {
  const matches = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));
  return matches(item.href) || (item.also ?? []).some(matches);
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-3">
      <Image src="/logo/nettuno-gold-emblem-180.png" alt="" width={180} height={202} className="h-9 w-auto" priority />
      <span className="flex flex-col leading-tight">
        <span className="font-brand text-sm font-bold tracking-[0.12em] text-gold-light">NETTUNO GOLD</span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">Pannello admin</span>
      </span>
    </Link>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {ADMIN_NAV.map((item) => {
        const { href, label, icon: Icon } = item;
        const active = isActive(pathname, item);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
                active
                  ? "bg-gold/[0.12] font-semibold text-gold-light"
                  : "font-medium text-foreground/75 hover:bg-white/[0.04] hover:text-foreground"
              )}
            >
              <Icon size={18} aria-hidden className="shrink-0" />
              <span className="flex-1">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function AccountBox({ email }: { email: string | null }) {
  return (
    <div className="flex flex-col gap-1 border-t border-white/[0.06] pt-4">
      {email && (
        <p className="truncate px-3 pb-1 text-xs text-muted" title={email}>
          {email}
        </p>
      )}
      <Link
        href="/"
        className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-foreground/75 transition-colors hover:bg-white/[0.04] hover:text-foreground"
      >
        <ExternalLink size={16} aria-hidden /> Vai al sito
      </Link>
      <button
        type="button"
        onClick={() => getSupabase().auth.signOut()}
        className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-left text-sm text-foreground/75 transition-colors hover:bg-white/[0.04] hover:text-foreground"
      >
        <LogOut size={16} aria-hidden /> Esci
      </button>
    </div>
  );
}

function Frame({ user, children }: { user: AdminUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const current = ADMIN_NAV.find((n) => isActive(pathname, n));

  // Menu aperto su telefono: la pagina sotto non scorre, Esc lo chiude.
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <AdminContext.Provider value={user}>
      <div className="flex min-h-svh">
        {/* Computer: menu fisso a sinistra */}
        <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col gap-8 border-r border-white/[0.06] bg-surface/60 px-4 py-6 lg:flex">
          <div className="px-2">
            <Brand />
          </div>
          <nav aria-label="Sezioni del pannello" className="flex-1 overflow-y-auto">
            <NavLinks pathname={pathname} />
          </nav>
          <AccountBox email={user.email} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Telefono e tablet: barra in alto con menu */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-white/[0.06] bg-background/90 px-4 backdrop-blur lg:hidden">
            <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/logo/nettuno-gold-emblem-180.png"
                alt="Pannello admin"
                width={180}
                height={202}
                className="h-7 w-auto"
              />
              <span className="truncate text-sm font-semibold text-foreground">{current?.label ?? "Pannello admin"}</span>
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Apri il menu"
              aria-expanded={menuOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full text-foreground/85 hover:bg-white/[0.06]"
            >
              <Menu size={22} aria-hidden />
            </button>
          </header>

          {menuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu del pannello">
              <button
                type="button"
                aria-label="Chiudi il menu"
                className="absolute inset-0 bg-black/60"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute inset-y-0 right-0 flex w-[min(20rem,85vw)] flex-col gap-6 border-l border-white/[0.08] bg-surface px-4 py-4">
                <div className="flex items-center justify-between pl-2">
                  <Brand />
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Chiudi il menu"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-foreground/85 hover:bg-white/[0.06]"
                  >
                    <X size={22} aria-hidden />
                  </button>
                </div>
                <nav aria-label="Sezioni del pannello" className="flex-1 overflow-y-auto">
                  <NavLinks pathname={pathname} onNavigate={() => setMenuOpen(false)} />
                </nav>
                <AccountBox email={user.email} />
              </div>
            </div>
          )}

          <main id="contenuto" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
            {children}
          </main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-10">
      <Brand />
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  // error: la verifica non è riuscita (diverso da «non sei admin»).
  const [admin, setAdmin] = useState<{ userId: string; ok: boolean; error?: string } | null>(null);
  const [checkTick, setCheckTick] = useState(0);
  const pathname = usePathname();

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
      (err) => !cancelled && setAdmin({ userId, ok: false, error: technicalDetail(err) })
    );
    return () => {
      cancelled = true;
    };
  }, [userId, checkTick]);

  if (!isSupabaseConfigured) {
    return (
      <Gate>
        <Panel title="Pannello non disponibile" subtitle="Configurazione di Supabase mancante.">
          <span />
        </Panel>
      </Gate>
    );
  }

  const checked = admin && admin.userId === userId ? admin : null;
  if (session === undefined || (session && !checked)) {
    return (
      <Gate>
        <div className="flex justify-center text-gold-light">
          <Spinner className="h-6 w-6" />
        </div>
      </Gate>
    );
  }

  if (!session) {
    return (
      <Gate>
        <Panel title="Accedi" subtitle="Il pannello è riservato agli amministratori del club. Accedi con il tuo account.">
          <Button href={`/account?next=${encodeURIComponent(pathname)}`} className="w-full">
            Accedi
          </Button>
        </Panel>
      </Gate>
    );
  }

  if (checked?.error) {
    return (
      <Gate>
        <Panel title="Non riusciamo a verificare l'accesso" subtitle="Il controllo del tuo account non è riuscito. Riprova tra poco.">
          <p className="break-words text-xs text-muted/80">Dettaglio tecnico: {checked.error}</p>
          <Button
            type="button"
            className="w-full"
            onClick={() => {
              setAdmin(null);
              setCheckTick((t) => t + 1);
            }}
          >
            Riprova
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={async () => {
              await getSupabase().auth.signOut({ scope: "local" });
              setAdmin(null);
            }}
          >
            Esci e accedi di nuovo
          </Button>
        </Panel>
      </Gate>
    );
  }

  if (!checked?.ok) {
    return (
      <Gate>
        <Panel title="Accesso riservato" subtitle="Il tuo account non ha accesso al pannello di gestione.">
          <Button href="/account" variant="secondary" className="w-full">
            Vai al tuo account
          </Button>
        </Panel>
      </Gate>
    );
  }

  return <Frame user={{ userId: checked.userId, email: session.user.email ?? null }}>{children}</Frame>;
}
