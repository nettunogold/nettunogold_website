"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatDateIt } from "@/lib/utils";

type Candidate = { slug: string; title: string; date: string; time: string };

// Lo slug automatico di un torneo è "titolo-GG-MM" (con "-AAAA" se serve).
const SLUG = /^(.*)-(\d{2})-(\d{2})(?:-(\d{4}))?$/;

// Audit A5: se lo staff cambia titolo o data di un torneo, cambia anche il
// suo indirizzo e i link già condivisi (WhatsApp, Instagram) finiscono qui.
// Proponiamo i tornei recenti o futuri con lo stesso giorno (titolo cambiato)
// o lo stesso nome (data cambiata). Nessun rimando automatico: con tornei
// settimanali dallo stesso nome si finirebbe sul torneo sbagliato.
export function MovedEventHint() {
  const pathname = usePathname();
  const [matches, setMatches] = useState<Candidate[]>([]);

  useEffect(() => {
    const m = /^\/eventi\/([^/]+)\/?$/.exec(pathname ?? "");
    const parts = m ? SLUG.exec(decodeURIComponent(m[1])) : null;
    if (!parts) return;
    const [, title, day, month] = parts;
    let cancelled = false;

    fetch("/api/eventi")
      .then((res) => (res.ok ? (res.json() as Promise<Candidate[]>) : []))
      .then((events) => {
        if (cancelled) return;
        // Solo tornei degli ultimi 60 giorni o futuri.
        const cutoff = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
        const recent = events.filter((e) => e.date >= cutoff);
        const sameDay = recent.filter((e) => e.date.slice(5) === `${month}-${day}`);
        const sameTitle = recent.filter((e) => SLUG.exec(e.slug)?.[1] === title);
        const seen = new Set<string>();
        const list = [...sameDay, ...sameTitle].filter((e) => !seen.has(e.slug) && seen.add(e.slug));
        setMatches(list.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  if (matches.length === 0) return null;
  return (
    <div className="glass w-full max-w-md rounded-2xl p-5 text-left">
      <p className="text-sm font-semibold text-foreground">Forse cercavi uno di questi tornei:</p>
      <ul className="mt-3 flex flex-col gap-2">
        {matches.map((e) => (
          <li key={e.slug}>
            <Link
              href={`/eventi/${e.slug}`}
              className="flex min-h-11 flex-col justify-center rounded-xl border border-white/10 px-4 py-2 transition-colors hover:border-gold/40"
            >
              <span className="font-semibold text-gold-light">{e.title}</span>
              <span className="text-xs text-muted">
                {formatDateIt(e.date)} · ore {e.time}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
