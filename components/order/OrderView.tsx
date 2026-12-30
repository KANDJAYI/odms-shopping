import Image from "next/image";
import { Check, Package } from "lucide-react";
import { PaymentLogo } from "@/components/ui/PaymentLogos";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import type { Order } from "@/types";

const STEPS = ["pending", "confirmed", "preparing", "shipped", "out_for_delivery", "delivered"];
const STEP_LABELS: Record<string, string> = { ...ORDER_STATUS_LABELS, pending: "Reçue" };

function Timeline({ order }: { order: Order }) {
  if (order.order_status === "cancelled" || order.order_status === "returned")
    return <p className="rounded-2xl bg-red-50 text-red-800 px-5 py-4 font-medium">Commande {ORDER_STATUS_LABELS[order.order_status].toLowerCase()}. Écrivez-nous sur WhatsApp pour en savoir plus.</p>;
  const current = STEPS.indexOf(order.order_status);
  return (
    <ol className="grid md:grid-cols-6">
      {STEPS.map((step, i) => {
        const date = order.tracking?.findLast((t) => t.status === step)?.created_at;
        return (
          <li key={step} aria-current={i === current ? "step" : undefined} className="relative flex md:flex-col gap-4 md:gap-3 pb-6 md:pb-0 last:pb-0">
            {i < STEPS.length - 1 && <span aria-hidden="true" className={cn("absolute max-md:left-[1.05rem] max-md:top-9 max-md:bottom-0 max-md:w-0.5 md:top-[1.05rem] md:left-9 md:right-0 md:h-0.5", i < current ? "bg-green" : "bg-slate-200")} />}
            <span className={cn("grid place-items-center w-9 h-9 shrink-0 rounded-full border-2", i <= current ? "bg-green border-green text-white" : "bg-white border-slate-300", i === current && "ring-4 ring-green-light/25")}>
              {i <= current && <Check size={17} strokeWidth={3} aria-hidden="true" />}
            </span>
            <span className={cn("max-md:pt-1.5 md:pr-3 text-[15px] leading-snug", i <= current ? "font-semibold" : "text-text-secondary")}>
              {STEP_LABELS[step]}
              {date && i <= current && <span className="block text-sm font-normal text-text-secondary">{formatDate(date)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderView({ order }: { order: Order }) {
  return (
    <div className="space-y-5">
      <section className="card p-5 md:p-8" aria-label="Avancement">
        <Timeline order={order} />
        {order.estimated_delivery_date && !["delivered", "cancelled", "returned"].includes(order.order_status) && (
          <p className="mt-7 pt-5 border-t border-slate-200">Livraison estimée le <strong>{formatDate(order.estimated_delivery_date)}</strong></p>
        )}
      </section>
      <section className="card p-5 md:p-8 grid md:grid-cols-[1fr_16rem] gap-8" aria-label="Détail">
        <div>
          <ul className="divide-y divide-slate-200">
            {order.items?.map((item) => (
              <li key={item.id} className="flex items-center gap-4 py-3 first:pt-0">
                <span className="relative w-16 h-[4.5rem] shrink-0 rounded-xl overflow-hidden bg-slate-100 grid place-items-center">
                  {item.product_image_url ? <Image src={item.product_image_url} alt="" fill sizes="64px" className="object-cover" /> : <Package className="text-slate-400" />}
                </span>
                <span className="flex-1 min-w-0"><span className="block font-medium leading-snug">{item.product_name}</span><span className="text-sm text-text-secondary">{[item.color, item.size !== "Unique" && item.size, `quantité ${item.quantity}`].filter(Boolean).join(", ")}</span></span>
                <span className="font-semibold tabular-nums whitespace-nowrap">{formatPrice(item.total_price)}</span>
              </li>
            ))}
          </ul>
          <dl className="border-t border-slate-200 pt-4 space-y-2">
            <div className="flex justify-between text-text-secondary"><dt>Livraison</dt><dd>{order.delivery_fee === 0 ? "Offerte" : formatPrice(order.delivery_fee)}</dd></div>
            <div className="flex justify-between items-baseline"><dt className="font-semibold">Total</dt><dd className="text-xl font-bold tabular-nums">{formatPrice(order.total_amount)}</dd></div>
          </dl>
        </div>
        <address className="not-italic md:border-l border-slate-200 md:pl-8 leading-relaxed">
          <strong className="block">{order.customer_name}</strong>
          {order.customer_phone}<br />{order.delivery_district}, {order.delivery_city}
          {order.delivery_address_details && <><br />{order.delivery_address_details}</>}
          {order.delivery_landmark && <><br />{order.delivery_landmark}</>}
          <div className="mt-4"><PaymentLogo method={order.payment_method} /></div>
        </address>
      </section>
    </div>
  );
}
