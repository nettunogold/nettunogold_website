import type { Metadata } from "next";
import { ComingSoon } from "@/components/admin/ComingSoon";

export const metadata: Metadata = { title: "Series" };

export default function AdminSeriePage() {
  return <ComingSoon title="Series" what="le series" />;
}
