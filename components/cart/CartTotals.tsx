"use client";

import { useDelivery } from "@/components/layout/DeliveryProvider";
import { deliveryFeeFor } from "@/lib/catalog/delivery";
import { formatPrice } from "@/lib/utils";
import { useCartSubtotal } from "@/stores/cart";

export function useCartTotals() {
  const subtotal = useCartSubtotal();
  const settings = useDelivery();
  const fee = deliveryFeeFor(subtotal, settings);
  return { subtotal, fee, total: subtotal + fee, missing: Math.max(settings.freeFrom - subtotal, 0), freeFrom: settings.freeFrom };
}

export function FreeDeliveryProgress() {
  const { subtotal, missing, freeFrom } = useCartTotals();
  if (freeFrom <= 0) return null;
  return (
    <div>
      <p className="text-sm">
        {missing > 0 ? <>Plus que <strong>{formatPrice(missing)}</strong> pour la livraison offerte</> : <strong className="text-green-deep">Livraison offerte</strong>}
      </p>
      <div className="mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
        <div className="h-full origin-left rounded-full bg-green-light transition-transform duration-500" style={{ transform: `scaleX(${Math.min(subtotal / freeFrom, 1)})` }} />
      </div>
    </div>
  );
}

export default function CartTotals() {
  const { subtotal, fee, total } = useCartTotals();
  return (
    <dl className="space-y-2.5">
      <div className="flex justify-between text-text-secondary"><dt>Sous-total</dt><dd className="tabular-nums text-ink">{formatPrice(subtotal)}</dd></div>
      <div className="flex justify-between text-text-secondary"><dt>Livraison</dt><dd className="tabular-nums text-ink">{fee === 0 ? "Offerte" : formatPrice(fee)}</dd></div>
      <div className="flex justify-between items-baseline pt-3 border-t border-slate-200"><dt className="font-semibold">Total</dt><dd className="text-2xl font-bold tracking-tight tabular-nums">{formatPrice(total)}</dd></div>
    </dl>
  );
}
