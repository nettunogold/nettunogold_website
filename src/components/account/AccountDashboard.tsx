"use client";

import { useState } from "react";
import { Lock, LogOut, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { getSupabase } from "@/lib/supabase/client";
import {
  deleteMyAccount,
  errorMessage,
  formatPhone,
  normalizePhone,
  updateProfile,
  type Profile,
} from "@/lib/account/profile";
import { countUpcomingRegistrations } from "@/lib/account/registrations";
import { formatDatePlainIt } from "@/lib/utils";
import { Field, Notice, Panel, Spinner } from "./ui";
import { MyRegistrations } from "./MyRegistrations";

// Pagina "Il mio account" per chi ha il profilo completo.

function Row({ label, value, locked, action }: { label: string; value: React.ReactNode; locked?: boolean; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/[0.06] py-3.5 last:border-b-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{label}</span>
        <span className="truncate text-[15px] text-foreground">{value}</span>
      </div>
      {action ??
        (locked && (
          <Lock size={15} className="shrink-0 text-muted/60" aria-label="Si modifica solo contattando il club" />
        ))}
    </div>
  );
}

function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gold-light transition-colors hover:border-gold/40"
    >
      <Pencil size={15} aria-hidden />
    </button>
  );
}

function PhoneEditor({ profile, onDone }: { profile: Profile; onDone: (saved: boolean) => void }) {
  const [phone, setPhone] = useState(profile.phone ? formatPhone(profile.phone) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const normalized = normalizePhone(phone);
    if (!normalized) return setError("Il numero di telefono non è valido.");
    setBusy(true);
    try {
      await updateProfile(profile.id, { phone: normalized });
      onDone(true);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3 py-3.5" noValidate>
      <Field label="Nuovo telefono" htmlFor="new-phone">
        <input id="new-phone" type="tel" className="field" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy && <Spinner />}
          Salva
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={() => onDone(false)}>
          Annulla
        </Button>
      </div>
    </form>
  );
}

// Cambio email: Supabase manda un codice al nuovo indirizzo, che va inserito qui.
function EmailEditor({ onDone }: { onDone: (saved: boolean) => void }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError("Scrivi un indirizzo email valido.");
    setBusy(true);
    const { error } = await getSupabase().auth.updateUser({ email: address });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    setEmail(address);
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error } = await getSupabase().auth.verifyOtp({ email, token: code, type: "email_change" });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    onDone(true);
  }

  return (
    <form onSubmit={step === "email" ? send : verify} className="flex flex-col gap-3 py-3.5" noValidate>
      {step === "email" ? (
        <Field label="Nuova email" htmlFor="new-email">
          <input id="new-email" type="email" className="field" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
      ) : (
        <Field label="Codice ricevuto" htmlFor="email-otp" hint={<>Lo abbiamo inviato a {email}.</>}>
          <input
            id="email-otp"
            className="field text-center font-display text-xl tracking-[0.4em] tabular"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            autoFocus
          />
        </Field>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy && <Spinner />}
          {step === "email" ? "Invia codice" : "Conferma"}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={() => onDone(false)}>
          Annulla
        </Button>
      </div>
    </form>
  );
}

function DeleteAccount({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Iscrizioni a tornei futuri che l'eliminazione annullerebbe (null finché non si sa).
  const [upcoming, setUpcoming] = useState<number | null>(null);

  function openBox() {
    setOpen(true);
    setUpcoming(null);
    // Se il conteggio non riesce, il riquadro funziona lo stesso, senza avviso.
    countUpcomingRegistrations(userId).then(setUpcoming, () => setUpcoming(0));
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await deleteMyAccount();
      // La pagina torna da sola al riquadro di accesso (onAuthStateChange).
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={openBox}
        className="inline-flex items-center gap-2 self-start text-sm text-muted transition-colors hover:text-red-300"
      >
        <Trash2 size={15} aria-hidden />
        Elimina account
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-red-400/20 bg-red-500/[0.05] p-5">
      {upcoming != null && upcoming > 0 && (
        <p role="status" className="text-sm font-semibold leading-relaxed text-red-100">
          {upcoming === 1
            ? "Hai 1 iscrizione in programma: verrà annullata."
            : `Hai ${upcoming} iscrizioni in programma: verranno annullate.`}
        </p>
      )}
      <p className="text-sm leading-relaxed text-foreground/90">
        Il tuo account e i tuoi dati verranno cancellati definitivamente. L&apos;operazione non si può annullare.
        Per confermare scrivi <strong>ELIMINA</strong>.
      </p>
      <input className="field" aria-label="Scrivi ELIMINA per confermare" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={confirm.trim().toUpperCase() !== "ELIMINA" || busy}
          onClick={remove}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-red-500/90 px-5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
        >
          {busy && <Spinner />}
          Elimina definitivamente
        </button>
        <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(false)}>
          Annulla
        </Button>
      </div>
    </div>
  );
}

export function AccountDashboard({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const [editing, setEditing] = useState<"phone" | "email" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [marketingBusy, setMarketingBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = (message: string) => (saved: boolean) => {
    setEditing(null);
    if (saved) {
      setNotice(message);
      onChanged();
    }
  };

  async function toggleMarketing() {
    setMarketingBusy(true);
    setError(null);
    try {
      await updateProfile(profile.id, { marketing_consent: !profile.marketing_consent });
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    }
    setMarketingBusy(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel title={`Ciao, ${profile.first_name}`} subtitle="Questi sono i dati del tuo account.">
        {notice && <Notice tone="success">{notice}</Notice>}
        <div className="flex flex-col">
          <Row label="Nome e cognome" value={`${profile.first_name} ${profile.last_name}`} locked />
          <Row label="Data di nascita" value={profile.birth_date ? formatDatePlainIt(profile.birth_date) : "—"} locked />
          {editing === "email" ? (
            <EmailEditor onDone={done("Email aggiornata.")} />
          ) : (
            <Row
              label="Email"
              value={profile.email ?? "—"}
              action={<EditButton label="Modifica email" onClick={() => { setNotice(null); setEditing("email"); }} />}
            />
          )}
          {editing === "phone" ? (
            <PhoneEditor profile={profile} onDone={done("Telefono aggiornato.")} />
          ) : (
            <Row
              label="Telefono"
              value={profile.phone ? formatPhone(profile.phone) : "—"}
              action={<EditButton label="Modifica telefono" onClick={() => { setNotice(null); setEditing("phone"); }} />}
            />
          )}
        </div>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted/80">
          <Lock size={13} className="mt-0.5 shrink-0" aria-hidden />
          Nome, cognome e data di nascita si correggono solo contattando il club.
        </p>
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-foreground/90">
          <input type="checkbox" className="check" checked={profile.marketing_consent} disabled={marketingBusy} onChange={toggleMarketing} />
          <span>Voglio ricevere novità e promozioni del club.</span>
        </label>
        {error && <Notice tone="error">{error}</Notice>}
      </Panel>

      <MyRegistrations userId={profile.id} />

      <div className="flex flex-col gap-5 px-1">
        <Button type="button" variant="secondary" className="self-start" onClick={() => getSupabase().auth.signOut({ scope: "local" })}>
          <LogOut size={16} aria-hidden />
          Esci
        </Button>
        <DeleteAccount userId={profile.id} />
      </div>
    </div>
  );
}
