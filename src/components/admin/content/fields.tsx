"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { Spinner } from "@/components/account/ui";
import { isValidCalendarDate } from "@/lib/schemas/date-parts";
import { contentErrorMessage, uploadImage } from "@/lib/admin/content";
import { cn } from "@/lib/utils";

// Campi dei moduli del pannello (tornei, series, news, classifiche).
// I numeri si scrivono come testo e si controllano al salvataggio, così il
// telefono mostra il tastierino e un campo vuoto resta vuoto.

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card-static flex flex-col gap-5 p-4 min-[400px]:p-5 sm:p-6">
      <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-gold-light">{title}</h2>
      {children}
    </section>
  );
}

function Label({ htmlFor, children, optional }: { htmlFor?: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="flex items-baseline gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
      {children}
      {optional && <span className="text-[10px] font-medium normal-case tracking-normal text-muted/70">facoltativo</span>}
    </label>
  );
}

function Hint({ children, error }: { children?: React.ReactNode; error?: string | null }) {
  if (error) return <p className="text-xs leading-relaxed text-red-300">{error}</p>;
  if (!children) return null;
  return <p className="text-xs leading-relaxed text-muted/80">{children}</p>;
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  optional,
  placeholder,
  maxLength,
  inputMode,
  suffix,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: React.ReactNode;
  error?: string | null;
  optional?: boolean;
  placeholder?: string;
  maxLength?: number;
  inputMode?: "text" | "numeric" | "decimal";
  suffix?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id} optional={optional}>
        {label}
      </Label>
      <div className="relative">
        <input
          id={id}
          className={cn("field", suffix && "pr-10", error && "border-red-400/50")}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          inputMode={inputMode}
          aria-invalid={error ? true : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix && (
          <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted">
            {suffix}
          </span>
        )}
      </div>
      <Hint error={error}>{hint}</Hint>
    </div>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  hint,
  error,
  optional,
  rows = 5,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: React.ReactNode;
  error?: string | null;
  optional?: boolean;
  rows?: number;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} optional={optional}>
        {label}
      </Label>
      <textarea
        id={id}
        className={cn("field min-h-[120px] resize-y py-3 leading-relaxed", error && "border-red-400/50")}
        rows={rows}
        value={value}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      <Hint error={error}>{hint}</Hint>
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  hint?: React.ReactNode;
  optional?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} optional={optional}>
        {label}
      </Label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Hint>{hint}</Hint>
    </div>
  );
}

/** Interruttore acceso/spento con titolo e spiegazione. */
export function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: React.ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={id} className="text-sm font-semibold text-foreground">
          {label}
        </label>
        {description && <p className="text-xs leading-relaxed text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light/70",
          checked ? "border-gold-light bg-gold-light" : "border-white/15 bg-white/[0.06]"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "inline-block h-5 w-5 rounded-full shadow transition-transform",
            checked ? "translate-x-[22px] bg-[#17130a]" : "translate-x-[3px] bg-foreground/70"
          )}
        />
      </button>
    </div>
  );
}

// --- Data in tre caselle (GG / MM / AAAA), come nel vecchio pannello ----------

export type DateParts = { day: string; month: string; year: string };

export const emptyDate: DateParts = { day: "", month: "", year: "" };

export function partsFromIso(iso: string): DateParts {
  const [year = "", month = "", day = ""] = iso.split("-");
  return { day, month, year };
}

/** AAAA-MM-GG se la data è completa e valida, altrimenti null. */
export function isoFromParts(p: DateParts): string | null {
  const day = p.day.padStart(2, "0");
  const month = p.month.padStart(2, "0");
  if (!/^\d{2}$/.test(day) || !/^\d{2}$/.test(month) || !/^\d{4}$/.test(p.year)) return null;
  if (!isValidCalendarDate(Number(day), Number(month), Number(p.year))) return null;
  return `${p.year}-${month}-${day}`;
}

export function DateField({
  label,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  value: DateParts;
  onChange: (v: DateParts) => void;
  error?: string | null;
  hint?: React.ReactNode;
}) {
  const id = useId();
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);
  const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
  const box = cn("field px-0 text-center tabular-nums", error && "border-red-400/50");
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-muted">{label}</legend>
      <div className="flex items-center gap-2">
        <input
          id={id}
          className={cn(box, "w-16")}
          inputMode="numeric"
          placeholder="GG"
          aria-label={`${label}: giorno`}
          value={value.day}
          onChange={(e) => {
            const day = digits(e.target.value, 2);
            onChange({ ...value, day });
            if (day.length === 2) monthRef.current?.focus();
          }}
        />
        <span aria-hidden className="text-muted">/</span>
        <input
          ref={monthRef}
          className={cn(box, "w-16")}
          inputMode="numeric"
          placeholder="MM"
          aria-label={`${label}: mese`}
          value={value.month}
          onChange={(e) => {
            const month = digits(e.target.value, 2);
            onChange({ ...value, month });
            if (month.length === 2) yearRef.current?.focus();
          }}
        />
        <span aria-hidden className="text-muted">/</span>
        <input
          ref={yearRef}
          className={cn(box, "w-24")}
          inputMode="numeric"
          placeholder="AAAA"
          aria-label={`${label}: anno`}
          value={value.year}
          onChange={(e) => onChange({ ...value, year: digits(e.target.value, 4) })}
        />
      </div>
      <Hint error={error}>{hint}</Hint>
    </fieldset>
  );
}

// --- Locandine / immagini --------------------------------------------------------

export function ImagesField({
  label,
  value,
  onChange,
  folder,
  hint,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  folder: "eventi" | "serie" | "news";
  hint?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // Le immagini caricate in parallelo si aggiungono all'elenco più recente.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files).slice(0, Math.max(0, 12 - value.length));
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const url = await uploadImage(file, folder);
        latest.current = [...latest.current, url];
        onChange(latest.current);
      } catch (err) {
        setError(contentErrorMessage(err));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{label}</span>
      {value.length > 0 && (
        <ul className="flex flex-col gap-2">
          {value.map((src, i) => (
            <li key={src + i} className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- anteprima di un file appena caricato */}
              <img src={src} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              <span className="min-w-0 flex-1 truncate text-xs text-muted">{i === 0 ? "In copertina" : `Immagine ${i + 1}`}</span>
              <div className="flex shrink-0 items-center gap-1">
                <IconButton label="Sposta su" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp size={16} />
                </IconButton>
                <IconButton label="Sposta giù" disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown size={16} />
                </IconButton>
                <IconButton label="Togli immagine" danger onClick={() => onChange(value.filter((_, j) => j !== i))}>
                  <Trash2 size={16} />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => add(e.target.files)}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading > 0 || value.length >= 12}
        className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 px-4 text-sm font-semibold text-foreground/85 transition-colors hover:border-gold/40 hover:text-gold-light disabled:opacity-50"
      >
        {uploading > 0 ? <Spinner /> : <ImagePlus size={18} aria-hidden />}
        {uploading > 0 ? "Caricamento…" : value.length ? "Aggiungi un'altra immagine" : "Carica immagine"}
      </button>
      <Hint error={error}>{hint}</Hint>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors disabled:opacity-30",
        danger ? "border-red-400/25 text-red-200 hover:bg-red-500/10" : "border-white/10 text-foreground/80 hover:border-gold/40 hover:text-gold-light"
      )}
    >
      {children}
    </button>
  );
}

// --- Numeri ----------------------------------------------------------------------

/** "1.500,50" / "1500" → 1500.5; vuoto → null; non valido → NaN. */
export function parseAmount(v: string): number | null {
  const s = v.trim().replace(/\s|€/g, "");
  if (s === "") return null;
  const normalized = /,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/[.,](?=\d{3}(\D|$))/g, "");
  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}

export const amountText = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));

/** Avviso del browser se si chiude la pagina con modifiche non salvate. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
}
