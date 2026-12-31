"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { SITE_EMAIL, SITE_NAME, SITE_PHONE } from "@/lib/constants";
import { clock, shortDate } from "@/lib/admin/dashboard";
import { formatPrice } from "@/lib/utils";
import type { Order } from "@/types";
import { PAYMENTS } from "../shared";

const noop = () => () => {};

/** Le document imprimé : invisible à l'écran, seul sur la feuille. */
export default function Receipt({ order, paid }: { order: Order; paid: boolean }) {
  const ready = useSyncExternalStore(noop, () => true, () => false);
  if (!ready) return null;
  const at = Date.parse(order.created_at);
  const line = "flex justify-between gap-6";

  return createPortal(
    <div className="receipt hidden bg-white text-[12px] leading-relaxed text-black print:block">
      <style>{"@media print { @page { margin: 14mm } body { background: #fff !important } body > *:not(.receipt) { display: none !important } }"}</style>
      <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-4">
        <div className="flex items-center gap-3">
          <Image src="/logo1.png" alt="" width={180} height={120} loading="eager" className="h-14 w-auto object-contain" />
          <div><p className="text-base font-bold">{SITE_NAME}</p><p>Libreville, Gabon</p><p>{SITE_PHONE}</p><p>{SITE_EMAIL}</p></div>
        </div>
        <div className="text-right">
          <h1 className="text-lg font-bold">{paid ? "Reçu" : "Récapitulatif de commande"}</h1>
          <p className="font-bold">{order.order_number}</p>
          <p>{shortDate(at)} {new Date(at).getUTCFullYear()}, {clock(at)}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-6 py-4">
        <div><h2 className="font-bold">Client</h2><p>{order.customer_name}</p><p>{order.customer_phone}</p>{order.customer_email && <p>{order.customer_email}</p>}</div>
        <div><h2 className="font-bold">Livraison</h2><p>{order.delivery_district}, {order.delivery_city}</p>{order.delivery_address_details && <p>{order.delivery_address_details}</p>}{order.delivery_landmark && <p>Repère : {order.delivery_landmark}</p>}</div>
      </section>

      <table className="w-full border-collapse text-left">
        <thead><tr className="border-y border-black"><th className="py-1.5">Article</th><th className="py-1.5 text-right">Prix</th><th className="px-4 py-1.5 text-right">Qté</th><th className="py-1.5 text-right">Total</th></tr></thead>
        <tbody>
          {(order.items ?? []).map((item) => (
            <tr key={item.id} className="break-inside-avoid border-b border-neutral-300">
              <td className="py-1.5">{item.product_name}{(item.color || item.size) && <span className="block text-neutral-600">{[item.color, item.size].filter(Boolean).join(", ")}</span>}</td>
              <td className="whitespace-nowrap py-1.5 text-right">{formatPrice(item.unit_price)}</td><td className="px-4 py-1.5 text-right">{item.quantity}</td><td className="whitespace-nowrap py-1.5 text-right">{formatPrice(item.total_price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="ml-auto mt-4 w-64 break-inside-avoid">
        <p className={line}><span>Sous-total</span><span>{formatPrice(order.subtotal)}</span></p>
        <p className={line}><span>Livraison</span><span>{order.delivery_fee ? formatPrice(order.delivery_fee) : "Offerte"}</span></p>
        {order.discount_amount > 0 && <p className={line}><span>Réduction</span><span>- {formatPrice(order.discount_amount)}</span></p>}
        <p className={`${line} mt-1 border-t border-black pt-1 text-sm font-bold`}><span>{paid ? "Total payé" : "Total à payer"}</span><span>{formatPrice(order.total_amount)}</span></p>
        <p className={line}><span>Paiement</span><span>{PAYMENTS[order.payment_method]}</span></p>
      </section>
      <p className="mt-8 border-t border-neutral-300 pt-3 text-center">Merci pour votre confiance. Une question ? Écrivez-nous sur WhatsApp au {SITE_PHONE}.</p>
    </div>,
    document.body,
  );
}
