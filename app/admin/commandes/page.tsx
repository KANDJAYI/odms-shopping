import type { Metadata } from "next";
import { getAdminOrders } from "@/lib/supabase/queries";
import CommandesContent from "./CommandesContent";

export const metadata: Metadata = { title: "Gestion commandes" };

export default async function AdminCommandesPage({ searchParams }: PageProps<"/admin/commandes">) {
  const [orders, params] = await Promise.all([getAdminOrders(), searchParams]);
  const status = typeof params.statut === "string" ? params.statut : "";
  const period = typeof params.periode === "string" ? params.periode : "";
  // La clé remet les filtres à jour quand on arrive par un autre lien.
  return <CommandesContent key={`${status}|${period}`} initialOrders={orders} initialStatus={status} initialPeriod={period} />;
}
