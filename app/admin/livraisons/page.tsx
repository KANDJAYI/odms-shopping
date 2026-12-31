import type { Metadata } from "next";
import { startOfDay } from "@/lib/admin/dashboard";
import { getDeliveryAgents, getDeliveryOrders } from "@/lib/supabase/queries";
import ControlRoom from "./ControlRoom";

export const metadata: Metadata = { title: "Livreurs & Tracking" };

/** L'heure du serveur : la même au rendu et dans le navigateur. */
const serverNow = async () => Date.now();

export default async function AdminLivraisonsPage() {
  const now = await serverNow();
  const [orders, agents] = await Promise.all([getDeliveryOrders(startOfDay(now)), getDeliveryAgents()]);
  return <ControlRoom orders={orders} agents={agents ?? []} ready={agents !== null} serverNow={now} />;
}
