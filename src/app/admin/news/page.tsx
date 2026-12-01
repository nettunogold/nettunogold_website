import type { Metadata } from "next";
import { Suspense } from "react";
import { NewsAdmin } from "@/components/admin/content/NewsAdmin";

export const metadata: Metadata = { title: "News" };

export default function AdminNewsAdminPage() {
  return (
    <Suspense>
      <NewsAdmin />
    </Suspense>
  );
}
