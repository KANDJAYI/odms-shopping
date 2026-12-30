"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, ShoppingBag, X, XCircle } from "lucide-react";
import CartLine from "@/components/cart/CartLine";
import QuickView from "@/components/product/QuickView";
import CartTotals, { FreeDeliveryProgress } from "@/components/cart/CartTotals";
import { useCartCount, useCartStore } from "@/stores/cart";
import { useUIStore, type Toast } from "@/stores/ui";

export default function UIShell() {
  return <><CartDrawer /><QuickView /><Toasts /></>;
}

/** <dialog> natif : focus piégé, touche Échap et arrière-plan inerte gérés par le navigateur. */
function CartDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const open = useUIStore((s) => s.cartDrawerOpen);
  const close = useUIStore((s) => s.closeCartDrawer);
  const items = useCartStore((s) => s.items);
  const count = useCartCount();
  const pathname = usePathname();

  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  useEffect(() => close(), [pathname, close]);

  return (
    <dialog
      ref={ref} onClose={close} aria-label="Votre panier"
      onClick={(e) => e.target === e.currentTarget && close()}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md bg-white text-ink backdrop:bg-night/60 backdrop:backdrop-blur-sm translate-x-0 transition-transform duration-300 ease-out-soft starting:open:translate-x-full"
    >
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between pl-6 pr-4 py-4 border-b border-slate-200">
          <h2 className="text-xl font-bold tracking-tight">Panier {count > 0 && <span className="text-text-secondary font-medium">({count})</span>}</h2>
          <button onClick={close} aria-label="Fermer le panier" className="grid place-items-center w-11 h-11 rounded-xl hover:bg-slate-100"><X size={22} /></button>
        </div>
        {items.length === 0 ? (
          <div className="flex-1 grid place-content-center justify-items-center gap-5 px-8 text-center">
            <ShoppingBag size={44} strokeWidth={1.4} className="text-slate-400" aria-hidden="true" />
            <p className="text-lg font-semibold">Votre panier est vide</p>
            <Link href="/boutique" onClick={close} className="btn btn-primary">Voir la boutique</Link>
          </div>
        ) : (
          <>
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200"><FreeDeliveryProgress /></div>
            <ul className="flex-1 overflow-y-auto px-6 divide-y divide-slate-200">
              {items.map((item) => <CartLine key={item.id} item={item} onNavigate={close} />)}
            </ul>
            <div className="border-t border-slate-200 px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
              <CartTotals />
              <Link href="/checkout" onClick={close} className="btn btn-primary w-full">Commander <ArrowRight size={18} /></Link>
              <Link href="/panier" onClick={close} className="block text-center font-medium text-text-secondary hover:text-ink">Voir le panier</Link>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

const TOAST_ICONS = {
  success: <CheckCircle2 size={20} className="text-green-light" />,
  error: <XCircle size={20} className="text-red-400" />,
  info: <Info size={20} className="text-sky-300" />,
  warning: <AlertTriangle size={20} className="text-orange" />,
};

function Toasts() {
  const toasts = useUIStore((s) => s.toasts);
  const remove = useUIStore((s) => s.removeToast);
  return (
    <div aria-live="polite" className="fixed z-[200] inset-x-4 bottom-24 lg:inset-x-auto lg:left-7 lg:bottom-7 flex flex-col items-center lg:items-start gap-2 pointer-events-none">
      {toasts.map((t: Toast) => (
        <div key={t.id} className="hero-in pointer-events-auto w-full max-w-sm flex items-center gap-3 rounded-2xl bg-night text-white pl-4 pr-2 py-3 shadow-2xl ring-1 ring-white/15">
          {TOAST_ICONS[t.type]}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-[15px] leading-snug">{t.title}</p>
            {t.message && <p className="text-sm text-white/70">{t.message}</p>}
          </div>
          {t.href && <Link href={t.href} className="text-sm font-semibold text-green-light hover:underline whitespace-nowrap">{t.action}</Link>}
          <button onClick={() => remove(t.id)} aria-label="Fermer" className="grid place-items-center w-10 h-10 rounded-lg hover:bg-white/10"><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}
