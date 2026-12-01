import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";

// Pannello admin unico: niente intestazione e piè di pagina del sito, niente
// disclaimer 18+. Pagine statiche: i dati arrivano nel browser solo se il
// database riconosce l'account come admin. Fuori da menu, sitemap e motori
// di ricerca.
export const metadata: Metadata = {
  title: { default: "Pannello admin", template: "%s — Pannello admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
