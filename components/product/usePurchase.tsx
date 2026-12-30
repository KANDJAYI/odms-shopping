"use client";

import { useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/brands";
import QuantityStepper from "@/components/ui/QuantityStepper";
import { colorToHex, isLightColor } from "@/lib/colors";
import { addToast, closeQuickView, openCartDrawer } from "@/lib/ui-actions";
import { cn, getProductOrderWhatsAppUrl } from "@/lib/utils";
import { useCartStore } from "@/stores/cart";
import type { Product, ProductVariant } from "@/types";

const unique = (values: (string | undefined | null)[]) => [...new Set(values.filter((v): v is string => !!v))];

/** Choix des options, prix, stock et boutons d'achat : communs à la fiche et à l'aperçu rapide. */
export function usePurchase(product: Product, url: string) {
  const addItem = useCartStore((s) => s.addItem);
  const [quantity, setQuantity] = useState(1);

  const variants = product.variants ?? [];
  const [selected, setSelected] = useState<ProductVariant | undefined>(variants.find((v) => v.stock_quantity > 0) ?? variants[0]);
  const colors = unique(variants.map((v) => v.color));
  const sizes = unique(variants.map((v) => v.size)).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));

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

  const handleAdd = () => {
    const complete = addItem(product, selected, quantity);
    closeQuickView();
    if (complete) openCartDrawer();
    else addToast({ type: "warning", title: "Stock maximum atteint", message: `${stock} disponible${stock > 1 ? "s" : ""}, déjà dans votre panier.` });
  };

  const options = (label: string, values: string[], current: string | undefined, key: "color" | "size") => values.length > 0 && !(values.length === 1 && values[0] === "Unique") && (
    <fieldset>
      <legend className="mb-2.5"><span className="font-semibold">{label}</span></legend>
      <div className="flex flex-wrap gap-2">
        {values.map((value) => {
          const available = variants.some((v) => v[key] === value && v.stock_quantity > 0 && (key === "color" || !colors.length || v.color === selected?.color));
          const active = current === value;
          const hex = key === "color" ? colorToHex(value) : null;
          return (
            <button key={value} type="button" aria-pressed={active} onClick={() => pick({ [key]: value })}
              title={available ? undefined : "Indisponible dans cette combinaison"}
              className={cn("inline-flex items-center justify-center gap-2.5 min-w-12 min-h-12 px-4 rounded-xl border font-medium transition-colors",
                active ? "border-night bg-night text-white" : "border-slate-300 bg-white hover:border-ink",
                !available && !active && "text-slate-500 line-through border-dashed")}>
              {hex && (
                <span className="grid place-items-center w-5 h-5 -ml-1 rounded-full ring-1 ring-slate-300" style={{ backgroundColor: hex }} aria-hidden="true">
                  {active && <Check size={13} strokeWidth={3} color={isLightColor(hex) ? "#0F172A" : "#fff"} />}
                </span>
              )}
              {value}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  const choices = (
    <>
      {options("Couleur", colors, selected?.color, "color")}
      {options("Taille", sizes, selected?.size, "size")}
      <div className="flex items-center gap-4">
        <QuantityStepper value={quantity} max={Math.max(stock, 1)} onChange={setQuantity} label={product.name} />
        <p className={cn("text-[15px] font-medium", stock <= 0 ? "text-red" : stock <= 3 ? "text-orange-700" : "text-green-deep")} aria-live="polite">
          {stock <= 0 ? "Épuisé" : stock <= 3 ? `Plus que ${stock} en stock` : "En stock"}
        </p>
      </div>
    </>
  );

  const addButton = (className?: string) => (
    <button type="button" onClick={handleAdd} disabled={stock <= 0} className={cn("btn btn-primary", className)}>
      <ShoppingBag size={19} /> {stock > 0 ? "Ajouter au panier" : "Épuisé"}
    </button>
  );

  const whatsappButton = (
    <a
      href={getProductOrderWhatsAppUrl({ name: product.name, brand: product.brand?.name, color: selected?.color, size: selected?.size, quantity, unitPrice: price, url })}
      target="_blank" rel="noopener noreferrer" aria-label="Commander cet article sur WhatsApp" title="Commander sur WhatsApp"
      className="grid place-items-center w-14 h-14 shrink-0 rounded-[.9rem] bg-[#25D366] text-white hover:brightness-105 transition"
    >
      <WhatsAppIcon size={28} />
    </a>
  );

  return { price, oldPrice, quantity, choices, addButton, whatsappButton };
}
