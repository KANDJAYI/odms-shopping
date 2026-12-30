import type { Product } from "@/types";

export const normalize = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Chaque mot doit se trouver dans le nom, la marque, la catégorie ou la description courte. */
export function matchesSearch(product: Product, query: string): boolean {
  const haystack = normalize(
    [product.name, product.brand?.name, product.category?.name, product.short_description].filter(Boolean).join(" ")
  );
  return normalize(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word.replace(/s$/, "")));
}

export const discountOf = (p: Product) =>
  p.old_price && p.old_price > p.current_price ? Math.round((1 - p.current_price / p.old_price) * 100) : 0;

export const inStock = (p: Product) =>
  p.variants?.length ? p.variants.some((v) => v.stock_quantity > 0) : p.stock_quantity > 0;
