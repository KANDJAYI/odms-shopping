"use client";

import { useEffect } from "react";
import { useWishlistStore } from "@/stores/wishlist";

/** Aligne les cœurs de cet appareil sur les favoris du compte. */
export default function WishlistSync({ ids }: { ids: string[] }) {
  const key = ids.join(",");
  useEffect(() => useWishlistStore.getState().setIds(key ? key.split(",") : []), [key]);
  return null;
}
