"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/account/profile";
import {
  cancelRegistration,
  fetchEvent,
  fetchMyStatus,
  formatEventStart,
  registerForEvent,
  registrationErrorMessage,
  type DbEvent,
  type RegistrationStatus,
} from "@/lib/account/registrations";
import { cn } from "@/lib/utils";

// Riquadro «Iscriviti» nella pagina del torneo. Lo stato si legge dal database
// nel browser, la pagina resta statica.
//
// - Iscrizioni online accese: lo vedono tutti.
// - Iscrizioni online spente: lo vede solo chi è già iscritto (o è stato tolto
//   dal club), per sapere che il posto c'è e poter annullare.
// - Torneo eliminato dal club: non compare.
//
// Sul telefono, finché il riquadro non è sullo schermo, una barra fissa in
// basso tiene sempre a portata «Iscriviti».

type State =
  | { kind: "loading" }
  | { kind: "hidden" }
  | {
      kind: "ready";
      event: DbEvent;
      userId: string | null;
      status: RegistrationStatus | null;
      started: boolean;
      open: boolean;
    };

export function RegisterBox({ eventKey, slug }: { eventKey: string; slug: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  // Per la barra del telefono: il riquadro e il fondo pagina sono sullo schermo?
  const [boxInView, setBoxInView] = useState(true);
  const [footerInView, setFooterInView] = useState(false);
  const nextUrl = `/account?next=${encodeURIComponent(`/eventi/${slug}`)}`;

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const supabase = getSupabase();

    async function load() {
      try {
        const [event, { data }] = await Promise.all([fetchEvent(eventKey), supabase.auth.getSession()]);
        if (cancelled) return;
        if (!event || event.removed) return setState({ kind: "hidden" });
        const userId = data.session?.user.id ?? null;
        const status = userId ? await fetchMyStatus(eventKey, userId) : null;
        if (cancelled) return;
        const involved = status === "registered" || status === "removed";
        if (!event.registrations_open && !involved) return setState({ kind: "hidden" });
        const started = new Date(event.starts_at).getTime() <= Date.now();
        setState({ kind: "ready", event, userId, status, started, open: event.registrations_open });
      } catch {
        if (!cancelled) setState({ kind: "hidden" });
      }
    }
    void load();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setReloadTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [eventKey, reloadTick]);

  const ready = state.kind === "ready";
  useEffect(() => {
    const box = sectionRef.current;
    if (!ready || !box || typeof IntersectionObserver === "undefined") return;
    const footer = document.querySelector("footer");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === box) setBoxInView(entry.isIntersecting);
        else setFooterInView(entry.isIntersecting);
      }
    });
    observer.observe(box);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, [ready]);

  if (state.kind !== "ready") return null;
  const { event, userId, status, started, open } = state;
  const registered = status === "registered";
  const removedByClub = status === "removed";
  const canRegister = open && !started && !registered && !removedByClub;
  const showBar = canRegister && !boxInView && !footerInView;

  async function register() {
    setBusy(true);
    setError(null);
    try {
      await registerForEvent(eventKey);
      setState({ kind: "ready", event, userId, status: "registered", started, open });
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? "";
      if (msg.includes("profile_incomplete") || msg.includes("not_authenticated")) {
        router.push(nextUrl);
        return;
      }
      setError(registrationErrorMessage(err) ?? errorMessage(err));
    }
    setBusy(false);
  }

  // Dalla barra: dopo l'iscrizione si porta in vista il riquadro, che mostra
  // l'esito («Sei iscritto» o l'errore).
  async function registerFromBar() {
    await register();
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      await cancelRegistration(eventKey);
      setState({ kind: "ready", event, userId, status: "cancelled", started, open });
      setConfirmCancel(false);
    } catch (err) {
      setError(registrationErrorMessage(err) ?? errorMessage(err));
    }
    setBusy(false);
  }

  let title: string;
  let text: string;
  if (removedByClub) {
    title = "Iscrizione annullata";
    text = "La tua iscrizione è stata annullata dal club. Per informazioni contattaci.";
  } else if (registered) {
    title = "Sei iscritto";
    text = started
      ? "Il torneo è iniziato. Ci vediamo in sala!"
      : "Il tuo posto è prenotato. Il buy-in si paga in sala. Puoi annullare fino all'inizio del torneo.";
  } else if (started) {
    title = "Iscrizioni online chiuse";
    text = "Il torneo è già iniziato. Per informazioni contatta il club.";
  } else if (!open) {
    // Si arriva qui solo subito dopo aver annullato, a iscrizioni chiuse.
    title = "Iscrizione annullata";
    text = "Le iscrizioni online per questo torneo sono chiuse. Per informazioni contatta il club.";
  } else {
    title = "Iscriviti online";
    text = "Prenota il tuo posto in pochi secondi. Il buy-in si paga in sala, puoi annullare fino all'inizio.";
  }

  return (
    <>
      <section
        ref={sectionRef}
        aria-label="Iscrizione online"
        className={cn(
          "scroll-mt-28",
          registered
            ? "relative flex flex-col gap-4 overflow-hidden rounded-3xl border border-gold/35 bg-gold/[0.07] p-5 sm:p-6"
            : "card-static flex flex-col gap-4 p-5 sm:p-6"
        )}
      >
        <div className="flex items-start gap-3.5">
          <span className="icon-orb flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-gold-light">
            {registered ? <CheckCircle2 size={22} aria-hidden /> : <Ticket size={22} aria-hidden />}
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{title}</h2>
            <p className="text-sm leading-relaxed text-muted">{text}</p>
          </div>
        </div>

        {error && <Notice tone="error">{error}</Notice>}

        {!started && !removedByClub && (
          <>
            {registered ? (
              confirmCancel ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-full text-sm text-foreground/90 sm:w-auto sm:pr-2">
                    {open
                      ? "Vuoi annullare l'iscrizione?"
                      : "Vuoi annullare l'iscrizione? Le iscrizioni online sono chiuse: non potrai iscriverti di nuovo dal sito."}
                  </span>
                  <Button type="button" size="sm" variant="secondary" onClick={cancel} disabled={busy}>
                    {busy && <Spinner />}
                    Sì, annulla
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmCancel(false)} disabled={busy}>
                    No
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="text-sm text-muted underline-offset-2 transition-colors hover:text-gold-light hover:underline"
                  >
                    Annulla iscrizione
                  </button>
                  <Link href="/account" className="text-sm text-muted underline-offset-2 transition-colors hover:text-gold-light hover:underline">
                    Le mie iscrizioni
                  </Link>
                </div>
              )
            ) : canRegister && !userId ? (
              <div className="flex flex-col gap-2">
                <Button href={nextUrl} className="w-full sm:w-auto sm:self-start">
                  Iscriviti
                </Button>
                <p className="text-xs text-muted/80">Ti chiederemo di accedere o creare l&apos;account: serve un minuto.</p>
              </div>
            ) : canRegister ? (
              <Button type="button" onClick={register} disabled={busy} className="w-full sm:w-auto sm:self-start">
                {busy && <Spinner />}
                Iscriviti
              </Button>
            ) : null}
          </>
        )}
      </section>

      {/* Telefono: barra fissa in basso quando il riquadro non si vede. */}
      {canRegister && (
        <div
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t border-gold/20 bg-background/95 px-4 pt-3 shadow-[0_-12px_32px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md transition-transform duration-300 ease-out motion-reduce:transition-none sm:hidden",
            showBar ? "translate-y-0" : "pointer-events-none translate-y-full"
          )}
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          inert={!showBar}
          aria-hidden={!showBar}
        >
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{event.title}</p>
              <p className="truncate text-xs text-muted first-letter:uppercase">{formatEventStart(event.starts_at)}</p>
            </div>
            {userId ? (
              <Button type="button" size="sm" onClick={registerFromBar} disabled={busy} className="shrink-0">
                {busy && <Spinner />}
                Iscriviti
              </Button>
            ) : (
              <Button href={nextUrl} size="sm" className="shrink-0">
                Iscriviti
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
