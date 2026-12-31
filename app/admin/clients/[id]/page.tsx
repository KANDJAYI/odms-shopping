import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bike, CalendarDays, ChevronRight, Heart, Mail, MapPin, MessageCircle, Package, Phone, ShoppingBag, type LucideIcon } from "lucide-react";
import { amount, BUTTON, Figure, Glow, MUTED, Panel, SURFACE } from "@/components/admin/dashboard/ui";
import { ago, groupCustomers, showPhone } from "@/lib/admin/customers";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { getAdminOrders, getAdminProfiles, getUserAddresses } from "@/lib/supabase/queries";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import type { Order } from "@/types";
import { TINT, when } from "../../commandes/shared";
import BlockButton from "../BlockButton";
import { Avatar, Badges, hello } from "../parts";

export const metadata: Metadata = { title: "Fiche client" };

/** Commandes visibles d'emblée ; le reste se déplie. */
const SHOWN = 10;
const serverNow = async () => Date.now();
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

function Stat({ label, value, unit, note, className }: { label: string; value: string; unit?: string; note: string; className?: string }) {
  return <div className={cn("flex min-h-24 min-w-0 flex-col gap-2 p-3.5", SURFACE, className)}><dt className="text-xs font-medium text-[#dfe6f2]">{label}</dt><dd className="flex flex-1 flex-col gap-1.5"><Figure value={value} unit={unit} /><span className="mt-auto text-[11px] text-[#c3cee0]">{note}</span></dd></div>;
}

function Line({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return <li className="flex items-center gap-2.5 text-[13px] text-white"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/7 text-[#9cc6fb]"><Icon size={15} aria-hidden /></span><span className="min-w-0 wrap-anywhere">{children}</span></li>;
}

function OrderLine({ order: o, now }: { order: Order; now: number }) {
  const items = o.items ?? [], first = items[0];
  return (
      <li className="relative flex items-center gap-3 px-3.5 py-2.5 transition-colors last:rounded-b-xl hover:bg-white/[.04]">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">{first?.product_image_url ? <Image src={first.product_image_url} alt="" width={44} height={44} className="size-full object-cover" /> : <Package size={18} aria-hidden className="text-ink" />}</span>
        <div className="min-w-0 flex-1">
          <Link href={`/admin/commandes/${o.id}`} className="block truncate text-[13px] font-semibold text-white after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-green-light">{first ? `${first.product_name}${items.length > 1 ? ` + ${items.length - 1}` : ""}` : "Article retiré"}</Link>
          <p className={cn("truncate text-[11px] tabular-nums", MUTED)}>{when(Date.parse(o.created_at), now)}<span className="hidden @2xl:inline">, {o.order_number}</span></p>
        </div>
        <div className="shrink-0 text-right">
          <p className="whitespace-nowrap text-[13px] font-bold tabular-nums text-white">{formatPrice(o.total_amount)}</p>
          <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", TINT[o.order_status])}>{ORDER_STATUS_LABELS[o.order_status]}</span>
        </div>
        <ChevronRight size={15} aria-hidden className={cn("hidden shrink-0 @2xl:block", MUTED)} />
      </li>
  );
}

export default async function AdminClientDetailPage({ params }: PageProps<"/admin/clients/[id]">) {
  const [{ id }, profiles, allOrders, now] = await Promise.all([params, getAdminProfiles(), getAdminOrders(), serverNow()]);
  const group = groupCustomers(profiles, allOrders).find((g) => g.customer.key === id || g.orders.some((o) => o.id === id));
  if (!group) notFound();
  const { customer: c, profile, orders } = group;

  // Les adresses du compte, puis celles des commandes, sans doublon.
  const saved = profile ? await getUserAddresses(profile.id) : [];
  const places = [
    ...saved.map((a) => ({ city: a.city, district: a.district, details: a.address_details, landmark: a.landmark, main: a.is_default })),
    ...orders.map((o) => ({ city: o.delivery_city, district: o.delivery_district, details: o.delivery_address_details, landmark: o.delivery_landmark, main: false })),
  ].filter((a, i, all) => {
    const same = (x: typeof a) => `${x.city}|${x.district}`.toLowerCase().trim();
    return all.findIndex((x) => same(x) === same(a)) === i;
  }).slice(0, 4);

  const bought = new Map<string, { name: string; image?: string | null; quantity: number }>();
  for (const o of orders) if (o.order_status !== "cancelled" && o.order_status !== "returned") for (const item of o.items ?? []) {
    const entry = bought.get(item.product_name) ?? { name: item.product_name, image: item.product_image_url, quantity: 0 };
    entry.quantity += item.quantity;
    bought.set(item.product_name, entry);
  }
  const favourites = [...bought.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 4);

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <Link href="/admin/clients" className="mb-3 inline-flex h-8 items-center gap-1.5 text-xs font-semibold text-[#c3cee0] hover:text-white"><ArrowLeft size={15} aria-hidden />Tous les clients</Link>

      <header className="relative overflow-hidden rounded-xl border border-white/12 bg-linear-to-br from-[#14643a] via-[#0f3f45] to-[#141f38] p-4 shadow-lg shadow-black/25 @2xl:p-5">
        <span aria-hidden className="absolute -right-16 -top-24 size-64 rounded-full border-[36px] border-white/[.045]" />
        <div className="relative flex flex-wrap items-center gap-4">
          <Avatar customer={c} className="size-18 text-2xl shadow-lg @2xl:size-20" />
          <div className="min-w-0 flex-1 basis-48">
            <h1 className="text-xl font-extrabold leading-tight tracking-tight text-white wrap-anywhere @2xl:text-2xl">{c.name}</h1>
            <p className="mt-1 text-xs text-[#d5e4e0]">{c.account ? "Client" : "Première commande"} {ago(c.since, now) === "aujourd'hui" ? "d'aujourd'hui" : `${c.account ? "depuis " : ""}le ${formatDate(new Date(c.since))}`}{c.city && `, ${c.city}`}</p>
            <div className="mt-2 flex flex-wrap gap-1"><Badges customer={c} now={now} /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            {c.phone && <a href={hello(c)} target="_blank" rel="noopener noreferrer" className={cn(BUTTON, "h-10 bg-white px-4 text-[13px] text-ink hover:bg-[#dff7e8]")}><MessageCircle size={16} aria-hidden className="text-green-deep" />Écrire sur WhatsApp</a>}
            {profile && <BlockButton id={profile.id} name={c.name} active={c.active} />}
          </div>
        </div>
      </header>

      <dl className="mt-2.5 grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:mt-3.5 @6xl:gap-3.5">
        <Stat label="Dépensé" value={amount(c.spent)} unit="FCFA" note={c.spent >= 1_000_000 ? `Exactement ${formatPrice(c.spent)}` : plural(c.delivered, "commande livrée").replace("commande livrées", "commandes livrées")} className={c.spent > 0 ? "border-[#3ddc84]/35 from-[#12402b] to-[#0e2320]" : undefined} />
        <Stat label="Commandes" value={String(c.orders)} note={c.open ? `${c.open} en cours` : "Aucune en cours"} />
        <Stat label="Panier moyen" value={c.delivered ? amount(c.spent / c.delivered) : "–"} unit={c.delivered ? "FCFA" : undefined} note="Par commande livrée" />
        <Stat label="Annulées ou retournées" value={String(c.orders - c.kept)} note={c.orders ? `${Math.round(((c.orders - c.kept) / c.orders) * 100)} % de ses commandes` : "Aucune commande"} className={c.orders > 1 && (c.orders - c.kept) / c.orders >= 0.5 ? "border-[#ff6b6b]/50 from-[#3b1d25] to-[#21141d]" : undefined} />
      </dl>

      <div className="mt-2.5 grid items-start gap-2.5 @4xl:grid-cols-[minmax(0,1fr)_20rem] @6xl:mt-3.5 @6xl:gap-3.5">
        <Panel title="Ses commandes" icon={ShoppingBag}>
          {orders.length === 0 ? <p className={cn("py-10 text-center text-xs", MUTED)}>Ce client n&apos;a pas encore commandé.</p> : (
            <>
            <ul className="-mx-3.5 -mb-3.5 divide-y divide-white/[.06] border-t border-white/[.06]">
              {orders.slice(0, SHOWN).map((o) => <OrderLine key={o.id} order={o} now={now} />)}
            </ul>
            {orders.length > SHOWN && (
              <details className="-mx-3.5 -mb-3.5 mt-3.5 border-t border-white/[.06]">
                <summary className="cursor-pointer px-3.5 py-3 text-center text-xs font-semibold text-[#8ab8f5] hover:underline">{plural(orders.length - SHOWN, "commande")} de plus</summary>
                <ul className="divide-y divide-white/[.06] border-t border-white/[.06]">{orders.slice(SHOWN).map((o) => <OrderLine key={o.id} order={o} now={now} />)}</ul>
              </details>
            )}
            </>
          )}
        </Panel>

        <div className="grid gap-2.5 @2xl:max-@4xl:grid-cols-2 @6xl:gap-3.5">
          <Panel title="Le joindre" icon={Phone}>
            <ul className="space-y-2">
              {c.phone && <Line icon={Phone}><a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="tabular-nums hover:underline">{showPhone(c.phone)}</a></Line>}
              {c.email && <Line icon={Mail}><a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a></Line>}
              {c.lastAt && <Line icon={CalendarDays}>Dernier achat {ago(c.lastAt, now)}</Line>}
            </ul>
          </Panel>
          {favourites.length > 0 && (
            <Panel title="Ce qu'il achète" icon={Heart}>
              <ul className="space-y-2">
                {favourites.map((p) => (
                  <li key={p.name} className="flex items-center gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">{p.image ? <Image src={p.image} alt="" width={36} height={36} className="size-full object-cover" /> : <Package size={15} aria-hidden className="text-ink" />}</span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-white">{p.name}</span>
                    <span className="shrink-0 rounded-md bg-white/9 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">× {p.quantity}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {places.length > 0 && (
            <Panel title="Où livrer" icon={Bike}>
              <ul className="space-y-2">
                {places.map((a) => (
                  <li key={`${a.city}${a.district}`} className="flex gap-2.5 rounded-lg bg-white/[.045] p-2.5">
                    <MapPin size={15} aria-hidden className="mt-0.5 shrink-0 text-[#ffc98a]" />
                    <div className="min-w-0 text-xs wrap-anywhere">
                      <p className="font-semibold text-white">{a.district}, {a.city}{a.main && <span className="ml-1.5 rounded-full bg-[#3ddc84]/16 px-1.5 py-0.5 text-[10px] text-[#6ff0a8]">Principale</span>}</p>
                      {a.details && <p className={cn("mt-0.5", MUTED)}>{a.details}</p>}
                      {a.landmark && <p className={cn("mt-0.5", MUTED)}>Repère : {a.landmark}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
