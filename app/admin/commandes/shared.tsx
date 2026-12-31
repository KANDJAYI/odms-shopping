import { ChevronDown } from "lucide-react";
import { clock, shortDate, startOfDay } from "@/lib/admin/dashboard";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { cn, getClientWhatsAppUrl } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";

export const DAY = 86_400_000;
export const STEPS: OrderStatus[] = ["pending", "confirmed", "preparing", "shipped", "out_for_delivery", "delivered"];

export const TINT: Record<OrderStatus, string> = {
  pending: "bg-[#ffb35c]/16 text-[#ffc98a]",
  confirmed: "bg-[#3987e5]/22 text-[#9cc6fb]",
  preparing: "bg-[#a78bfa]/20 text-[#cdbdff]",
  shipped: "bg-[#22b8cf]/18 text-[#8be3f0]",
  out_for_delivery: "bg-[#ff9b70]/18 text-[#ffc0a3]",
  delivered: "bg-[#3ddc84]/16 text-[#6ff0a8]",
  cancelled: "bg-[#ff6b6b]/16 text-[#ff9d9d]",
  returned: "bg-white/10 text-[#dfe6f2]",
};
/** L'étape suivante d'une commande, en un clic. */
export const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: "confirmed", label: "Confirmer" },
  confirmed: { status: "preparing", label: "Préparer" },
  preparing: { status: "shipped", label: "Expédier" },
  shipped: { status: "out_for_delivery", label: "En livraison" },
  out_for_delivery: { status: "delivered", label: "Livrée" },
};
export const NEWS: Record<OrderStatus, string> = {
  pending: "nous avons bien reçu votre commande {n}. Pouvez-vous nous la confirmer ?",
  confirmed: "votre commande {n} est confirmée.",
  preparing: "votre commande {n} est en cours de préparation.",
  shipped: "votre commande {n} est expédiée.",
  out_for_delivery: "votre commande {n} est en cours de livraison.",
  delivered: "votre commande {n} est livrée. Merci pour votre confiance !",
  cancelled: "votre commande {n} est annulée. Écrivez-nous si vous avez une question.",
  returned: "nous avons bien enregistré le retour de votre commande {n}.",
};
export const whatsApp = (o: Order) => getClientWhatsAppUrl(o.customer_phone, `Bonjour ${o.customer_name}, ici Odm's Shopping : ${NEWS[o.order_status].replace("{n}", o.order_number)}`);

export const PAYMENTS: Record<string, string> = { cash_on_delivery: "Espèces", airtel_money: "Airtel Money", moov_money: "Moov Money" };

export function when(at: number, now: number) {
  if (startOfDay(at) === startOfDay(now)) return `Aujourd'hui, ${clock(at)}`;
  if (startOfDay(at) === startOfDay(now) - DAY) return `Hier, ${clock(at)}`;
  const year = new Date(at).getUTCFullYear();
  return `${shortDate(at)}${year === new Date(now).getUTCFullYear() ? "" : ` ${year}`}, ${clock(at)}`;
}

/** Annuler ou retourner remet les articles en stock : on demande d'abord. */
export const confirmStatus = (order: Order, next: OrderStatus) =>
  (next !== "cancelled" && next !== "returned") || window.confirm(`Passer la commande ${order.order_number} à « ${ORDER_STATUS_LABELS[next]} » ? Ses articles seront remis en stock.`);

/** Liste déroulante en forme de pastille de couleur. */
export function PillSelect({ label, value, options, tint, disabled, onChange }: { label: string; value: string; options: Record<string, string>; tint: string; disabled: boolean; onChange: (value: string) => void }) {
  return (
    <span className={cn("relative z-10 inline-flex max-w-full items-center rounded-full", tint)}>
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
        className="h-7 max-w-full cursor-pointer appearance-none truncate rounded-full bg-transparent pl-2.5 pr-7 text-[11px] font-semibold scheme-dark outline-none focus-visible:ring-2 focus-visible:ring-green-light disabled:cursor-wait [&>option]:bg-[#141f38] [&>option]:text-white">
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <ChevronDown size={13} aria-hidden className="pointer-events-none absolute right-2" />
    </span>
  );
}
