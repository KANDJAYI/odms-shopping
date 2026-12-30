"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import CartLine from "@/components/cart/CartLine";
import CartTotals, { FreeDeliveryProgress, useCartTotals } from "@/components/cart/CartTotals";
import { useCartSync } from "@/components/cart/useCartSync";
import { WhatsAppIcon } from "@/components/icons/brands";
import PaymentLogos from "@/components/ui/PaymentLogos";
import { formatPrice, getWhatsAppUrl } from "@/lib/utils";
import { useCartStore } from "@/stores/cart";

export default function CartContent() {
  const items = useCartStore((s) => s.items);
  const { total } = useCartTotals();
  useCartSync();

  if (items.length === 0) {
    return (
      <div className="relative isolate overflow-hidden bg-night text-white min-h-[70vh] flex items-center">
        <Image src="/img/panier.webp" alt="" fill sizes="(max-width: 767px) 130vw, 100vw" className="-z-20 object-cover object-[88%_50%] max-md:opacity-40" />
        <div className="wrap py-16">
          <h1 className="display text-[clamp(2.4rem,6vw,4.4rem)]">Votre panier<br />est vide</h1>
          <p className="mt-4 text-white/80 max-w-sm md:text-lg">Ajoutez un article, il vous attendra ici même si vous quittez le site.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/boutique" className="btn btn-primary">Voir la boutique <ArrowRight size={18} /></Link>
            <Link href="/promotions" className="btn btn-glass">Voir les promotions</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap pt-8 md:pt-14 pb-10 md:pb-20">
      <h1 className="title">Votre panier</h1>
      <div className="mt-5 md:mt-8 grid lg:grid-cols-[1fr_23rem] gap-8 lg:gap-14 items-start">
        <ul className="divide-y divide-slate-200 border-y border-slate-200">
          {items.map((item) => <CartLine key={item.id} item={item} />)}
        </ul>
        <aside className="card p-6 lg:sticky lg:top-24 space-y-6" aria-label="Récapitulatif">
          <FreeDeliveryProgress />
          <CartTotals />
          <Link href="/checkout" className="btn btn-primary w-full max-lg:hidden">Commander <ArrowRight size={18} /></Link>
          <div className="flex items-center justify-between gap-3">
            <PaymentLogos />
            <a href={getWhatsAppUrl("Bonjour Odm's Shopping, j'ai une question sur mon panier.")} target="_blank" rel="noopener noreferrer" aria-label="Une question ? WhatsApp" title="Une question ? WhatsApp" className="grid place-items-center w-11 h-11 shrink-0 rounded-xl bg-[#25D366] text-white"><WhatsAppIcon size={23} /></a>
          </div>
          <Link href="/boutique" className="block text-center font-medium text-text-secondary hover:text-ink">Continuer mes achats</Link>
        </aside>
      </div>

      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center gap-4">
        <p className="leading-tight"><span className="block text-sm text-text-secondary">Total</span><span className="font-bold text-lg tracking-tight tabular-nums whitespace-nowrap">{formatPrice(total)}</span></p>
        <Link href="/checkout" className="btn btn-primary flex-1">Commander <ArrowRight size={18} /></Link>
      </div>
    </div>
  );
}
