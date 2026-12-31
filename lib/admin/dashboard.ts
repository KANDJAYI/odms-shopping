import type { OrderStatus, PaymentMethod } from "@/types";
import { mapCity } from "./gabon";

export type PeriodKey = "today" | "week" | "month";

export interface RawOrder {
  id: string; order_number: string; customer_name: string; delivery_city: string;
  payment_method: PaymentMethod; payment_status: string; order_status: OrderStatus;
  total_amount: number; created_at: string;
  items: { product_id: string | null; product_name: string; quantity: number; total_price: number }[];
  tracking: { status: string; created_at: string }[];
}
export interface RawProduct {
  id: string; name: string; status: string; stock_quantity: number; main_image_url: string | null;
  category: { name: string } | null; variants: { stock_quantity: number }[];
}
export interface RawDashboard {
  orders: RawOrder[]; products: RawProduct[]; customers: { created_at: string }[];
  unreadMessages: number; pendingReviews: number; dailyGoal: number | null; latency: number; now: number;
  /** Faux si une partie des données n'a pas pu être lue. */
  complete: boolean;
}

export interface SeriesPoint { label: string; full: string; orders: number | null; previous: number; sales: number }
export interface HourSlot { label: string; cash: number; airtel: number; moov: number }
export interface Ranked { name: string; sales: number; quantity: number }
export interface PeriodData {
  sales: number; previousSales: number; orders: number; previousOrders: number; goalDays: number;
  basket: number; delivered: number; cancelled: number; newCustomers: number;
  series: SeriesPoint[]; hours: HourSlot[]; cities: { name: string; orders: number }[]; elsewhere: number;
  categories: Ranked[]; products: Ranked[];
}
export interface Priority { id: string; level: "critical" | "warning" | "info"; title: string; detail: string; href: string }
export interface StockAlert { id: string; name: string; image: string | null; stock: number; daysLeft: number | null }
export interface DashboardData {
  now: number; latency: number; complete: boolean; dailyGoal: number | null; periods: Record<PeriodKey, PeriodData>;
  toConfirm: number; oldestMinutes: number; medianMinutes: number | null; answered: number;
  pipeline: { status: OrderStatus; count: number }[];
  online: number; soldOut: number; lowStock: number; unreadMessages: number; pendingReviews: number;
  priorities: Priority[]; stock: StockAlert[];
  recent: { id: string; number: string; customer: string; city: string; total: number; status: OrderStatus; at: number }[];
}

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** Le Gabon est à UTC+1 toute l'année ; le serveur, lui, est à l'heure universelle. */
const OFFSET = HOUR;
export const LATE_AFTER_MINUTES = 120;
const LOW_STOCK = 5;
const OPEN: OrderStatus[] = ["pending", "confirmed", "preparing", "shipped", "out_for_delivery"];
const DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const local = (time: number) => new Date(time + OFFSET);
export const startOfDay = (time: number) => Math.floor((time + OFFSET) / DAY) * DAY - OFFSET;
export const clock = (time: number) => {
  const d = local(time);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};
export const shortDate = (time: number) => {
  const d = local(time);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
export const duration = (minutes: number) => {
  if (minutes < 1) return "moins d'1 min";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h${Math.round(minutes % 60) ? ` ${String(Math.floor(minutes % 60)).padStart(2, "0")}` : ""}`;
  return `${Math.floor(minutes / 1440)} jours`;
};

const isSale = (o: RawOrder) => o.order_status !== "cancelled" && o.order_status !== "returned";
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function buildPeriod(key: PeriodKey, raw: RawDashboard, categoryOf: Map<string, string>): PeriodData {
  const days = key === "today" ? 1 : key === "week" ? 7 : 30;
  const start = startOfDay(raw.now) - (days - 1) * DAY;
  const between = (from: number, to: number) => raw.orders.filter((o) => {
    const at = Date.parse(o.created_at);
    return at >= from && at <= to;
  });
  const all = between(start, raw.now);
  // Même durée, jusqu'à la même heure : une matinée se compare à une matinée.
  const before = between(start - days * DAY, raw.now - days * DAY).filter(isSale);
  const wholeBefore = between(start - days * DAY, start - 1).filter(isSale);
  const sold = all.filter(isSale);

  const step = key === "today" ? HOUR : DAY, count = key === "today" ? 24 : days;
  const series = Array.from({ length: count }, (_, i): SeriesPoint => {
    const from = start + i * step;
    const inside = (o: RawOrder, shift = 0) => { const at = Date.parse(o.created_at) + shift; return at >= from && at < from + step; };
    const mine = sold.filter((o) => inside(o));
    const d = local(from);
    return {
      label: key === "today" ? `${i} h` : key === "week" ? DAYS[d.getUTCDay()] : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`,
      full: key === "today" ? `${i} h – ${i + 1} h` : shortDate(from),
      orders: from > raw.now ? null : mine.length,
      previous: wholeBefore.filter((o) => inside(o, days * DAY)).length,
      sales: sum(mine.map((o) => o.total_amount)),
    };
  });

  const hours = Array.from({ length: 12 }, (_, i): HourSlot => {
    const slot = sold.filter((o) => local(Date.parse(o.created_at)).getUTCHours() >> 1 === i);
    const by = (method: PaymentMethod) => slot.filter((o) => o.payment_method === method).length;
    return { label: `${i * 2} h – ${i * 2 + 2} h`, cash: by("cash_on_delivery"), airtel: by("airtel_money"), moov: by("moov_money") };
  });

  const cities = new Map<string, number>();
  let elsewhere = 0;
  for (const o of sold) {
    const city = mapCity(o.delivery_city);
    if (city) cities.set(city, (cities.get(city) ?? 0) + 1);
    else elsewhere++;
  }

  const rank = (nameOf: (item: RawOrder["items"][number]) => string) => {
    const totals = new Map<string, Ranked>();
    for (const item of sold.flatMap((o) => o.items)) {
      const name = nameOf(item), row = totals.get(name) ?? { name, sales: 0, quantity: 0 };
      row.sales += item.total_price;
      row.quantity += item.quantity;
      totals.set(name, row);
    }
    return [...totals.values()].sort((a, b) => b.sales - a.sales).slice(0, 5);
  };

  const sales = sum(sold.map((o) => o.total_amount));
  return {
    sales, previousSales: sum(before.map((o) => o.total_amount)), orders: sold.length, previousOrders: before.length, goalDays: days,
    basket: sold.length ? sales / sold.length : 0,
    delivered: all.filter((o) => o.order_status === "delivered").length,
    cancelled: all.length - sold.length,
    newCustomers: raw.customers.filter((c) => Date.parse(c.created_at) >= start).length,
    series, hours, elsewhere,
    cities: [...cities].map(([name, orders]) => ({ name, orders })).sort((a, b) => b.orders - a.orders),
    categories: rank((item) => (item.product_id && categoryOf.get(item.product_id)) || "Sans catégorie"),
    products: rank((item) => item.product_name),
  };
}

/** Transforme les données brutes en décisions : chiffres par période, retards, ruptures à venir. */
export function buildDashboard(raw: RawDashboard): DashboardData {
  const categoryOf = new Map(raw.products.map((p) => [p.id, p.category?.name ?? "Sans catégorie"]));
  const age = (o: RawOrder) => (raw.now - Date.parse(o.created_at)) / MINUTE;
  const pending = raw.orders.filter((o) => o.order_status === "pending");
  const oldestMinutes = Math.max(0, ...pending.map(age));

  const delays = raw.orders.flatMap((o) => {
    const confirmed = o.tracking.filter((t) => t.status === "confirmed").map((t) => Date.parse(t.created_at));
    const created = Date.parse(o.created_at);
    return confirmed.length && created > raw.now - 30 * DAY ? [(Math.min(...confirmed) - created) / MINUTE] : [];
  });

  // Vitesse de vente sur 30 jours, pour prévoir la date de rupture.
  const sold = new Map<string, number>();
  for (const o of raw.orders) if (isSale(o) && Date.parse(o.created_at) > raw.now - 30 * DAY)
    for (const item of o.items) if (item.product_id) sold.set(item.product_id, (sold.get(item.product_id) ?? 0) + item.quantity);

  const active = raw.products.filter((p) => p.status === "active").map((p) => {
    const stock = p.variants.length ? sum(p.variants.map((v) => v.stock_quantity)) : p.stock_quantity;
    const pace = (sold.get(p.id) ?? 0) / 30;
    return { id: p.id, name: p.name, image: p.main_image_url, stock, daysLeft: pace > 0 ? Math.floor(stock / pace) : null };
  });
  const urgency = (s: StockAlert) => (s.daysLeft !== null ? s.daysLeft : 1000 + s.stock);
  const stock = active.filter((s) => s.stock < LOW_STOCK || (s.daysLeft !== null && s.daysLeft <= 7)).sort((a, b) => urgency(a) - urgency(b));

  const priorities: Priority[] = [];
  if (pending.length) {
    const late = pending.filter((o) => age(o) >= LATE_AFTER_MINUTES).length;
    priorities.push(late
      ? { id: "late", level: "critical", title: `Confirmer ${plural(late, "commande en retard", "commandes en retard")}`, detail: `La plus ancienne attend depuis ${duration(oldestMinutes)}`, href: "/admin/commandes?statut=pending" }
      : { id: "pending", level: "warning", title: `Confirmer ${plural(pending.length, "commande", "commandes")}`, detail: `Reçue${pending.length > 1 ? "s" : ""} il y a ${duration(oldestMinutes)} au plus`, href: "/admin/commandes?statut=pending" });
  }
  const running = stock.filter((s) => s.daysLeft !== null && s.daysLeft <= 7);
  if (running.length) {
    const first = running[0];
    const when = first.stock === 0 ? "est épuisé alors qu'il se vend" : first.daysLeft! < 1 ? "sera épuisé d'ici demain" : `sera épuisé dans ${plural(first.daysLeft!, "jour", "jours")}`;
    priorities.push({
      id: "stock", level: first.stock === 0 ? "critical" : "warning",
      title: running.length > 1 ? `Réapprovisionner ${running.length} articles` : `Réapprovisionner ${first.name}`,
      detail: running.length > 1 ? `${first.name} ${when}` : `À ce rythme, il ${when}`.replace("À ce rythme, il est", "Il est"), href: `/admin/produits/${first.id}/modifier`,
    });
  }
  const unpaid = raw.orders.filter((o) => isSale(o) && o.payment_method !== "cash_on_delivery" && o.payment_status === "pending");
  if (unpaid.length) priorities.push({ id: "paid", level: "warning", title: `Encaisser ${plural(unpaid.length, "paiement mobile", "paiements mobiles")}`, detail: "Airtel Money et Moov Money en attente", href: "/admin/paiements?voir=check" });
  if (raw.unreadMessages) priorities.push({ id: "messages", level: "info", title: `Répondre à ${plural(raw.unreadMessages, "message", "messages")}`, detail: "Envoyés depuis la page Contact", href: "/admin/messages" });
  if (raw.pendingReviews) priorities.push({ id: "reviews", level: "info", title: `Relire ${plural(raw.pendingReviews, "avis client", "avis clients")}`, detail: "Invisibles tant qu'ils ne sont pas validés", href: "/admin/avis" });

  const levels = ["critical", "warning", "info"];
  priorities.sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level));

  return {
    now: raw.now, latency: raw.latency, complete: raw.complete, dailyGoal: raw.dailyGoal,
    periods: { today: buildPeriod("today", raw, categoryOf), week: buildPeriod("week", raw, categoryOf), month: buildPeriod("month", raw, categoryOf) },
    toConfirm: pending.length, oldestMinutes, medianMinutes: median(delays), answered: delays.length,
    pipeline: OPEN.map((status) => ({ status, count: raw.orders.filter((o) => o.order_status === status).length })),
    online: active.length, soldOut: active.filter((s) => s.stock === 0).length, lowStock: active.filter((s) => s.stock > 0 && s.stock < LOW_STOCK).length,
    unreadMessages: raw.unreadMessages, pendingReviews: raw.pendingReviews,
    priorities, stock: stock.slice(0, 5),
    recent: raw.orders.slice(0, 6).map((o) => ({ id: o.id, number: o.order_number, customer: o.customer_name, city: o.delivery_city, total: o.total_amount, status: o.order_status, at: Date.parse(o.created_at) })),
  };
}
