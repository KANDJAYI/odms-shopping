import type { Metadata } from "next";
import { groupCustomers } from "@/lib/admin/customers";
import { getAdminOrders, getAdminProfiles } from "@/lib/supabase/queries";
import ClientsContent from "./ClientsContent";

export const metadata: Metadata = { title: "Clients" };

/** L'heure du serveur : la même au rendu et dans le navigateur. */
const serverNow = async () => Date.now();

export default async function AdminClientsPage() {
  const [profiles, orders] = await Promise.all([getAdminProfiles(), getAdminOrders()]);
  return <ClientsContent customers={groupCustomers(profiles, orders).map((g) => g.customer)} now={await serverNow()} />;
}
