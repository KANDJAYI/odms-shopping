"use client";

import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWishlistStore } from "@/stores/wishlist";

export default function WishlistButton({ productId, name, className }: { productId: string; name: string; className?: string }) {
  const active = useWishlistStore((s) => s.ids.includes(productId));
  const toggle = useWishlistStore((s) => s.toggle);
  return (
    <button
      type="button" onClick={() => toggle(productId)} aria-pressed={active}
      aria-label={active ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`}
      className={cn("grid place-items-center w-10 h-10 rounded-full bg-white/90 text-ink hover:bg-white transition", className)}
    >
      <Heart size={18} className={cn("transition-colors", active && "fill-red text-red")} />
    </button>
  );
}
