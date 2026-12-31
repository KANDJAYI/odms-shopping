"use client";

import { useRef, useState, ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Package, Play, RotateCcw, Share2, Truck } from "lucide-react";
import ProductPrice from "@/components/product/ProductPrice";
import Stars, { showRating } from "@/components/product/Stars";
import { usePurchase } from "@/components/product/usePurchase";
import WishlistButton from "@/components/product/WishlistButton";
import PaymentLogos from "@/components/ui/PaymentLogos";
import { useDelivery } from "@/components/layout/DeliveryProvider";
import { addToast } from "@/lib/ui-actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

export default function ProductPageContent({ product, url }: { product: Product; url: string }) {
  const delivery = useDelivery();
  const { price, oldPrice, quantity, choices, addButton, whatsappButton } = usePurchase(product, url);
  const gallery = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);

  const images = product.images?.length
    ? [...product.images].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.image_url)
    : product.main_image_url ? [product.main_image_url] : [];

  const media = [
    ...images.map((src) => ({ src, video: false })),
    ...(product.video_url ? [{ src: product.video_url, video: true }] : []),
  ];

  const showSlide = (i: number) => {
    setSlide(i);
    gallery.current?.scrollTo({ left: i * gallery.current.clientWidth, behavior: "smooth" });
  };

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else { await navigator.clipboard.writeText(url); addToast({ type: "success", title: "Lien copié" }); }
    } catch { /* partage annulé par le client */ }
  };

  return (
    <div className="wrap py-5 md:py-8 max-lg:pb-8">
      <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-sm text-text-secondary mb-5 md:mb-7 overflow-hidden">
        <Link href="/boutique" className="py-1 hover:text-ink">Boutique</Link>
        {product.category && <><ChevronRight size={14} aria-hidden="true" /><Link href={`/boutique?categorie=${product.category.slug}`} className="py-1 hover:text-ink whitespace-nowrap">{product.category.name}</Link></>}
        <ChevronRight size={14} aria-hidden="true" /><span className="truncate text-ink" aria-current="page">{product.name}</span>
      </nav>

      <div className="grid lg:grid-cols-[1.15fr_1fr] gap-7 lg:gap-14 xl:gap-20 items-start">
        <div className="lg:sticky lg:top-24 lg:grid lg:grid-cols-[4.75rem_1fr] gap-3">
          {media.length > 1 && (
            <div className="max-lg:order-2 max-lg:mt-3 flex lg:flex-col gap-2 overflow-auto scrollbar-hide">
              {media.map(({ src, video }, i) => (
                <button key={src} onClick={() => showSlide(i)} aria-label={video ? "Voir la vidéo" : `Voir la photo ${i + 1}`} aria-current={slide === i}
                  className={cn("relative w-[4.75rem] aspect-[4/5] shrink-0 rounded-xl overflow-hidden bg-[#EEF1F5] border-2 transition-colors", slide === i ? "border-green" : "border-transparent hover:border-slate-300")}>
                  {video
                    ? <span className="grid place-items-center w-full h-full bg-night text-white"><Play size={24} fill="currentColor" /></span>
                    : <Image src={src} alt="" fill sizes="76px" className="object-cover" />}
                </button>
              ))}
            </div>
          )}
          <div className={cn("relative", media.length < 2 && "lg:col-span-2")}>
            <ViewTransition name={`photo-${product.id}`} share="product-photo" default="none">
              <div ref={gallery} tabIndex={media.length > 1 ? 0 : undefined} aria-label={media.length > 1 ? "Photos du produit" : undefined}
                onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
                className="scrollbar-hide flex aspect-[4/5] lg:max-h-[calc(100dvh-9rem)] w-full overflow-x-auto snap-x snap-mandatory rounded-3xl bg-[#EEF1F5]">
                {media.length ? media.map(({ src, video }, i) => (
                  <div key={src} className="relative shrink-0 w-full h-full snap-center">
                    {video
                      ? <video src={src} controls playsInline preload="none" aria-label={`Vidéo de ${product.name}`} className="w-full h-full object-contain bg-night" />
                      : <Image src={src} alt={i === 0 ? product.name : `${product.name}, photo ${i + 1}`} fill {...(i === 0 ? { preload: true } : {})} sizes="(max-width: 1023px) 100vw, 620px" className="object-cover" />}
                  </div>
                )) : <div className="grid place-items-center w-full"><Package size={72} strokeWidth={1} className="text-slate-400" /></div>}
              </div>
            </ViewTransition>
            <WishlistButton productId={product.id} name={product.name} className="absolute top-4 right-4 w-12! h-12! shadow-lift" />
          </div>
        </div>

        <div className="lg:py-4">
          {product.brand && <p className="font-medium text-text-secondary">{product.brand.name}</p>}
          <h1 className="title mt-1">{product.name}</h1>
          {!!product.review_count && !!product.rating && <a href="#avis" className="mt-3 inline-flex items-center gap-2 py-1 text-[15px] hover:text-green-deep"><Stars value={product.rating} size={18} light /><strong>{showRating(product.rating)}</strong><span className="text-text-secondary underline underline-offset-4">{product.review_count} avis</span></a>}
          <ProductPrice price={price} oldPrice={oldPrice} className="mt-4" />
          {product.short_description && <p className="mt-5 text-text-secondary leading-relaxed max-w-prose">{product.short_description}</p>}

          <div className="mt-7 space-y-6">
            {choices}
            <div className="flex gap-3">
              {addButton("flex-1 min-h-14!")}
              {whatsappButton}
              <button onClick={share} aria-label="Partager" title="Partager" className="grid place-items-center w-14 h-14 shrink-0 rounded-[.9rem] border border-slate-300 bg-white hover:border-ink"><Share2 size={20} /></button>
            </div>
          </div>

          <ul className="mt-9 border-y border-slate-200 divide-y divide-slate-200">
            <li className="flex gap-4 py-4"><Truck size={22} className="shrink-0 text-green-deep" aria-hidden="true" /><p>Livraison partout au Gabon pour {formatPrice(delivery.fee)}{delivery.freeFrom > 0 && <>, offerte dès {formatPrice(delivery.freeFrom)}</>}</p></li>
            <li className="flex gap-4 py-4"><RotateCcw size={22} className="shrink-0 text-green-deep" aria-hidden="true" /><p>Retour possible sous 7 jours. <Link href="/livraison-retours" className="underline underline-offset-4 hover:text-green-deep">Voir les conditions</Link></p></li>
            <li className="py-4"><PaymentLogos /></li>
          </ul>

          {product.description && (
            <section className="mt-9" aria-labelledby="description">
              <h2 id="description" className="text-xl font-bold tracking-tight mb-3">Description</h2>
              <p className="whitespace-pre-line leading-relaxed text-slate-700 max-w-prose">{product.description.replace(/\*\*/g, "")}</p>
            </section>
          )}
          {product.sku && <p className="mt-6 text-sm text-text-secondary">Référence {product.sku}</p>}
        </div>
      </div>

      <div className="lg:hidden sticky bottom-0 z-40 -mx-[clamp(1rem,4vw,2.5rem)] mt-8 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center gap-4">
        <p className="font-bold text-lg tracking-tight tabular-nums whitespace-nowrap">{formatPrice(price * quantity)}</p>
        {addButton("flex-1")}
      </div>
    </div>
  );
}
