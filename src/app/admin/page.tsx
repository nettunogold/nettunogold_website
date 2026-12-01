import type { Metadata } from "next";
import { Suspense } from "react";
import { Portal } from "@/components/admin/Portal";

export const metadata: Metadata = { title: "Portale tornei" };

export default function AdminHomePage() {
  // Suspense: il Portale legge ?torneo= dall'indirizzo, cosa che si sa solo
  // nel browser.
  return (
    <Suspense>
      <Portal />
    </Suspense>
  );
}
