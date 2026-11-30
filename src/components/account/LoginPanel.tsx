"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { getSupabase } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/account/profile";
import { Turnstile } from "./Turnstile";
import { Field, Notice, Panel, Spinner } from "./ui";

// Accesso senza password: codice di 6 cifre via email, oppure Google.
// Se l'email non ha ancora un account, Supabase lo crea al primo codice.

const CODE_LENGTH = 6;

// Browser integrati nelle app (Instagram, Facebook, WhatsApp, TikTok…): Google
// vi blocca l'accesso ("disallowed_useragent"). Lì mostriamo solo il codice
// via email (audit A6, scelta del club). "; wv)" = WebView generica Android.
const IN_APP_BROWSER = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|WhatsApp|Line\/|TikTok|musical_ly|Snapchat|LinkedInApp|Pinterest|Telegram|; wv\)/i;
const noSubscribe = () => () => {};
function useInAppBrowser(): boolean {
  return useSyncExternalStore(noSubscribe, () => IN_APP_BROWSER.test(navigator.userAgent), () => false);
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function LoginPanel({ initialError, nextPath }: { initialError?: string | null; nextPath?: string | null }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState<"send" | "verify" | "google" | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const inAppBrowser = useInAppBrowser();

  const resetCaptcha = () => {
    setCaptcha(null);
    setCaptchaKey((k) => k + 1);
  };

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError("Scrivi un indirizzo email valido.");
      return;
    }
    if (!captcha) {
      setError("Attendi il controllo anti-bot qui sopra, poi riprova.");
      return;
    }
    setBusy("send");
    const { error } = await getSupabase().auth.signInWithOtp({
      email: address,
      options: { shouldCreateUser: true, captchaToken: captcha },
    });
    setBusy(null);
    resetCaptcha();
    if (error) {
      setError(errorMessage(error));
      return;
    }
    setEmail(address);
    setCode("");
    setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (code.length !== CODE_LENGTH) {
      setError(`Il codice è di ${CODE_LENGTH} cifre.`);
      return;
    }
    setBusy("verify");
    const { error } = await getSupabase().auth.verifyOtp({ email, token: code, type: "email" });
    setBusy(null);
    if (error) setError(errorMessage(error));
    // Se va a buon fine, la pagina passa da sola al profilo (onAuthStateChange).
  }

  async function google() {
    setError(null);
    setBusy("google");
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/account${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`,
      },
    });
    if (error) {
      setBusy(null);
      setError(errorMessage(error));
    }
  }

  if (step === "code") {
    return (
      <Panel
        title="Controlla la tua email"
        subtitle={
          <>
            Abbiamo inviato un codice di {CODE_LENGTH} cifre a <strong className="text-foreground">{email}</strong>.
            Se non lo trovi, guarda nella cartella spam.
          </>
        }
      >
        <form onSubmit={verifyCode} className="flex flex-col gap-5" noValidate>
          <Field label="Codice" htmlFor="otp">
            <input
              id="otp"
              className="field text-center font-display text-2xl tracking-[0.5em] tabular"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={CODE_LENGTH}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
              autoFocus
            />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" className="w-full" disabled={busy !== null}>
            {busy === "verify" && <Spinner />}
            Accedi
          </Button>
        </form>
        <button
          type="button"
          onClick={() => {
            setStep("email");
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 self-start text-sm text-muted transition-colors hover:text-gold-light"
        >
          <ArrowLeft size={16} aria-hidden />
          Cambia email o richiedi un nuovo codice
        </button>
      </Panel>
    );
  }

  return (
    <Panel
      title="Accedi o crea il tuo account"
      subtitle="Nessuna password da ricordare: ti mandiamo un codice via email. Se è la prima volta, l'account si crea in automatico."
    >
      {!inAppBrowser && (
        <>
          <Button type="button" variant="secondary" className="w-full" onClick={google} disabled={busy !== null}>
            {busy === "google" ? <Spinner /> : <GoogleIcon />}
            Continua con Google
          </Button>

          <div className="flex items-center gap-3 text-xs uppercase tracking-[0.2em] text-muted/70">
            <span className="h-px flex-1 bg-white/10" />
            oppure
            <span className="h-px flex-1 bg-white/10" />
          </div>
        </>
      )}

      <form onSubmit={sendCode} className="flex flex-col gap-5" noValidate>
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            className="field"
            autoComplete="email"
            inputMode="email"
            placeholder="nome@esempio.it"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Turnstile key={captchaKey} onToken={setCaptcha} googleAvailable={!inAppBrowser} />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={busy !== null}>
          {busy === "send" && <Spinner />}
          Ricevi il codice
        </Button>
      </form>
    </Panel>
  );
}
