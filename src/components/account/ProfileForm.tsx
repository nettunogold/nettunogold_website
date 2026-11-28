"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  errorMessage,
  normalizePhone,
  updateProfile,
  type Profile,
  type ProfileField,
  type ProfileUpdate,
} from "@/lib/account/profile";
import { Field, Notice, Panel, Spinner } from "./ui";

// Completamento del profilo, obbligatorio per tutti (anche con Google).
// - Primo completamento: si mostrano tutti i campi base.
// - Profilo già completato in passato a cui manca un campo aggiunto dopo:
//   si mostrano solo i campi mancanti, indicati dal database.

const MONTHS = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
];

function adultCutoffYear() {
  return new Date().getFullYear() - 18;
}

function BirthDateSelect({
  value,
  onChange,
}: {
  value: { d: string; m: string; y: string };
  onChange: (v: { d: string; m: string; y: string }) => void;
}) {
  const maxYear = adultCutoffYear();
  const years = Array.from({ length: maxYear - 1920 + 1 }, (_, i) => String(maxYear - i));
  return (
    <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2" role="group" aria-label="Data di nascita">
      <select aria-label="Giorno" className="field" value={value.d} onChange={(e) => onChange({ ...value, d: e.target.value })}>
        <option value="">Giorno</option>
        {Array.from({ length: 31 }, (_, i) => (
          <option key={i} value={String(i + 1)}>
            {i + 1}
          </option>
        ))}
      </select>
      <select aria-label="Mese" className="field" value={value.m} onChange={(e) => onChange({ ...value, m: e.target.value })}>
        <option value="">Mese</option>
        {MONTHS.map((name, i) => (
          <option key={name} value={String(i + 1)}>
            {name}
          </option>
        ))}
      </select>
      <select aria-label="Anno" className="field" value={value.y} onChange={(e) => onChange({ ...value, y: e.target.value })}>
        <option value="">Anno</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Data AAAA-MM-GG, o null se incompleta o inesistente (es. 31 febbraio). */
function toIsoDate({ d, m, y }: { d: string; m: string; y: string }): string | null {
  if (!d || !m || !y) return null;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (date.getUTCDate() !== Number(d) || date.getUTCMonth() !== Number(m) - 1) return null;
  return date.toISOString().slice(0, 10);
}

function isAdult(iso: string): boolean {
  const [y, m, d] = iso.split("-").map(Number);
  const today = new Date();
  const eighteenth = new Date(y + 18, m - 1, d);
  return eighteenth <= new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

export function ProfileForm({
  profile,
  missing,
  onSaved,
}: {
  profile: Profile;
  missing: ProfileField[];
  onSaved: () => void;
}) {
  const firstTime = profile.completed_at === null;
  const show = (field: ProfileField) => firstTime || missing.includes(field);

  const [firstName, setFirstName] = useState(profile.first_name ?? "");
  const [lastName, setLastName] = useState(profile.last_name ?? "");
  const [birth, setBirth] = useState(() => {
    const [y, m, d] = (profile.birth_date ?? "").split("-");
    return { d: d ? String(Number(d)) : "", m: m ? String(Number(m)) : "", y: y ?? "" };
  });
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [privacy, setPrivacy] = useState(profile.privacy_accepted_at !== null);
  const [marketing, setMarketing] = useState(profile.marketing_consent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const changes: ProfileUpdate = {};

    if (show("first_name") || show("last_name")) {
      if (!firstName.trim() || !lastName.trim()) return setError("Scrivi nome e cognome.");
      changes.first_name = firstName.trim();
      changes.last_name = lastName.trim();
    }
    if (show("birth_date")) {
      const iso = toIsoDate(birth);
      if (!iso) return setError("Scegli una data di nascita valida.");
      if (!isAdult(iso)) return setError("Per creare un account devi essere maggiorenne.");
      changes.birth_date = iso;
    }
    if (show("phone")) {
      const normalized = normalizePhone(phone);
      if (!normalized) return setError("Il numero di telefono non è valido.");
      changes.phone = normalized;
    }
    if (show("privacy")) {
      if (!privacy) return setError("Per continuare devi dichiarare di aver letto l'informativa privacy.");
      // L'ora vera la registra il database.
      changes.privacy_accepted_at = new Date().toISOString();
    }
    if (firstTime) changes.marketing_consent = marketing;

    setBusy(true);
    try {
      await updateProfile(profile.id, changes);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Panel
      title={firstTime ? "Completa il tuo profilo" : "Mancano alcuni dati"}
      subtitle={
        firstTime
          ? "Ci servono per iscriverti ai tornei e riconoscerti in sala. Lo fai una volta sola."
          : "Abbiamo aggiunto qualche informazione necessaria per le iscrizioni. Completa i campi qui sotto."
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        {show("first_name") && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nome" htmlFor="first_name">
              <input id="first_name" className="field" autoComplete="given-name" maxLength={60} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </Field>
            <Field label="Cognome" htmlFor="last_name">
              <input id="last_name" className="field" autoComplete="family-name" maxLength={60} value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </Field>
          </div>
        )}

        {show("birth_date") && (
          <Field label="Data di nascita" hint="Il sito è riservato ai maggiorenni. In sala ti chiederemo un documento.">
            <BirthDateSelect value={birth} onChange={setBirth} />
          </Field>
        )}

        {firstTime && (show("first_name") || show("birth_date")) && (
          <p className="-mt-1 text-xs leading-relaxed text-muted/80">
            Dopo il salvataggio nome, cognome e data di nascita non si possono più modificare dal sito: per correggerli
            dovrai contattare il club.
          </p>
        )}

        {show("phone") && (
          <Field label="Telefono" htmlFor="phone" hint="Senza prefisso consideriamo un numero italiano. Un account per numero.">
            <input id="phone" type="tel" className="field" autoComplete="tel" inputMode="tel" placeholder="333 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        )}

        {firstTime && profile.email && (
          <Field label="Email">
            <p className="field flex items-center text-muted">{profile.email}</p>
          </Field>
        )}

        {(show("privacy") || firstTime) && (
          <div className="flex flex-col gap-3 pt-1">
            {show("privacy") && (
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-foreground/90">
                <input type="checkbox" className="check" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
                <span>
                  Ho letto l&apos;
                  <Link href="/privacy" target="_blank" className="text-gold-light underline underline-offset-2">
                    informativa privacy
                  </Link>
                  . <span className="text-muted">(obbligatorio)</span>
                </span>
              </label>
            )}
            {firstTime && (
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-foreground/90">
                <input type="checkbox" className="check" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
                <span>
                  Voglio ricevere novità e promozioni del club. <span className="text-muted">(facoltativo)</span>
                </span>
              </label>
            )}
          </div>
        )}

        {error && <Notice tone="error">{error}</Notice>}

        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Spinner />}
          Salva e continua
        </Button>
      </form>
    </Panel>
  );
}
