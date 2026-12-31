import { startOfDay } from "@/lib/admin/dashboard";
import type { Order, Profile } from "@/types";

const DAY = 86_400_000;
export const NEW_DAYS = 30;
/** Au-delà, un client qui a déjà acheté mérite un message. */
export const QUIET_DAYS = 60;

export interface Customer {
  /** Identifiant du compte, ou de la première commande pour un achat sans compte. */
  key: string;
  account: boolean;
  active: boolean;
  name: string;
  phone: string;
  email: string;
  city: string;
  /** Inscription ou première commande, la plus ancienne des deux. */
  since: number;
  lastAt: number | null;
  orders: number;
  /** Commandes ni annulées ni retournées. */
  kept: number;
  open: number;
  delivered: number;
  /** Montant des commandes livrées. */
  spent: number;
}

/** 062 57 37 48, +241 62 57 37 48 et 62573748 sont le même numéro. */
export const phoneKey = (phone?: string | null) => {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-8) : "";
};

export const showPhone = (phone: string) => {
  const digits = phone.replace(/\D/g, "").replace(/^(00)?241/, "").replace(/^0/, "");
  return digits.length === 8 ? `+241 ${digits.replace(/(..)(?=.)/g, "$1 ")}` : phone;
};

/** Les comptes clients et les personnes qui ont commandé sans compte, avec leurs commandes. */
export function groupCustomers(profiles: Profile[], orders: Order[]) {
  const accounts = profiles.filter((p) => p.role === "customer");
  const groups = new Map<string, { profile?: Profile; orders: Order[] }>(accounts.map((profile) => [profile.id, { profile, orders: [] }]));
  // Un numéro partagé par deux comptes ne désigne personne en particulier.
  const byPhone = new Map<string, string | null>();
  for (const p of accounts) {
    const phone = phoneKey(p.phone);
    if (phone) byPhone.set(phone, byPhone.has(phone) ? null : p.id);
  }
  for (const order of orders) {
    const phone = phoneKey(order.customer_phone);
    const id = order.user_id && groups.has(order.user_id) ? order.user_id : (phone && byPhone.get(phone)) || `guest:${phone || order.id}`;
    const group = groups.get(id);
    if (group) group.orders.push(order);
    else groups.set(id, { orders: [order] });
  }

  return [...groups.values()].map(({ profile, orders: unsorted }) => {
    const list = unsorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const last = list[0], first = list[list.length - 1];
    const kept = list.filter((o) => o.order_status !== "cancelled" && o.order_status !== "returned");
    const delivered = list.filter((o) => o.order_status === "delivered");
    const customer: Customer = {
      key: profile?.id ?? first.id,
      account: Boolean(profile),
      active: profile?.is_active ?? true,
      name: [profile?.first_name, profile?.last_name].map((n) => n?.trim()).filter(Boolean).join(" ") || last?.customer_name || profile?.email?.split("@")[0] || "Client",
      phone: profile?.phone || last?.customer_phone || "",
      email: profile?.email || list.find((o) => o.customer_email)?.customer_email || "",
      city: (last?.delivery_city ?? "").trim().replace(/^./, (l) => l.toUpperCase()),
      since: Math.min(...[profile?.created_at, first?.created_at].filter(Boolean).map((d) => Date.parse(d as string))),
      lastAt: last ? Date.parse(last.created_at) : null,
      orders: list.length,
      kept: kept.length,
      open: kept.length - delivered.length,
      delivered: delivered.length,
      spent: delivered.reduce((total, o) => total + (o.total_amount ?? 0), 0),
    };
    return { customer, profile, orders: list };
  });
}

export const isNew = (c: Customer, now: number) => c.since >= startOfDay(now) - (NEW_DAYS - 1) * DAY;
export const isLoyal = (c: Customer) => c.kept >= 2;
/** A déjà acheté, rien en cours, et silencieux depuis un moment. */
export const isQuiet = (c: Customer, now: number) => c.kept > 0 && c.open === 0 && c.lastAt !== null && now - c.lastAt > QUIET_DAYS * DAY;

/** « aujourd'hui », « hier », « il y a 12 jours », « il y a 3 mois ». */
export function ago(at: number, now: number) {
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days < 60) return `il y a ${days} jours`;
  if (days < 730) return `il y a ${Math.floor(days / 30.44)} mois`;
  return `il y a ${Math.floor(days / 365.25)} ans`;
}
