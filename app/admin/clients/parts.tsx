import { Ban, HeartHandshake, ShoppingBag, Sparkles, UserRoundX } from "lucide-react";
import { type Customer, isLoyal, isNew } from "@/lib/admin/customers";
import { cn, getClientWhatsAppUrl } from "@/lib/utils";

/** Une couleur stable par client. */
const COLORS = ["from-[#22c55e] to-[#0e7490]", "from-[#60a5fa] to-[#4338ca]", "from-[#c084fc] to-[#7e22ce]", "from-[#fb7185] to-[#9f1239]", "from-[#fbbf24] to-[#c2410c]", "from-[#2dd4bf] to-[#1d4ed8]"];

export function Avatar({ customer: c, className }: { customer: Pick<Customer, "key" | "name" | "active">; className?: string }) {
  const color = COLORS[[...c.key].reduce((sum, x) => sum + x.charCodeAt(0), 0) % COLORS.length];
  const letters = c.name.split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-linear-to-br font-extrabold text-white ring-2 ring-white/15", color, !c.active && "grayscale", className)}>{letters}</span>;
}

export function Badges({ customer: c, now }: { customer: Customer; now: number }) {
  const pill = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold";
  return (
    <>
      {!c.active && <span className={cn(pill, "bg-[#ff6b6b]/18 text-[#ff9d9d]")}><Ban size={11} aria-hidden />Bloqué</span>}
      {isLoyal(c) && <span className={cn(pill, "bg-[#ffb35c]/18 text-[#ffc98a]")}><HeartHandshake size={11} aria-hidden />Fidèle</span>}
      {isNew(c, now) && <span className={cn(pill, "bg-[#3ddc84]/16 text-[#6ff0a8]")}><Sparkles size={11} aria-hidden />Nouveau</span>}
      {c.orders === 0 && <span className={cn(pill, "bg-white/10 text-[#c3cee0]")}><ShoppingBag size={11} aria-hidden />Jamais commandé</span>}
      {!c.account && <span className={cn(pill, "bg-white/10 text-[#c3cee0]")}><UserRoundX size={11} aria-hidden />Sans compte</span>}
    </>
  );
}

export const hello = (c: Customer) => getClientWhatsAppUrl(c.phone, `Bonjour ${c.name}, ici Odm's Shopping.`);
