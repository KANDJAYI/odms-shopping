import type { Metadata } from "next";
import { groupCustomers } from "@/lib/admin/customers";
import { getAdminMessages, getAdminOrders, getAdminProfiles } from "@/lib/supabase/queries";
import Inbox, { type KnownCustomer } from "./Inbox";

export const metadata: Metadata = { title: "Messages" };

/** L'heure du serveur : la même au rendu et dans le navigateur. */
const serverNow = async () => Date.now();

export default async function AdminMessagesPage() {
  const [messages, profiles, orders] = await Promise.all([getAdminMessages(), getAdminProfiles(), getAdminOrders()]);
  const emails = new Set((messages ?? []).map((m) => m.email?.trim().toLowerCase()).filter(Boolean));
  const known: Record<string, KnownCustomer> = {};
  for (const { customer: c, orders: list } of groupCustomers(profiles, orders)) {
    const email = c.email.trim().toLowerCase(), [last] = list;
    if (emails.has(email)) known[email] = { key: c.key, name: c.name, phone: c.phone, city: c.city, kept: c.kept, spent: c.spent, last: last && { id: last.id, number: last.order_number, status: last.order_status } };
  }
  const numbers = Object.fromEntries(orders.map((o) => [o.order_number, o.id]));
  const cited = Object.fromEntries((messages ?? []).flatMap((m) => (`${m.subject ?? ""} ${m.message}`.toUpperCase().match(/ODMS-\d{4}-\d{4,6}/g) ?? []).filter((n) => numbers[n]).map((n) => [n, numbers[n]])));
  return <Inbox messages={messages ?? []} failed={!messages} known={known} orders={cited} now={await serverNow()} />;
}
