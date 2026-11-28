import { cn } from "@/lib/utils";

// Elementi grafici comuni del pannello /staff.

export function Tag({ tone, children }: { tone: "gold" | "red" | "muted" | "amber"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        tone === "gold" && "border-gold/35 bg-gold/10 text-gold-light",
        tone === "red" && "border-red-400/30 bg-red-500/10 text-red-200",
        tone === "amber" && "border-amber-400/30 bg-amber-400/10 text-amber-200",
        tone === "muted" && "border-white/10 bg-white/[0.04] text-muted"
      )}
    >
      {children}
    </span>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <input
      type="search"
      className="field"
      placeholder={placeholder}
      aria-label={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoFocus={autoFocus}
    />
  );
}

export function TextAction({
  onClick,
  children,
  danger,
  disabled,
}: {
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors disabled:opacity-40",
        danger
          ? "border-red-400/25 text-red-200 hover:bg-red-500/10"
          : "border-white/12 text-foreground/85 hover:border-gold/40 hover:text-gold-light"
      )}
    >
      {children}
    </button>
  );
}
