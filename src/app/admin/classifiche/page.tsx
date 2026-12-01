import type { Metadata } from "next";
import { Suspense } from "react";
import { RankingsAdmin } from "@/components/admin/content/RankingsAdmin";

export const metadata: Metadata = { title: "Classifiche" };

export default function AdminRankingsAdminPage() {
  return (
    <Suspense>
      <RankingsAdmin />
    </Suspense>
  );
}
