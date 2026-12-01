import type { Metadata } from "next";
import { Suspense } from "react";
import { SeriesAdmin } from "@/components/admin/content/SeriesAdmin";

export const metadata: Metadata = { title: "Series" };

export default function AdminSeriesAdminPage() {
  return (
    <Suspense>
      <SeriesAdmin />
    </Suspense>
  );
}
