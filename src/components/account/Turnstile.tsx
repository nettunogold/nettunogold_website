"use client";

import { useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import { RotateCw } from "lucide-react";
import { Notice } from "./ui";

// Controllo anti-bot di Cloudflare Turnstile. Supabase rifiuta la richiesta del
// codice via email senza un token valido. Ogni token vale una sola volta: per
// averne uno nuovo si rimonta il componente (cambiando la sua "key").
//
// Affidabilità (audit A7): il widget deve comparire quasi sempre.
//   - collegamento a Cloudflare aperto in anticipo (preconnect);
//   - fino a 3 tentativi di caricare lo script, e fino a 2 ripartenze
//     silenziose del widget se Cloudflare segnala un errore;
//   - token scaduto o controllo non completato in tempo: si rinnova da solo;
//   - solo se tutto fallisce compare un messaggio chiaro con «Riprova».

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const ORIGIN = "https://challenges.cloudflare.com";
const SCRIPT_SRC = `${ORIGIN}/turnstile/v0/api.js?render=explicit`;
const SCRIPT_TIMEOUT_MS = 10_000;
const SCRIPT_ATTEMPTS = 3;
const SILENT_RESETS = 2;

let scriptPromise: Promise<void> | null = null;

function injectScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    const timer = window.setTimeout(() => {
      s.remove();
      reject(new Error("turnstile-timeout"));
    }, SCRIPT_TIMEOUT_MS);
    s.onload = () => {
      window.clearTimeout(timer);
      resolve();
    };
    s.onerror = () => {
      window.clearTimeout(timer);
      s.remove();
      reject(new Error("turnstile-load"));
    };
    document.head.appendChild(s);
  });
}

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptPromise ??= (async () => {
    for (let attempt = 1; ; attempt++) {
      try {
        await injectScript();
        if (window.turnstile) return;
        throw new Error("turnstile-missing");
      } catch (error) {
        if (attempt >= SCRIPT_ATTEMPTS) {
          scriptPromise = null;
          throw error;
        }
        await new Promise((r) => window.setTimeout(r, 1500 * attempt));
      }
    }
  })();
  return scriptPromise;
}

export function Turnstile({
  onToken,
  googleAvailable = true,
}: {
  onToken: (token: string | null) => void;
  googleAvailable?: boolean;
}) {
  preconnect(ORIGIN);
  const ref = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    onTokenRef.current = onToken;
  });

  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey) return;
    let widgetId: string | null = null;
    let cancelled = false;
    let resets = 0;
    const fail = () => {
      if (cancelled) return;
      onTokenRef.current(null);
      setFailed(true);
    };

    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        // Il widget normale è largo almeno 300 px: sui telefoni più stretti
        // sforerebbe lo schermo (audit A8), lì si usa quello compatto.
        const size = ref.current.clientWidth < 300 ? "compact" : "flexible";
        widgetId = window.turnstile.render(ref.current, {
          sitekey: siteKey,
          theme: "dark",
          language: "it",
          size,
          retry: "auto",
          "refresh-expired": "auto",
          "refresh-timeout": "auto",
          callback: (token: string) => {
            setFailed(false);
            onTokenRef.current(token);
          },
          "expired-callback": () => onTokenRef.current(null),
          "error-callback": () => {
            onTokenRef.current(null);
            if (resets < SILENT_RESETS && widgetId && window.turnstile) {
              resets++;
              window.setTimeout(() => {
                if (!cancelled && widgetId && window.turnstile) window.turnstile.reset(widgetId);
              }, 1000 * resets);
            } else {
              fail();
            }
            return true; // errore gestito qui
          },
          "unsupported-callback": fail,
        });
      })
      .catch(fail);

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [attempt]);

  return (
    <div className="flex flex-col gap-3">
      <div
        key={attempt}
        data-turnstile
        ref={ref}
        className={failed ? "hidden" : "flex min-h-[65px] w-full max-w-full justify-center overflow-hidden"}
      />
      {failed && (
        <Notice tone="error">
          <span className="flex flex-col items-start gap-3">
            <span>
              Il controllo di sicurezza di Cloudflare non si è caricato. Di solito dipende da un blocco annunci o da
              una rete che lo filtra: disattivalo per questo sito e riprova
              {googleAvailable ? ", oppure usa «Continua con Google» qui sopra." : "."}
            </span>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setAttempt((a) => a + 1);
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-semibold text-foreground transition-colors hover:border-gold/40 hover:text-gold-light"
            >
              <RotateCw size={15} /> Riprova
            </button>
          </span>
        </Notice>
      )}
    </div>
  );
}
