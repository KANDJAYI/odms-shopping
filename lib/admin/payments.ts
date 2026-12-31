import type { Payment, PaymentMethod } from "@/types";
import { shortDate, startOfDay } from "./dashboard";

/** Où en est l'argent : le statut du paiement, lu avec celui de la commande. */
export type Situation = "check" | "held" | "refund" | "door" | "received" | "failed" | "refunded" | "void";

export function situation({ status, method, order }: Pick<Payment, "status" | "method" | "order">): Situation {
  const closed = order?.order_status === "cancelled" || order?.order_status === "returned";
  if (status === "refunded") return "refunded";
  if (status === "paid") return closed ? "refund" : "received";
  if (closed) return "void";
  if (status === "failed") return "failed";
  if (method !== "cash_on_delivery") return "check";
  return order?.order_status === "delivered" ? "held" : "door";
}

export const total = (list: Pick<Payment, "amount">[]) => list.reduce((sum, p) => sum + p.amount, 0);

export interface DaySlot { label: string; full: string; cash: number; airtel: number; moov: number }
const KEY: Record<PaymentMethod, "cash" | "airtel" | "moov"> = { cash_on_delivery: "cash", airtel_money: "airtel", moov_money: "moov" };
const DAY = 86_400_000;

/** Argent reçu et gardé, jour par jour (heure du Gabon). Les anciens paiements sans date de réception comptent à la date de commande. */
export function moneyByDay(payments: Payment[], now: number, days: number): DaySlot[] {
  const first = startOfDay(now) - (days - 1) * DAY;
  const slots = Array.from({ length: days }, (_, i): DaySlot => {
    const full = shortDate(first + i * DAY);
    return { full, label: full.split(" ").slice(1).join(" "), cash: 0, airtel: 0, moov: 0 };
  });
  for (const p of payments) {
    const slot = situation(p) === "received" ? slots[Math.floor((Date.parse(p.paid_at ?? p.created_at) - first) / DAY)] : undefined;
    if (slot) slot[KEY[p.method] ?? "cash"] += p.amount;
  }
  return slots;
}

export interface Holder { id: string; name: string; payments: Payment[]; amount: number; oldest: number }
/** Espèces des commandes livrées, pas encore remises à la boutique, par livreur. */
export function moneyHeld(payments: Payment[], names: Record<string, string>): Holder[] {
  const groups = new Map<string, Payment[]>();
  for (const p of payments) {
    if (situation(p) !== "held") continue;
    const agent = p.order?.delivery_agent_id, id = agent && names[agent] ? agent : "";
    groups.set(id, [...(groups.get(id) ?? []), p]);
  }
  return [...groups].map(([id, list]) => ({ id, name: names[id] ?? "Sans livreur indiqué", payments: list, amount: total(list), oldest: Math.min(...list.map((p) => Date.parse(p.created_at))) }))
    .sort((a, b) => Number(!a.id) - Number(!b.id) || b.amount - a.amount);
}

/** Fichier lisible par Excel en français. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    // Un texte qui commence par = + - @ serait exécuté comme une formule.
    const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
    return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `\uFEFF${rows.map((row) => row.map(cell).join(";")).join("\r\n")}`;
}
