import type { Metadata } from "next";
import { getAdminPayments, getDeliveryAgents } from "@/lib/supabase/queries";
import PaymentsBoard from "./PaymentsBoard";

export const metadata: Metadata = { title: "Paiements" };

/** L'heure du serveur : la même au rendu et dans le navigateur. */
const serverNow = async () => Date.now();

export default async function AdminPaiementsPage({ searchParams }: PageProps<"/admin/paiements">) {
  const [payments, agents, { voir }] = await Promise.all([getAdminPayments(), getDeliveryAgents(), searchParams]);
  const names = Object.fromEntries((agents ?? []).map((a) => [a.id, a.name]));
  return <PaymentsBoard payments={payments ?? []} failed={!payments} couriers={names} initialView={typeof voir === "string" ? voir : ""} now={await serverNow()} />;
}
