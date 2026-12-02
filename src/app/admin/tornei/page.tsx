import type { Metadata } from "next";
import { Suspense } from "react";
import { TorneiAdmin } from "@/components/admin/content/TorneiAdmin";

export const metadata: Metadata = { title: "Tornei" };

export default function AdminTorneiPage() {
  return (
    <Suspense>
      <TorneiAdmin />
    </Suspense>
  );
}
