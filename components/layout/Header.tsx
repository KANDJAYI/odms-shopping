"use client";

import Link from "next/link";
import Image from "next/image";
import { useCurrentPath } from "@/hooks/useCurrentPath";
import { useRef, useState } from "react";
import { Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/brands";
import SearchDialog from "./SearchDialog";
import ContactLogos, { SOCIAL_LOGOS } from "./ContactLogos";
import { cn, getWhatsAppUrl, WHATSAPP_DEFAULT_MESSAGE } from "@/lib/utils";
import { NAV_LINKS } from "@/lib/constants";
import { useCartCount } from "@/stores/cart";
import { openCartDrawer } from "@/lib/ui-actions";

const iconBtn = "relative grid place-items-center w-11 h-11 rounded-xl hover:bg-white/10 transition-colors";

export default function Header() {
  const pathname = useCurrentPath();
  const [menuOpen, setMenuOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const count = useCartCount();

  return (
    <header className="sticky top-0 z-50 bg-night text-white">
      <div className="wrap flex items-center gap-2 h-[4.5rem]">
        <Link href="/" className="shrink-0 mr-auto lg:mr-8" aria-label="Odm's Shopping, accueil">
          <Image src="/img/logo.webp" alt="" width={227} height={160} loading="eager" className="h-14 w-auto" />
        </Link>

        <nav className="hidden lg:flex items-center gap-1 mr-auto" aria-label="Navigation principale">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href} href={link.href} aria-current={active ? "page" : undefined}
                className={cn(
                  "relative px-3.5 py-2.5 text-[15px] font-medium transition-colors",
                  active ? "text-white" : "text-white/70 hover:text-white"
                )}
              >
                {link.label}
                {active && <span className="absolute inset-x-3.5 bottom-0.5 h-0.5 rounded-full bg-green-light" />}
              </Link>
            );
          })}
        </nav>

        <button className={iconBtn} onClick={() => dialog.current?.showModal()} aria-label="Rechercher"><Search size={21} /></button>
        <Link href="/compte" className={cn(iconBtn, "hidden md:grid")} aria-label="Mon compte" prefetch={false}><User size={21} /></Link>
        <button className={iconBtn} onClick={openCartDrawer} aria-label={`Ouvrir le panier, ${count} article${count > 1 ? "s" : ""}`}>
          <ShoppingBag size={21} />
          {count > 0 && (
            <span key={count} className="hero-in absolute top-1 right-0.5 grid place-items-center min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-green-light text-night text-[11px] font-bold tabular-nums">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </button>
        <a
          href={getWhatsAppUrl(WHATSAPP_DEFAULT_MESSAGE)} target="_blank" rel="noopener noreferrer"
          aria-label="Nous écrire sur WhatsApp" title="WhatsApp"
          className="hidden md:grid place-items-center w-11 h-11 ml-1 rounded-xl bg-[#25D366] text-white hover:brightness-110 transition"
        >
          <WhatsAppIcon size={23} />
        </a>
        <button className={cn(iconBtn, "lg:hidden")} onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-controls="menu-mobile" aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}>
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
      </div>

      {menuOpen && (
        <div id="menu-mobile" className="lg:hidden absolute inset-x-0 top-full bg-night border-t border-white/10 shadow-2xl max-h-[calc(100dvh-8.5rem)] overflow-y-auto">
          <nav className="wrap py-3" aria-label="Menu mobile">
            {[...NAV_LINKS, { label: "Mon compte", href: "/compte" }].map((link) => (
              <Link
                key={link.href} href={link.href} onClick={() => setMenuOpen(false)}
                className={cn("block py-3.5 text-2xl font-semibold tracking-tight border-b border-white/10", pathname === link.href ? "text-green-light" : "text-white")}
              >
                {link.label}
              </Link>
            ))}
            <div className="flex justify-between py-5">
              <ContactLogos />
              <ContactLogos items={SOCIAL_LOGOS} />
            </div>
          </nav>
        </div>
      )}

      <SearchDialog ref={dialog} />
    </header>
  );
}
