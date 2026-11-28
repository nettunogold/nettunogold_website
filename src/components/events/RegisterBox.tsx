"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, Ticket } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/account/profile";
import {
  cancelRegistration,
  fetchEvent,
  fetchMyStatus,
  registerForEvent,
  registrationErrorMessage,
  type DbEvent,
  type RegistrationStatus,
} from "@/lib/account/registrations";

// Riquadro «Iscriviti» nella pagina del torneo. Compare solo se nel pannello
// il torneo ha ISCRIZIONI ONLINE accese (dato letto dal database, aggiornato a
// ogni pubblicazione). La pagina resta statica: tutto avviene nel browser.

type State =
  | { kind: "loading" }
  | { kind: "hidden" }
  | { kind: "ready"; event: DbEvent; userId: string | null; status: RegistrationStatus | null; started: boolean };

export function RegisterBox({ eventKey, slug }: { eventKey: string; slug: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const nextUrl = `/account?next=${encodeURIComponent(`/eventi/${slug}`)}`;

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const supabase = getSupabase();

    async function load() {
      try {
        const [event, { data }] = await Promise.all([fetchEvent(eventKey), supabase.auth.getSession()]);
        if (cancelled) return;
        if (!event || event.removed || !event.registrations_open) return setState({ kind: "hidden" });
        const userId = data.session?.user.id ?? null;
        const status = userId ? await fetchMyStatus(eventKey, userId) : null;
        if (!cancelled) {
          const started = new Date(event.starts_at).getTime() <= Date.now();
          setState({ kind: "ready", event, userId, status, started });
        }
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

  if (state.kind !== "ready") return null;
  const { event, userId, status, started } = state;

  async function register() {
    setBusy(true);
    setError(null);
    try {
      await registerForEvent(eventKey);
      setState({ kind: "ready", event, userId, status: "registered", started });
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

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      await cancelRegistration(eventKey);
      setState({ kind: "ready", event, userId, status: "cancelled", started });
      setConfirmCancel(false);
    } catch (err) {
      setError(registrationErrorMessage(err) ?? errorMessage(err));
    }
    setBusy(false);
  }

  const registered = status === "registered";

  return (
    <section
      aria-label="Iscrizione online"
      className={
        registered
          ? "relative flex flex-col gap-4 overflow-hidden rounded-3xl border border-gold/35 bg-gold/[0.07] p-5 sm:p-6"
          : "card-static flex flex-col gap-4 p-5 sm:p-6"
      }
    >
      <div className="flex items-start gap-3.5">
        <span className="icon-orb flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-gold-light">
          {registered ? <CheckCircle2 size={22} aria-hidden /> : <Ticket size={22} aria-hidden />}
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
            {registered ? "Sei iscritto" : started ? "Iscrizioni online chiuse" : "Iscriviti online"}
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            {status === "removed"
              ? "La tua iscrizione è stata annullata dal club. Per informazioni contattaci."
              : started
                ? registered
                  ? "Il torneo è iniziato. Ci vediamo in sala!"
                  : "Il torneo è già iniziato. Per informazioni contatta il club."
                : registered
                  ? "Il tuo posto è prenotato. Il buy-in si paga in sala. Puoi annullare fino all'inizio del torneo."
                  : "Prenota il tuo posto in pochi secondi. Il buy-in si paga in sala, puoi annullare fino all'inizio."}
          </p>
        </div>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {!started && status !== "removed" && (
        <>
          {!userId ? (
            <div className="flex flex-col gap-2">
              <Button href={nextUrl} className="w-full sm:w-auto sm:self-start">
                Iscriviti
              </Button>
              <p className="text-xs text-muted/80">Ti chiederemo di accedere o creare l&apos;account: serve un minuto.</p>
            </div>
          ) : registered ? (
            confirmCancel ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-full text-sm text-foreground/90 sm:w-auto sm:pr-2">Vuoi annullare l&apos;iscrizione?</span>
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
          ) : (
            <Button type="button" onClick={register} disabled={busy} className="w-full sm:w-auto sm:self-start">
              {busy && <Spinner />}
              Iscriviti
            </Button>
          )}
        </>
      )}
    </section>
  );
}
