import type { Metadata } from "next";
import { PlayersPage } from "@/components/admin/PlayersPage";

export const metadata: Metadata = { title: "Giocatori" };

export default function AdminPlayersPage() {
  return <PlayersPage />;
}
