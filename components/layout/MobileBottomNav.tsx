"use client";

import Link from "next/link";
import { useCurrentPath } from "@/hooks/useCurrentPath";
import { Home, LayoutGrid, Search, ShoppingBag, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCartCount } from "@/stores/cart";

const ITEMS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/boutique", label: "Boutique", icon: LayoutGrid },
  { href: "/recherche", label: "Recherche", icon: Search },
  { href: "/panier", label: "Panier", icon: ShoppingBag },
  { href: "/compte", label: "Compte", icon: User },
];

/** Sur ces pages, la barre d'achat occupe le bas de l'écran. */
export const hasPurchaseBar = (pathname: string) =>
  pathname === "/panier" || pathname === "/checkout" || pathname.startsWith("/produit/");

export default function MobileBottomNav() {
  const pathname = useCurrentPath();
  const count = useCartCount();
  if (hasPurchaseBar(pathname)) return null;

  return (
    <>
      <div className="lg:hidden h-[calc(4rem+env(safe-area-inset-bottom))] bg-night" aria-hidden="true" />
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-night/95 backdrop-blur border-t border-white/10 pb-[env(safe-area-inset-bottom)]" aria-label="Navigation mobile">
        <div className="grid grid-cols-5 h-16">
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link key={href} href={href} prefetch={href === "/compte" ? false : undefined} aria-current={active ? "page" : undefined}
                className={cn("relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors", active ? "text-green-light" : "text-white/65")}>
                <span className="relative">
                  <Icon size={21} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  {href === "/panier" && count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 grid place-items-center min-w-4 h-4 px-1 rounded-full bg-green-light text-night text-[10px] font-bold">{count > 9 ? "9+" : count}</span>
                  )}
                </span>
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
