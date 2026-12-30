"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Package, X } from "lucide-react";
import { SITE_URL } from "@/lib/constants";
import { useUIStore } from "@/stores/ui";
import type { Product } from "@/types";
import ProductPrice from "./ProductPrice";
import { usePurchase } from "./usePurchase";

/** Aperçu rapide : choisir une taille ou une couleur sans quitter le rayon. */
export default function QuickView() {
  const ref = useRef<HTMLDialogElement>(null);
  const product = useUIStore((s) => s.quickViewProduct);
  const close = useUIStore((s) => s.closeQuickView);
  const pathname = usePathname();

  useEffect(() => {
    if (product) ref.current?.showModal();
    else ref.current?.close();
  }, [product]);
  useEffect(() => close(), [pathname, close]);

  return (
    <dialog
      ref={ref} onClose={close} aria-label={product ? `Aperçu de ${product.name}` : "Aperçu"}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="m-auto max-sm:mb-0 max-sm:rounded-b-none w-full max-w-4xl max-sm:max-w-none max-h-[92dvh] overflow-y-auto rounded-3xl bg-white text-ink backdrop:bg-night/60 backdrop:backdrop-blur-sm transition duration-300 ease-out-soft starting:open:opacity-0 starting:open:translate-y-6"
    >
      {product && <QuickViewBody key={product.id} product={product} onClose={close} />}
    </dialog>
  );
}

function QuickViewBody({ product, onClose }: { product: Product; onClose: () => void }) {
  const { price, oldPrice, choices, addButton, whatsappButton } = usePurchase(product, `${SITE_URL}/produit/${product.slug}`);
  return (
    <div className="grid sm:grid-cols-2">
      <div className="relative aspect-[16/9] sm:aspect-auto sm:min-h-full bg-[#EEF1F5] grid place-items-center">
        {product.main_image_url
          ? <Image src={product.main_image_url} alt={product.name} fill sizes="(max-width: 640px) 100vw, 448px" className="object-cover" />
          : <Package size={64} strokeWidth={1} className="text-slate-400" aria-hidden="true" />}
      </div>
      <div className="p-5 sm:p-8">
        {product.brand && <p className="font-medium text-text-secondary">{product.brand.name}</p>}
        <h2 className="text-2xl font-bold tracking-tight mt-0.5 sm:pr-10">{product.name}</h2>
        <ProductPrice price={price} oldPrice={oldPrice} className="mt-3" />
        {product.short_description && <p className="mt-3 text-text-secondary leading-relaxed line-clamp-3">{product.short_description}</p>}
        <div className="mt-6 space-y-5">{choices}</div>
        <div className="mt-6 flex gap-3 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-5 max-sm:px-5 max-sm:py-3 max-sm:bg-white max-sm:border-t max-sm:border-slate-200">{addButton("flex-1 min-h-14!")}{whatsappButton}</div>
        <Link href={`/produit/${product.slug}`} onClick={onClose} className="link-arrow mt-6 text-green-deep">Voir la fiche complète <ArrowRight size={17} /></Link>
      </div>
      <button type="button" onClick={onClose} aria-label="Fermer l'aperçu" className="absolute top-3 right-3 grid place-items-center w-11 h-11 rounded-xl bg-white/95 shadow-lift hover:bg-slate-100"><X size={21} /></button>
    </div>
  );
}
