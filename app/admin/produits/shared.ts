import { TINT } from "@/app/admin/commandes/shared";
import type { Product, ProductStatus } from "@/types";

export const STATUS_LABELS: Record<ProductStatus, string> = { active: "En vente", draft: "Brouillon", out_of_stock: "Rupture", hidden: "Masqué" };
export const STATUS_TINT: Record<ProductStatus, string> = { active: TINT.delivered, draft: TINT.returned, out_of_stock: TINT.cancelled, hidden: TINT.pending };

/** En dessous, l'article est à réapprovisionner. Même seuil que le tableau de bord. */
export const LOW_STOCK = 5;
/** Avec des tailles ou des couleurs, seul leur stock compte à la commande. */
export const stockOf = (p: Product) => (p.variants?.length ? p.variants.reduce((total, v) => total + v.stock_quantity, 0) : p.stock_quantity);
export const isLow = (p: Product) => stockOf(p) > 0 && stockOf(p) < LOW_STOCK;
export const stockTone = (stock: number) => (stock === 0 ? { text: "text-[#ff9d9d]", bar: "bg-[#ff6b6b]", label: "Épuisé" } : stock < LOW_STOCK ? { text: "text-[#ffc98a]", bar: "bg-[#ffb35c]", label: `Plus que ${stock}` } : { text: "text-[#c3cee0]", bar: "bg-[#3ddc84]", label: `${stock} en stock` });
export const variantName = (v: { color?: string | null; size?: string | null }) => [v.color, v.size].filter(Boolean).join(" ") || "Option";

/** Ce qui manque à une fiche pour bien vendre. */
export function missing(p: Pick<Product, "main_image_url" | "description" | "category_id" | "current_price">): string[] {
  return [!p.main_image_url && "photo", !p.description?.trim() && "description", !p.category_id && "catégorie", !(p.current_price > 0) && "prix"].filter((x) => x !== false);
}
