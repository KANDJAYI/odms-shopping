import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem, Product, ProductVariant } from "@/types";

interface CartStore {
  items: CartItem[];
  /** Retourne false si le stock ne permet pas d'ajouter toute la quantité demandée. */
  addItem: (product: Product, variant?: ProductVariant, quantity?: number) => boolean;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  /** Aligne le panier sur les prix et stocks actuels. Retourne les noms des articles modifiés. */
  syncProducts: (products: Product[]) => string[];
  clearCart: () => void;
}

export const unitPrice = (item: CartItem) => item.product.current_price + (item.variant?.price_adjustment ?? 0);
export const stockOf = (item: Pick<CartItem, "product" | "variant">) =>
  item.variant ? item.variant.stock_quantity : item.product.stock_quantity;

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, variant, quantity = 1) => {
        const id = `${product.id}-${variant?.id ?? "default"}`;
        const items = get().items;
        const existing = items.find((i) => i.product.id === product.id && i.variant?.id === variant?.id);
        const wanted = (existing?.quantity ?? 0) + quantity;
        const allowed = Math.min(wanted, stockOf({ product, variant }));
        if (allowed <= 0) return false;
        const next: CartItem = { id: existing?.id ?? id, product, variant, quantity: allowed };
        set({ items: existing ? items.map((i) => (i === existing ? next : i)) : [...items, next] });
        return allowed === wanted;
      },

      removeItem: (itemId) => set({ items: get().items.filter((i) => i.id !== itemId) }),

      updateQuantity: (itemId, quantity) => {
        if (quantity <= 0) return get().removeItem(itemId);
        set({
          items: get().items.map((i) => (i.id === itemId ? { ...i, quantity: Math.min(quantity, Math.max(stockOf(i), 1)) } : i)),
        });
      },

      syncProducts: (products) => {
        const changed: string[] = [];
        const items = get().items.flatMap((item) => {
          const product = products.find((p) => p.id === item.product.id);
          const variant = item.variant ? product?.variants?.find((v) => v.id === item.variant!.id) : undefined;
          const gone = !product || (item.variant ? !variant : !!product.variants?.length);
          const next = gone ? null : { ...item, product, variant };
          const stock = next ? stockOf(next) : 0;
          if (!next || stock <= 0) { changed.push(item.product.name); return []; }
          const quantity = Math.min(item.quantity, stock);
          if (quantity !== item.quantity || unitPrice(next) !== unitPrice(item)) changed.push(product!.name);
          return [{ ...next, quantity }];
        });
        set({ items });
        return changed;
      },

      clearCart: () => set({ items: [] }),
    }),
    { name: "odms-cart" }
  )
);

export const useCartCount = () => useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
export const useCartSubtotal = () => useCartStore((s) => s.items.reduce((sum, i) => sum + unitPrice(i) * i.quantity, 0));
