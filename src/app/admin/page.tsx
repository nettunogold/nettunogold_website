import type { Metadata } from "next";
import { Suspense } from "react";
import { Portal } from "@/components/admin/Portal";

export const metadata: Metadata = { title: "Panoramica" };

export default function AdminHomePage() {
  // Suspense: la Panoramica legge ?torneo= dall'indirizzo, cosa che si sa solo
  // nel browser.
  return (
    <Suspense>
      <Portal />
    </Suspense>
  );
}
