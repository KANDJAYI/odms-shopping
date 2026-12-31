import { Banknote, Smartphone, type LucideIcon } from "lucide-react";
import { BLUE, GREEN, ORANGE } from "@/components/admin/dashboard/charts";
import type { Situation } from "@/lib/admin/payments";
import { formatPrice, getClientWhatsAppUrl } from "@/lib/utils";
import type { Payment, PaymentMethod, PaymentStatus } from "@/types";
import { PAYMENTS } from "../commandes/shared";

export const SITUATIONS: Record<Situation, { label: string; tint: string }> = {
  check: { label: "À vérifier", tint: "bg-[#ffb35c]/16 text-[#ffc98a]" },
  held: { label: "Livrée, argent à récupérer", tint: "bg-[#ff9b70]/18 text-[#ffc0a3]" },
  refund: { label: "À rembourser", tint: "bg-[#ff6b6b]/16 text-[#ff9d9d]" },
  door: { label: "Paiement à la livraison", tint: "bg-[#3987e5]/22 text-[#9cc6fb]" },
  received: { label: "Reçu", tint: "bg-[#3ddc84]/16 text-[#6ff0a8]" },
  failed: { label: "Échoué", tint: "bg-[#ff6b6b]/16 text-[#ff9d9d]" },
  refunded: { label: "Remboursé", tint: "bg-[#a78bfa]/20 text-[#cdbdff]" },
  void: { label: "Sans suite", tint: "bg-white/10 text-[#dfe6f2]" },
};
export const METHOD_STYLE: Record<PaymentMethod, { color: string; icon: LucideIcon; key: "cash" | "airtel" | "moov" }> = {
  cash_on_delivery: { color: BLUE, icon: Banknote, key: "cash" },
  airtel_money: { color: ORANGE, icon: Smartphone, key: "airtel" },
  moov_money: { color: GREEN, icon: Smartphone, key: "moov" },
};
/** Le geste attendu, en un clic. */
export const NEXT_STEP: Partial<Record<Situation, { status: PaymentStatus; label: string; done: string }>> = {
  check: { status: "paid", label: "Reçu", done: "argent reçu" },
  held: { status: "paid", label: "Reçu", done: "argent reçu" },
  refund: { status: "refunded", label: "Remboursé", done: "client remboursé" },
};
export const waiting = (method: PaymentMethod): PaymentStatus => (method === "cash_on_delivery" ? "cash_on_delivery" : "pending");

export function messageTo(p: Payment, now: Situation) {
  if (!p.order?.customer_phone) return null;
  const { order_number: n } = p.order, sum = formatPrice(p.amount), by = PAYMENTS[p.method];
  const text = {
    check: `nous n'avons pas encore reçu votre paiement ${by} de ${sum} pour la commande ${n}. Pouvez-vous nous envoyer la preuve du transfert ?`,
    failed: `votre paiement ${by} de ${sum} pour la commande ${n} n'est pas passé. Voulez-vous réessayer, ou payer en espèces à la livraison ?`,
    refund: `nous préparons le remboursement de ${sum} pour votre commande ${n}. Sur quel numéro souhaitez-vous le recevoir ?`,
    refunded: `nous vous avons remboursé ${sum} pour la commande ${n}.`,
    received: `nous avons bien reçu votre paiement de ${sum} pour la commande ${n}. Merci !`,
    door: `votre commande ${n} est à payer à la livraison : ${sum}.`,
    held: `une question sur votre commande ${n}.`, void: `une question sur votre commande ${n}.`,
  }[now];
  return getClientWhatsAppUrl(p.order.customer_phone, `Bonjour ${p.order.customer_name}, ici Odm's Shopping : ${text}`);
}
