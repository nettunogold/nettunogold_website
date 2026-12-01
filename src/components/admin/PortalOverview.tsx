"use client";

import { useEffect, useState } from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Notice, Spinner } from "@/components/account/ui";
import { adminErrorMessage, adminOverview, type AdminOverview } from "@/lib/admin/admin";
import { cn } from "@/lib/utils";
import { DailyBars, type BarDatum } from "./charts";

// Riepilogo in cima al Portale tornei: quattro numeri e le iscrizioni degli
// ultimi 30 giorni.

/** Differenza con il periodo precedente: «+3 rispetto ai 7 giorni prima». */
function Delta({ now, before, against }: { now: number; before: number; against: string }) {
  const diff = now - before;
  const Icon = diff > 0 ? TrendingUp : diff < 0 ? TrendingDown : Minus;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        diff > 0 ? "text-emerald-300" : diff < 0 ? "text-red-300" : "text-muted"
      )}
    >
      <Icon size={13} aria-hidden />
      {diff === 0 ? `uguale ${against}` : `${diff > 0 ? "+" : "−"}${Math.abs(diff)} rispetto ${against}`}
    </span>
  );
}

function Stat({ label, value, children }: { label: string; value: number; children?: React.ReactNode }) {
  return (
    <div className="card-static flex flex-col gap-1.5 p-4 sm:p-5">
      <span className="text-xs text-muted">{label}</span>
      <span className="font-display text-3xl font-bold tracking-tight text-foreground">{value}</span>
      {children && <span className="min-h-4">{children}</span>}
    </div>
  );
}

const dayFmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", ...opts });

export function PortalOverview() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminOverview().then(
      (d) => !cancelled && setData(d),
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) {
    return (
      <div className="flex justify-center py-10 text-gold-light">
        <Spinner className="h-5 w-5" />
      </div>
    );
  }

  // I giorni arrivano come AAAA-MM-GG (ora italiana): si leggono in UTC per
  // non spostarli di un giorno.
  const bars: BarDatum[] = data.daily.map((d) => {
    const date = new Date(`${d.day}T00:00:00Z`);
    return {
      key: d.day,
      label: dayFmt({ day: "numeric", month: "short" }).format(date),
      longLabel: dayFmt({ weekday: "long", day: "numeric", month: "long" }).format(date),
      value: d.registrations,
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Iscrizioni negli ultimi 7 giorni" value={data.registrations_7d}>
          <Delta now={data.registrations_7d} before={data.registrations_prev_7d} against="ai 7 giorni prima" />
        </Stat>
        <Stat label="Iscritti ai prossimi tornei" value={data.upcoming_registered}>
          <span className="text-xs text-muted">
            {data.upcoming_events === 1 ? "1 torneo in programma" : `${data.upcoming_events} tornei in programma`}
          </span>
        </Stat>
        <Stat label="Giocatori registrati" value={data.players_total}>
          <span className="text-xs text-muted">
            {data.players_new_7d === 1 ? "1 nuovo" : `${data.players_new_7d} nuovi`} negli ultimi 7 giorni
          </span>
        </Stat>
        <Stat label="Annullamenti negli ultimi 7 giorni" value={data.cancellations_7d} />
      </div>
      <div className="card-static p-4 sm:p-6">
        <DailyBars
          title="Iscrizioni giorno per giorno"
          subtitle="Ultimi 30 giorni · iscrizioni ancora valide, per giorno in cui sono state fatte"
          data={bars}
          unit={["iscrizione", "iscrizioni"]}
        />
      </div>
    </div>
  );
}
