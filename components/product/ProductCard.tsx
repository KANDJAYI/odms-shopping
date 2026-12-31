"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { Eye, Package, Plus, SlidersHorizontal, Star } from "lucide-react";
import { showRating } from "./Stars";
import WishlistButton from "./WishlistButton";
import { discountOf, inStock } from "@/lib/catalog/filter";
import { addToast, openCartDrawer, openQuickView } from "@/lib/ui-actions";
import { cn, formatPrice } from "@/lib/utils";
import { useCartStore } from "@/stores/cart";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  /** Préfixe des transitions : un même produit peut apparaître dans deux rayons de la page. */
  shelf?: string;
  eager?: boolean;
  layout?: "grid" | "list";
}

const action = "relative z-10 grid place-items-center w-11 h-11 shrink-0 rounded-xl bg-night text-white transition-colors hover:bg-green-light hover:text-night";

export default function ProductCard({ product, shelf, eager, layout = "grid" }: ProductCardProps) {
  const addItem = useCartStore((s) => s.addItem);
  const discount = discountOf(product);
  const available = inStock(product);
  const hasOptions = !!product.variants?.length;
  const href = `/produit/${product.slug}`;
  const list = layout === "list";

  const handleAdd = () => {
    if (addItem(product)) openCartDrawer();
    else addToast({ type: "warning", title: "Stock maximum atteint", message: product.name });
  };

  const photo = (
    <div className={cn("relative overflow-hidden rounded-2xl bg-[#EEF1F5] grid place-items-center", list ? "w-32 sm:w-48 aspect-square shrink-0" : "aspect-[4/5]")}>
      {product.main_image_url ? (
        <Image
          src={product.main_image_url} alt="" fill loading={eager ? "eager" : "lazy"}
          sizes={list ? "192px" : "(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 300px"}
          className={cn("object-cover transition-transform duration-700 ease-out-soft group-hover:scale-[1.045]", !available && "opacity-55 grayscale")}
        />
      ) : <Package size={40} strokeWidth={1.2} className="text-slate-400" aria-hidden="true" />}
      <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 text-xs font-bold">
        {!available ? <span className="rounded-md bg-white px-2 py-1 text-ink">Épuisé</span> : <>
          {discount > 0 && <span className="rounded-md bg-red px-2 py-1 text-white tabular-nums">-{discount} %</span>}
          {product.is_new && <span className="rounded-md bg-green-light px-2 py-1 text-night">Nouveau</span>}
        </>}
      </div>
    </div>
  );

  return (
    <article className={cn("group relative", list ? "flex gap-4 sm:gap-7 items-center" : "flex flex-col")}>
      {shelf ? photo : <ViewTransition name={`photo-${product.id}`} share="product-photo" default="none">{photo}</ViewTransition>}
      <WishlistButton productId={product.id} name={product.name} className={cn("absolute z-10", list ? "top-2 left-[5.1rem] sm:left-[8.9rem]" : "top-2 right-2")} />

      {!list && (
        <div className="absolute inset-x-0 top-0 aspect-[4/5] pointer-events-none max-lg:hidden">
          <button onClick={() => openQuickView(product)} aria-label={`Aperçu rapide de ${product.name}`}
            className="pointer-events-auto absolute z-10 inset-x-3 bottom-3 flex items-center justify-center gap-2 h-11 rounded-xl bg-white/95 text-[15px] font-semibold shadow-lift opacity-0 translate-y-1 transition group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100 focus-visible:translate-y-0 hover:bg-night hover:text-white">
            <Eye size={17} /> Aperçu rapide
          </button>
        </div>
      )}

      <div className={cn("flex-1 min-w-0", !list && "pt-3.5")}>
        <h3 className={cn("font-medium leading-snug line-clamp-2", list ? "text-lg" : "text-[15px]")}>
          <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl">{product.name}</Link>
        </h3>
        <p className="text-[13px] text-text-secondary mt-0.5 truncate">{product.brand?.name ?? product.category?.name}</p>
        {!!product.review_count && !!product.rating && <p className="mt-1 flex items-center gap-1 text-[13px]"><Star size={14} aria-hidden fill="#F5A300" stroke="#F5A300" /><span className="sr-only">Note : </span><strong className="font-semibold tabular-nums">{showRating(product.rating)}</strong><span className="text-text-secondary">({product.review_count}<span className="sr-only"> avis</span>)</span></p>}
        {list && product.short_description && <p className="mt-2 max-w-xl text-text-secondary line-clamp-2 max-sm:hidden">{product.short_description}</p>}
        <div className="mt-2 flex items-end justify-between gap-2">
          <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className={cn("font-bold tracking-tight text-[17px]", discount > 0 && "text-green-deep")}>{formatPrice(product.current_price)}</span>
            {discount > 0 && <s className="text-[13px] text-text-secondary">{formatPrice(product.old_price!)}</s>}
          </p>
          {available && (hasOptions
            ? <button onClick={() => openQuickView(product)} className={action} aria-label={`Choisir une option pour ${product.name}`} title="Choisir une option"><SlidersHorizontal size={17} /></button>
            : <button onClick={handleAdd} className={action} aria-label={`Ajouter ${product.name} au panier`} title="Ajouter au panier"><Plus size={20} /></button>)}
        </div>
      </div>
    </article>
  );
}
