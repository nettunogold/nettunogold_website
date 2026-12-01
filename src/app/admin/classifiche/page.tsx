import type { Metadata } from "next";
import { ComingSoon } from "@/components/admin/ComingSoon";

export const metadata: Metadata = { title: "Classifiche" };

export default function AdminClassifichePage() {
  return <ComingSoon title="Classifiche" what="le classifiche" />;
}
