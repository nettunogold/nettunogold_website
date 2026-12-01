import type { Metadata } from "next";
import { ComingSoon } from "@/components/admin/ComingSoon";

export const metadata: Metadata = { title: "Palinsesto" };

export default function AdminPalinsestoPage() {
  return <ComingSoon title="Palinsesto" what="i tornei" />;
}
