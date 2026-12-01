import type { Metadata } from "next";
import { Suspense } from "react";
import { Palinsesto } from "@/components/admin/content/Palinsesto";

export const metadata: Metadata = { title: "Palinsesto" };

export default function AdminPalinsestoPage() {
  return (
    <Suspense>
      <Palinsesto />
    </Suspense>
  );
}
