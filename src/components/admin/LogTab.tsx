"use client";

import { useEffect, useState } from "react";
import { Notice, Spinner } from "@/components/account/ui";
import { adminAuditLog, adminErrorMessage, fmtDateTime, type AuditEntry } from "@/lib/admin/admin";

// Scheda "Registro": chi ha fatto cosa e quando (ultime 150 azioni).

function describe(e: AuditEntry): React.ReactNode {
  const who = <strong className="text-foreground">{e.admin_name ?? "Admin"}</strong>;
  const target = <strong className="text-foreground">{e.target_name ?? "giocatore eliminato"}</strong>;
  const extra = e.details?.reason || e.details?.note;
  const tail = extra ? <span className="text-muted"> — «{extra}»</span> : null;
  switch (e.action) {
    case "remove_registration":
      return <>{who} ha rimosso l&apos;iscrizione di {target} da <em>{e.event_title}</em>{tail}</>;
    case "restore_registration":
      return <>{who} ha ripristinato l&apos;iscrizione di {target} a <em>{e.event_title}</em></>;
    case "block":
      return <>{who} ha bloccato {target}{tail}</>;
    case "unblock":
      return <>{who} ha sbloccato {target}</>;
    default: {
      // Contenuti del sito: create_event, update_news, delete_ranking, ecc.
      const m = /^(create|update|delete|restore)_(event|series|news|ranking)$/.exec(e.action);
      if (!m) return <>{who}: {e.action}</>;
      const verb = { create: "ha creato", update: "ha modificato", delete: "ha eliminato", restore: "ha rimesso sul sito" }[m[1]];
      const what = { event: "il torneo", series: "la series", news: "la news", ranking: "la classifica" }[m[2]];
      const title = e.event_title ?? e.details?.title ?? "";
      const draft = m[1] !== "delete" && e.details?.published === false ? <span className="text-muted"> (bozza)</span> : null;
      return (
        <>
          {who} {verb} {what} <em>{title}</em>
          {draft}
        </>
      );
    }
      return <>{who}: {e.action}</>;
  }
}

export function LogTab() {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminAuditLog().then(
      (data) => !cancelled && setEntries(data),
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="card-static mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 sm:p-7">
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">Registro azioni</h2>
        <p className="text-sm text-muted">Rimozioni, ripristini e blocchi fatti dagli admin.</p>
      </header>
      {error && <Notice tone="error">{error}</Notice>}
      {entries === null && !error ? (
        <div className="flex justify-center py-6 text-gold-light">
          <Spinner className="h-5 w-5" />
        </div>
      ) : entries && entries.length === 0 ? (
        <p className="text-sm text-muted">Nessuna azione registrata.</p>
      ) : (
        <ul className="-my-2 flex flex-col">
          {entries?.map((e, i) => (
            <li key={i} className="flex flex-col gap-0.5 border-b border-white/[0.06] py-3 text-sm leading-relaxed text-foreground/85 last:border-b-0">
              <span className="text-xs tabular text-muted">{fmtDateTime(e.at)}</span>
              <span>{describe(e)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
