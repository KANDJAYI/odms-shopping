"use client";

import Image from "next/image";
import Link from "next/link";
import { Package, Trash2 } from "lucide-react";
import QuantityStepper from "@/components/ui/QuantityStepper";
import { formatPrice } from "@/lib/utils";
import { stockOf, unitPrice, useCartStore } from "@/stores/cart";
import type { CartItem } from "@/types";

export default function CartLine({ item, onNavigate }: { item: CartItem; onNavigate?: () => void }) {
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const { product, variant } = item;
  const options = [variant?.color, variant?.size !== "Unique" && variant?.size].filter(Boolean).join(", ");

  return (
    <li className="flex gap-4 py-5">
      <Link href={`/produit/${product.slug}`} onClick={onNavigate} tabIndex={-1} aria-hidden="true"
        className="relative w-24 h-28 shrink-0 rounded-xl bg-slate-100 overflow-hidden grid place-items-center">
        {product.main_image_url
          ? <Image src={product.main_image_url} alt="" fill sizes="96px" className="object-cover" />
          : <Package className="text-slate-400" />}
      </Link>
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/produit/${product.slug}`} onClick={onNavigate} className="font-semibold leading-snug line-clamp-2 hover:text-green-deep">{product.name}</Link>
            {options && <p className="text-sm text-text-secondary mt-0.5">{options}</p>}
          </div>
          <button onClick={() => removeItem(item.id)} aria-label={`Retirer ${product.name}`} className="grid place-items-center w-10 h-10 -mt-2 -mr-2 shrink-0 rounded-lg text-slate-500 hover:text-red hover:bg-red-50 transition-colors"><Trash2 size={17} /></button>
        </div>
        <div className="mt-auto pt-3 flex items-center justify-between gap-3">
          <QuantityStepper value={item.quantity} max={stockOf(item)} onChange={(q) => updateQuantity(item.id, q)} label={product.name} />
          <p className="font-semibold tabular-nums whitespace-nowrap">{formatPrice(unitPrice(item) * item.quantity)}</p>
        </div>
      </div>
    </li>
  );
}
