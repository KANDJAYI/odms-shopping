"use client";

import { useRef, useState, ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Package, RotateCcw, Share2, ShoppingBag, Truck } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/brands";
import WishlistButton from "@/components/product/WishlistButton";
import PaymentLogos from "@/components/ui/PaymentLogos";
import QuantityStepper from "@/components/ui/QuantityStepper";
import { useDelivery } from "@/components/layout/DeliveryProvider";
import { addToast, openCartDrawer } from "@/lib/ui-actions";
import { cn, formatPrice, getWhatsAppUrl } from "@/lib/utils";
import { useCartStore } from "@/stores/cart";
import type { Product, ProductVariant } from "@/types";

const unique = (values: (string | undefined | null)[]) => [...new Set(values.filter((v): v is string => !!v))];

export default function ProductPageContent({ product, url }: { product: Product; url: string }) {
  const addItem = useCartStore((s) => s.addItem);
  const delivery = useDelivery();
  const gallery = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const variants = product.variants ?? [];
  const [selected, setSelected] = useState<ProductVariant | undefined>(variants.find((v) => v.stock_quantity > 0) ?? variants[0]);
  const colors = unique(variants.map((v) => v.color));
  const sizes = unique(variants.map((v) => v.size)).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));

  const images = product.images?.length
    ? [...product.images].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.image_url)
    : product.main_image_url ? [product.main_image_url] : [];

  const stock = variants.length ? selected?.stock_quantity ?? 0 : product.stock_quantity;
  const adjustment = selected?.price_adjustment ?? 0;
  const price = product.current_price + adjustment;
  const oldPrice = product.old_price && product.old_price > product.current_price ? product.old_price + adjustment : null;

  // Changer de couleur garde la taille si elle existe, sinon propose la première disponible.
  const pick = (match: Partial<Pick<ProductVariant, "color" | "size">>) => {
    const wanted = { color: selected?.color, size: selected?.size, ...match };
    const key = "color" in match ? "color" : "size";
    const candidates = variants.filter((v) => v[key] === match[key]);
    const next = candidates.find((v) => v.color === wanted.color && v.size === wanted.size)
      ?? candidates.find((v) => v.stock_quantity > 0) ?? candidates[0];
    setSelected(next);
    setQuantity(1);
  };

  const showSlide = (i: number) => {
    setSlide(i);
    gallery.current?.scrollTo({ left: i * gallery.current.clientWidth, behavior: "smooth" });
  };

  const handleAdd = () => {
    const complete = addItem(product, selected, quantity);
    if (complete) openCartDrawer();
    else addToast({ type: "warning", title: "Stock maximum atteint", message: `${stock} disponible${stock > 1 ? "s" : ""}, déjà dans votre panier.` });
  };

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else { await navigator.clipboard.writeText(url); addToast({ type: "success", title: "Lien copié" }); }
    } catch { /* partage annulé par le client */ }
  };

  const whatsapp = getWhatsAppUrl(`Bonjour Odm's Shopping, je suis intéressé par ce produit : ${product.name}\nLien : ${url}`);

  const options = (label: string, values: string[], current: string | undefined, key: "color" | "size") => values.length > 0 && !(values.length === 1 && values[0] === "Unique") && (
    <fieldset>
      <legend className="mb-2.5"><span className="font-semibold">{label}</span></legend>
      <div className="flex flex-wrap gap-2">
        {values.map((value) => {
          const available = variants.some((v) => v[key] === value && v.stock_quantity > 0 && (key === "color" || !colors.length || v.color === selected?.color));
          return (
            <button key={value} type="button" aria-pressed={current === value} onClick={() => pick({ [key]: value })}
              title={available ? undefined : "Indisponible dans cette combinaison"}
              className={cn("min-w-12 min-h-12 px-4 rounded-xl border font-medium transition-colors",
                current === value ? "border-night bg-night text-white" : "border-slate-300 bg-white hover:border-ink",
                !available && current !== value && "text-slate-500 line-through border-dashed")}>
              {value}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  const addButton = (className?: string) => (
    <button onClick={handleAdd} disabled={stock <= 0} className={cn("btn btn-primary", className)}>
      <ShoppingBag size={19} /> {stock > 0 ? "Ajouter au panier" : "Épuisé"}
    </button>
  );

  return (
    <div className="wrap py-5 md:py-8 max-lg:pb-8">
      <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-sm text-text-secondary mb-5 md:mb-7 overflow-hidden">
        <Link href="/boutique" className="py-1 hover:text-ink">Boutique</Link>
        {product.category && <><ChevronRight size={14} aria-hidden="true" /><Link href={`/boutique?categorie=${product.category.slug}`} className="py-1 hover:text-ink whitespace-nowrap">{product.category.name}</Link></>}
        <ChevronRight size={14} aria-hidden="true" /><span className="truncate text-ink" aria-current="page">{product.name}</span>
      </nav>

      <div className="grid lg:grid-cols-[1.15fr_1fr] gap-7 lg:gap-14 xl:gap-20 items-start">
        <div className="lg:sticky lg:top-24 lg:grid lg:grid-cols-[4.75rem_1fr] gap-3">
          {images.length > 1 && (
            <div className="max-lg:order-2 max-lg:mt-3 flex lg:flex-col gap-2 overflow-auto scrollbar-hide">
              {images.map((src, i) => (
                <button key={src} onClick={() => showSlide(i)} aria-label={`Voir la photo ${i + 1}`} aria-current={slide === i}
                  className={cn("relative w-[4.75rem] aspect-[4/5] shrink-0 rounded-xl overflow-hidden bg-[#EEF1F5] border-2 transition-colors", slide === i ? "border-green" : "border-transparent hover:border-slate-300")}>
                  <Image src={src} alt="" fill sizes="76px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
          <div className={cn("relative", images.length < 2 && "lg:col-span-2")}>
            <ViewTransition name={`photo-${product.id}`} share="product-photo" default="none">
              <div ref={gallery} tabIndex={images.length > 1 ? 0 : undefined} aria-label={images.length > 1 ? "Photos du produit" : undefined}
                onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
                className="scrollbar-hide flex aspect-[4/5] lg:max-h-[calc(100dvh-9rem)] w-full overflow-x-auto snap-x snap-mandatory rounded-3xl bg-[#EEF1F5]">
                {images.length ? images.map((src, i) => (
                  <div key={src} className="relative shrink-0 w-full h-full snap-center">
                    <Image src={src} alt={i === 0 ? product.name : `${product.name}, photo ${i + 1}`} fill {...(i === 0 ? { preload: true } : {})} sizes="(max-width: 1023px) 100vw, 620px" className="object-cover" />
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
          <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
            <span className={cn("text-3xl font-bold tracking-tight", oldPrice && "text-green-deep")}>{formatPrice(price)}</span>
            {oldPrice && <><s className="text-lg text-text-secondary">{formatPrice(oldPrice)}</s><span className="rounded-md bg-red text-white text-sm font-bold px-2 py-1">-{Math.round((1 - price / oldPrice) * 100)} %</span></>}
          </p>
          {product.short_description && <p className="mt-5 text-text-secondary leading-relaxed max-w-prose">{product.short_description}</p>}

          <div className="mt-7 space-y-6">
            {options("Couleur", colors, selected?.color, "color")}
            {options("Taille", sizes, selected?.size, "size")}
            <div className="flex items-center gap-4">
              <QuantityStepper value={quantity} max={Math.max(stock, 1)} onChange={setQuantity} label={product.name} />
              <p className={cn("text-[15px] font-medium", stock <= 0 ? "text-red" : stock <= 3 ? "text-orange-700" : "text-green-deep")} aria-live="polite">
                {stock <= 0 ? "Épuisé" : stock <= 3 ? `Plus que ${stock} en stock` : "En stock"}
              </p>
            </div>
            <div className="flex gap-3">
              {addButton("flex-1 min-h-14!")}
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Commander cet article sur WhatsApp" title="Commander sur WhatsApp" className="grid place-items-center w-14 h-14 shrink-0 rounded-[.9rem] bg-[#25D366] text-white hover:brightness-105 transition"><WhatsAppIcon size={28} /></a>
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
