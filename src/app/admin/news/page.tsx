import type { Metadata } from "next";
import { ComingSoon } from "@/components/admin/ComingSoon";

export const metadata: Metadata = { title: "News" };

export default function AdminNewsPage() {
  return <ComingSoon title="News" what="le news" />;
}
