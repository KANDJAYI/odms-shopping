import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminOrderById } from "@/lib/supabase/queries";
import OrderDetailClient from "./OrderDetailClient";

export const metadata: Metadata = { title: "Détail commande" };

/** L'heure du serveur : la même au rendu et dans le navigateur. */
const serverNow = async () => Date.now();

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getAdminOrderById(id);
  if (!order) notFound();

  return <OrderDetailClient order={order} now={await serverNow()} />;
}
