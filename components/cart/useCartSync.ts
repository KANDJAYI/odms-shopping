"use client";

import { useEffect } from "react";
import { refreshCartProducts } from "@/lib/supabase/actions";
import { addToast } from "@/lib/ui-actions";
import { useCartStore } from "@/stores/cart";

/** Le panier est gardé sur l'appareil : on vérifie prix et stocks avant de payer. */
export async function syncCart() {
  const { items, syncProducts } = useCartStore.getState();
  if (items.length === 0) return;
  const products = await refreshCartProducts(items.map((i) => i.product.id)).catch(() => null);
  if (!products) return;
  const changed = syncProducts(products);
  if (changed.length) addToast({ type: "warning", title: "Votre panier a été mis à jour", message: `Prix ou stock modifié : ${changed.join(", ")}`, duration: 8000 });
}

export function useCartSync() {
  useEffect(() => { void syncCart(); }, []);
}
