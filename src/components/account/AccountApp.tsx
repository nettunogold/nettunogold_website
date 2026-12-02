"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { errorMessage, loadProfile, technicalDetail, type Profile, type ProfileField } from "@/lib/account/profile";
import { safeNextPath } from "@/lib/account/registrations";
import { LoginPanel } from "./LoginPanel";
import { ProfileForm } from "./ProfileForm";
import { AccountDashboard } from "./AccountDashboard";
import { Notice, Panel, Spinner } from "./ui";

// Area personale: decide cosa mostrare.
//   non collegato       → accesso
//   profilo incompleto  → completamento del profilo
//   profilo completo    → "Il mio account"
// Tutto avviene nel browser, che parla direttamente con Supabase: nessuna
// funzione Netlify, quindi nessun credito consumato.

function Loading() {
  return (
    <div className="card-static flex min-h-[220px] items-center justify-center text-gold-light">
      <Spinner className="h-6 w-6" />
      <span className="sr-only">Caricamento…</span>
    </div>
  );
}

/** Errore restituito da Google/Supabase nell'indirizzo dopo il rientro. */
function readRedirectError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search + window.location.hash.replace(/^#/, "&"));
  const description = params.get("error_description") ?? params.get("error");
  if (!description) return null;
  window.history.replaceState(null, "", window.location.pathname);
  if (/access_denied|cancel/i.test(description)) return "Accesso con Google annullato.";
  return "Accesso non riuscito. Riprova.";
}

/** Torneo da cui si è arrivati (?next=/eventi/...), per tornarci dopo l'accesso. */
function readNextPath(): string | null {
  if (typeof window === "undefined") return null;
  return safeNextPath(new URLSearchParams(window.location.search).get("next"));
}

export function AccountApp() {
  const router = useRouter();
  const [nextPath] = useState(readNextPath);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [data, setData] = useState<{ profile: Profile; missing: ProfileField[] } | null>(null);
  const [loadError, setLoadError] = useState<{ message: string; detail: string } | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [redirectError] = useState(readRedirectError);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  // Ogni incremento ricarica il profilo dal database.
  const [reloadTick, setReloadTick] = useState(0);
  const refresh = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadProfile(userId).then(
      (loaded) => {
        if (cancelled) return;
        setData(loaded);
        setLoadError(null);
      },
      (err) => {
        if (!cancelled) setLoadError({ message: errorMessage(err), detail: technicalDetail(err) });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [userId, reloadTick]);

  // Dati di un account precedente (es. dopo "Esci" e nuovo accesso): si ignorano.
  const current = data && data.profile.id === userId ? data : null;
  const readyToGoBack = Boolean(nextPath && current && current.missing.length === 0);

  // Profilo completo e arrivati da un torneo: si torna lì per iscriversi.
  useEffect(() => {
    if (readyToGoBack && nextPath) router.replace(nextPath);
  }, [readyToGoBack, nextPath, router]);

  if (!isSupabaseConfigured) {
    return (
      <Panel title="Area personale non disponibile" subtitle="Stiamo completando la configurazione. Riprova più tardi.">
        <span />
      </Panel>
    );
  }

  if (session === undefined) return <Loading />;
  if (!session) return <LoginPanel initialError={redirectError} nextPath={nextPath} />;

  if (loadError) {
    return (
      <Panel title="Non riusciamo a caricare il tuo profilo">
        <Notice tone="error">{loadError.message}</Notice>
        <p className="break-words text-xs text-muted/80">Dettaglio tecnico: {loadError.detail}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" onClick={refresh} className="text-sm font-semibold text-gold-light underline underline-offset-2">
            Riprova
          </button>
          {/* Esce solo da questo dispositivo, anche se Supabase non risponde: così non si resta bloccati. */}
          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              await getSupabase().auth.signOut({ scope: "local" });
              setLoadError(null);
              setSigningOut(false);
            }}
            className="text-sm text-muted underline underline-offset-2 hover:text-foreground"
          >
            Esci e accedi di nuovo
          </button>
        </div>
      </Panel>
    );
  }
  if (!current || readyToGoBack) return <Loading />;

  if (current.missing.length > 0) {
    return <ProfileForm key={current.profile.id} profile={current.profile} missing={current.missing} onSaved={refresh} />;
  }
  return <AccountDashboard profile={current.profile} onChanged={refresh} />;
}
