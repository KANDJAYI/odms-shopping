"use client";

import { useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Clock3, Loader2, MessageCircle, Package, PackageCheck, Search, ShoppingBag, Truck, X,
} from "lucide-react";
import { amount, CLICKABLE, Figure, Glow, MUTED, SURFACE } from "@/components/admin/dashboard/ui";
import { clock, duration, LATE_AFTER_MINUTES, shortDate, startOfDay } from "@/lib/admin/dashboard";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { adminUpdateOrderStatus } from "@/lib/supabase/actions";
import { cn, formatPrice, getClientWhatsAppUrl } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";

const DAY = 86_400_000;
const PAGE_SIZE = 15;
const STEPS: OrderStatus[] = ["pending", "confirmed", "preparing", "shipped", "out_for_delivery", "delivered"];

const TINT: Record<OrderStatus, string> = {
  pending: "bg-[#ffb35c]/16 text-[#ffc98a]",
  confirmed: "bg-[#3987e5]/22 text-[#9cc6fb]",
  preparing: "bg-[#a78bfa]/20 text-[#cdbdff]",
  shipped: "bg-[#22b8cf]/18 text-[#8be3f0]",
  out_for_delivery: "bg-[#ff9b70]/18 text-[#ffc0a3]",
  delivered: "bg-[#3ddc84]/16 text-[#6ff0a8]",
  cancelled: "bg-[#ff6b6b]/16 text-[#ff9d9d]",
  returned: "bg-white/10 text-[#dfe6f2]",
};
/** L'étape suivante d'une commande, en un clic. */
const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: "confirmed", label: "Confirmer" },
  confirmed: { status: "preparing", label: "Préparer" },
  preparing: { status: "shipped", label: "Expédier" },
  shipped: { status: "out_for_delivery", label: "En livraison" },
  out_for_delivery: { status: "delivered", label: "Livrée" },
};
const NEWS: Record<OrderStatus, string> = {
  pending: "nous avons bien reçu votre commande {n}. Pouvez-vous nous la confirmer ?",
  confirmed: "votre commande {n} est confirmée.",
  preparing: "votre commande {n} est en cours de préparation.",
  shipped: "votre commande {n} est expédiée.",
  out_for_delivery: "votre commande {n} est en cours de livraison.",
  delivered: "votre commande {n} est livrée. Merci pour votre confiance !",
  cancelled: "votre commande {n} est annulée. Écrivez-nous si vous avez une question.",
  returned: "nous avons bien enregistré le retour de votre commande {n}.",
};
const whatsApp = (o: Order) => getClientWhatsAppUrl(o.customer_phone, `Bonjour ${o.customer_name}, ici Odm's Shopping : ${NEWS[o.order_status].replace("{n}", o.order_number)}`);

const PAYMENTS: Record<string, string> = { cash_on_delivery: "Espèces", airtel_money: "Airtel Money", moov_money: "Moov Money" };
const PERIODS: Record<string, string> = { all: "Toutes les dates", today: "Aujourd'hui", week: "7 derniers jours", month: "30 derniers jours" };
/** Jours comptés par chaque filtre, aujourd'hui compris : comme sur le tableau de bord. */
const PERIOD_DAYS: Record<string, number> = { today: 1, week: 7, month: 30 };

/** Regroupements de statuts, en plus des statuts eux-mêmes. */
const GROUPS: Record<string, { label: string; has: (s: OrderStatus) => boolean }> = {
  ventes: { label: "Hors annulées", has: (s) => s !== "cancelled" && s !== "returned" },
  encours: { label: "En cours", has: (s) => s !== "pending" && s !== "delivered" && s !== "cancelled" && s !== "returned" },
};
const matches = (filter: string, status: OrderStatus) => !filter || (GROUPS[filter] ? GROUPS[filter].has(status) : status === filter);

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const revenue = (orders: Order[]) => orders.reduce((total, o) => total + (o.total_amount ?? 0), 0);

function when(at: number, now: number) {
  if (startOfDay(at) === startOfDay(now)) return `Aujourd'hui, ${clock(at)}`;
  if (startOfDay(at) === startOfDay(now) - DAY) return `Hier, ${clock(at)}`;
  const year = new Date(at).getUTCFullYear();
  return `${shortDate(at)}${year === new Date(now).getUTCFullYear() ? "" : ` ${year}`}, ${clock(at)}`;
}

function Tile({ label, value, unit, note, icon: Icon, tint, active, onClick, className }: {
  label: string; value: string; unit?: string; note: ReactNode; icon: typeof Clock3; tint: string; active: boolean; onClick: () => void; className?: string;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn("flex min-h-28 min-w-0 flex-col gap-1.5 p-3.5 text-left", SURFACE, CLICKABLE, className, active && "ring-2 ring-white/45")}>
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#dfe6f2]">{label}</span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", tint)}><Icon size={15} aria-hidden /></span>
      </span>
      <Figure value={value} unit={unit} />
      <span className="mt-auto block text-[11px] leading-snug text-[#c3cee0]">{note}</span>
    </button>
  );
}

function Picker({ label, value, onChange, options, className }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][]; className?: string }) {
  return (
    <span className={cn("relative", className)}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-white/10 bg-[#0b1326] pl-3 pr-8 text-xs font-medium text-[#dfe6f2] scheme-dark outline-none hover:border-white/25 focus-visible:ring-2 focus-visible:ring-green-light">
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden className={cn("pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2", MUTED)} />
    </span>
  );
}

function OrderRow({ order, now, busy, locked, onStatus }: { order: Order; now: number; busy: boolean; locked: boolean; onStatus: (order: Order, status: OrderStatus) => void }) {
  const at = Date.parse(order.created_at), minutes = Math.max(0, (now - at) / 60_000);
  const status = order.order_status, late = status === "pending" && minutes >= LATE_AFTER_MINUTES;
  const items = order.items ?? [], [first] = items, next = NEXT[status], step = STEPS.indexOf(status);
  const pieces = items.reduce((total, item) => total + item.quantity, 0);

  return (
    <li className={cn("relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 p-3.5 transition-colors hover:bg-white/[.04] @2xl:grid-cols-[minmax(0,1fr)_6.5rem_9.5rem_10rem] @2xl:py-3", late && "bg-[#ff6b6b]/[.07] shadow-[inset_3px_0_0_#ff6b6b]")}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative shrink-0">
          <span className="grid size-11 place-items-center overflow-hidden rounded-lg bg-white">
            {first?.product_image_url ? <Image src={first.product_image_url} alt="" width={44} height={44} className="size-full object-cover" /> : <Package size={18} aria-hidden className="text-ink" />}
          </span>
          {pieces > 1 && <span className="absolute -right-1.5 -top-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-[#3987e5] px-1 text-[10px] font-bold text-white"><span className="sr-only">Articles : </span>{pieces}</span>}
        </span>
        <div className="min-w-0">
          <Link href={`/admin/commandes/${order.id}`} className="block truncate text-[13px] font-semibold text-white after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-green-light">
            {order.customer_name}<span className="sr-only">, commande {order.order_number}</span>
          </Link>
          <p className={cn("truncate text-[11px]", MUTED)}>{first ? `${first.product_name}${items.length > 1 ? ` + ${items.length - 1}` : ""}` : "Article retiré"}, {order.delivery_city}</p>
          <p className={cn("truncate text-[11px] tabular-nums", MUTED)}>{order.order_number}</p>
        </div>
      </div>

      <div className="text-right">
        <p className="whitespace-nowrap text-[13px] font-bold tabular-nums text-white">{formatPrice(order.total_amount)}</p>
        <p className={cn("text-[11px]", MUTED)}>{PAYMENTS[order.payment_method]}</p>
      </div>

      <div className="min-w-0">
        <span className={cn("relative z-10 inline-flex max-w-full items-center rounded-full", TINT[status])}>
          <select aria-label={`Statut de la commande ${order.order_number}`} value={status} disabled={locked} onChange={(e) => onStatus(order, e.target.value as OrderStatus)}
            className="h-7 max-w-full cursor-pointer appearance-none truncate rounded-full bg-transparent pl-2.5 pr-7 text-[11px] font-semibold scheme-dark outline-none focus-visible:ring-2 focus-visible:ring-green-light disabled:cursor-wait [&>option]:bg-[#141f38] [&>option]:text-white">
            {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <ChevronDown size={13} aria-hidden className="pointer-events-none absolute right-2" />
        </span>
        {step >= 0 && <span aria-hidden className="mt-1.5 flex max-w-36 gap-0.5">{STEPS.map((s, i) => <span key={s} className={cn("h-1 flex-1 rounded-full", i > step ? "bg-white/10" : late ? "bg-[#ff6b6b]" : status === "delivered" ? "bg-[#3ddc84]" : "bg-[#3987e5]")} />)}</span>}
        <p className={cn("mt-1.5 text-[11px]", late ? "font-semibold text-[#ff9d9d]" : MUTED)}>{late ? `En retard : ${duration(minutes)}` : when(at, now)}</p>
      </div>

      <div className="relative z-10 flex items-center justify-end gap-1.5 self-center">
        {next && (
          <button type="button" disabled={locked} onClick={() => onStatus(order, next.status)} aria-label={`${next.label}, commande ${order.order_number}`} title={`Passer à « ${ORDER_STATUS_LABELS[next.status]} »`}
            className={cn("inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60", status === "pending" ? "bg-green-deep text-white hover:bg-green" : "border border-white/12 bg-white/6 text-white hover:bg-white/14")}>
            {busy ? <Loader2 size={14} aria-hidden className="animate-spin" /> : status === "pending" ? <CircleCheck size={14} aria-hidden /> : <ArrowRight size={14} aria-hidden />}{next.label}
          </button>
        )}
        <a href={whatsApp(order)} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${order.customer_name} sur WhatsApp`} title="Écrire au client sur WhatsApp" className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#25D366]/14 text-[#5ff0a0] transition-colors hover:bg-[#25D366]/28"><MessageCircle size={16} aria-hidden /></a>
      </div>
    </li>
  );
}

export default function CommandesContent({ initialOrders, now, initialStatus = "", initialPeriod = "" }: { initialOrders: Order[]; now: number; initialStatus?: string; initialPeriod?: string }) {
  const [orders, setOrders] = useState(initialOrders);
  const [status, setStatus] = useState(initialStatus in GROUPS || initialStatus in ORDER_STATUS_LABELS ? initialStatus : "");
  const [payment, setPayment] = useState("");
  const [period, setPeriod] = useState(initialPeriod in PERIOD_DAYS ? initialPeriod : "all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [updating, setUpdating] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ order?: Order; error?: string } | null>(null);

  const only = (value: OrderStatus) => orders.filter((o) => o.order_status === value);
  const pending = only("pending"), delivered = only("delivered"), running = orders.filter((o) => GROUPS.encours.has(o.order_status));
  const oldest = pending.reduce((max, o) => Math.max(max, (now - Date.parse(o.created_at)) / 60_000), 0), late = oldest >= LATE_AFTER_MINUTES;
  const today = orders.filter((o) => Date.parse(o.created_at) >= startOfDay(now)).length;

  // Tout sauf le statut : les onglets comptent donc ce qu'ils vont afficher.
  const scope = useMemo(() => {
    const q = search.trim().toLowerCase(), digits = q.replace(/\s/g, "");
    const since = PERIOD_DAYS[period] ? startOfDay(now) - (PERIOD_DAYS[period] - 1) * DAY : 0;
    return orders.filter((o) => (!payment || o.payment_method === payment) && Date.parse(o.created_at) >= since &&
      (!q || o.order_number.toLowerCase().includes(q) || o.customer_name.toLowerCase().includes(q) || (o.customer_phone ?? "").replace(/\s/g, "").includes(digits)));
  }, [orders, payment, period, search, now]);
  const shown = useMemo(() => {
    const list = scope.filter((o) => matches(status, o.order_status));
    return status === "pending" ? list.reverse() : list; // À confirmer : la plus ancienne d'abord.
  }, [scope, status]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE)), current = Math.min(page, pages);
  const count = (filter: string) => scope.filter((o) => matches(filter, o.order_status)).length;
  const tabs = [
    { key: "", label: "Toutes" },
    ...Object.entries(GROUPS).filter(([key]) => key === status).map(([key, group]) => ({ key, label: group.label })),
    ...Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => ({ key, label })).filter(({ key }) => key === status || count(key) > 0),
  ];
  const isFiltered = Boolean(status || payment || search.trim()) || period !== "all";

  const apply = (set: (value: string) => void) => (value: string) => { set(value); setPage(1); };
  /** Une carte du haut montre toutes ses commandes, sans autre filtre. */
  const showOnly = (value: string) => { setStatus(value); setPayment(""); setPeriod("all"); setSearch(""); setPage(1); };
  const tileActive = (value: string) => status === value && !payment && !search.trim() && period === "all";

  async function changeStatus(order: Order, next: OrderStatus) {
    if ((next === "cancelled" || next === "returned") && !window.confirm(`Passer la commande ${order.order_number} à « ${ORDER_STATUS_LABELS[next]} » ? Ses articles seront remis en stock.`)) return;
    setUpdating(order.id);
    setNotice(null);
    const result: { error?: string } = await adminUpdateOrderStatus(order.id, next).catch(() => ({ error: "connexion impossible, réessayez." }));
    setUpdating(null);
    if (result.error) return setNotice({ error: `La commande ${order.order_number} n'a pas été modifiée : ${result.error}` });
    const updated = { ...order, order_status: next };
    setOrders((all) => all.map((o) => (o.id === order.id ? updated : o)));
    setNotice({ order: updated });
  }

  const arrow = "grid size-8 place-items-center rounded-lg text-[#dfe6f2] hover:bg-white/8 disabled:opacity-35 disabled:hover:bg-transparent";
  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5">
        <h1 className="text-xl font-extrabold tracking-tight text-white">Commandes</h1>
        <p className={cn("mt-0.5 text-xs", MUTED)}>{pending.length ? `${plural(pending.length, "commande")} à confirmer en priorité.` : orders.length ? "Toutes vos commandes sont confirmées." : "Votre première commande s'affichera ici."}</p>
      </header>

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5">
        <Tile label="Toutes" value={String(orders.length)} icon={ShoppingBag} tint="bg-[#3987e5]/22 text-[#9cc6fb]" note={today ? `${today} aujourd'hui` : "Aucune aujourd'hui"} active={tileActive("")} onClick={() => showOnly("")} />
        <Tile label="À confirmer" value={String(pending.length)} icon={late ? CircleAlert : pending.length ? Clock3 : CircleCheck} active={tileActive("pending")} onClick={() => showOnly("pending")}
          tint={late ? "bg-[#ff6b6b] text-[#2a0f15]" : pending.length ? TINT.pending : TINT.delivered} className={late ? "border-[#ff6b6b]/70 from-[#4a1f2a] to-[#2a141d]" : undefined}
          note={pending.length ? <>{late && <strong className="text-white">En retard. </strong>}La plus ancienne : {duration(oldest)}</> : "Tout est confirmé"} />
        <Tile label="En cours" value={String(running.length)} icon={Truck} tint={TINT.out_for_delivery} note={running.length ? `${formatPrice(revenue(running))} à livrer` : "Rien à livrer"} active={tileActive("encours")} onClick={() => showOnly("encours")} />
        <Tile label="Ventes livrées" value={amount(revenue(delivered))} unit="FCFA" icon={PackageCheck} tint="bg-white/18 text-white" className="border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" note={`${plural(delivered.length, "commande")} livrée${delivered.length > 1 ? "s" : ""}`} active={tileActive("delivered")} onClick={() => showOnly("delivered")} />
      </div>

      <section aria-label="Liste des commandes" className={cn("mt-2.5 overflow-hidden @6xl:mt-3.5", SURFACE)}>
        <div className="space-y-3 border-b border-white/[.07] p-3.5">
          <div className="grid grid-cols-2 gap-2 @2xl:flex">
            <label className="relative col-span-2 @2xl:flex-1">
              <span className="sr-only">Rechercher une commande</span>
              <Search size={15} aria-hidden className={cn("absolute left-3 top-1/2 -translate-y-1/2", MUTED)} />
              <input type="search" value={search} onChange={(e) => apply(setSearch)(e.target.value)} placeholder="N° de commande, client ou téléphone" className="h-9 w-full rounded-lg border border-white/10 bg-[#0b1326] pl-9 pr-3 text-xs text-white outline-none scheme-dark placeholder:text-[#8d9bb3] hover:border-white/25 focus-visible:ring-2 focus-visible:ring-green-light" />
            </label>
            <Picker label="Paiement" value={payment} onChange={apply(setPayment)} options={[["", "Tous les paiements"], ...Object.entries(PAYMENTS)]} className="@2xl:w-42" />
            <Picker label="Date" value={period} onChange={apply(setPeriod)} options={Object.entries(PERIODS)} className="@2xl:w-38" />
          </div>
          <div role="group" aria-label="Statut" className="-mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 py-0.5 [scrollbar-width:none] @2xl:flex-wrap">
            {tabs.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={key === status} onClick={() => apply(setStatus)(key)} className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors", key === status ? "bg-[#dfe6f2] text-ink" : "bg-white/6 text-[#c3cee0] hover:bg-white/12 hover:text-white")}>
                {label}<span className={cn("rounded-full px-1.5 text-[10px] font-bold tabular-nums", key === status ? "bg-ink/12" : TINT[key as OrderStatus] ?? "bg-white/10")}>{count(key)}</span>
              </button>
            ))}
          </div>
          {isFiltered && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p role="status" className={MUTED}><strong className="text-white">{plural(shown.length, "commande")}</strong>, total {formatPrice(revenue(shown))}</p>
              <button type="button" onClick={() => showOnly("")} className="inline-flex items-center gap-1 font-semibold text-[#8ab8f5] hover:underline"><X size={13} aria-hidden />Tout afficher</button>
            </div>
          )}
        </div>

        <div aria-live="polite">
          {notice && (
            <div className={cn("flex items-center gap-2.5 border-b border-white/[.07] px-3.5 py-2.5 text-xs text-white", notice.error ? "bg-[#3b1d25]" : "bg-[#12402b]")}>
              {notice.error ? <CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" /> : <CircleCheck size={16} aria-hidden className="shrink-0 text-[#5ff0a0]" />}
              <p className="min-w-0 flex-1">{notice.error ?? <>{notice.order!.order_number} : <strong>{ORDER_STATUS_LABELS[notice.order!.order_status]}</strong></>}</p>
              {notice.order && <a href={whatsApp(notice.order)} target="_blank" rel="noopener noreferrer" className="shrink-0 font-semibold text-[#5ff0a0] hover:underline">Prévenir le client</a>}
              <button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/10"><X size={14} aria-hidden /></button>
            </div>
          )}
        </div>

        {shown.length === 0 ? (
          <div className="grid justify-items-center gap-1.5 px-4 py-14 text-center">
            <span className={cn("mb-1 grid size-11 place-items-center rounded-xl bg-white/7", MUTED)}><ShoppingBag size={20} aria-hidden /></span>
            <p className="text-sm font-semibold text-white">Aucune commande ici</p>
            <p className={cn("text-xs", MUTED)}>{isFiltered ? "Essayez un autre statut, une autre date ou « Tout afficher »." : "Votre première commande s'affichera ici."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[.06]">
            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((o) => <OrderRow key={o.id} order={o} now={now} busy={updating === o.id} locked={updating !== null} onStatus={changeStatus} />)}
          </ul>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between border-t border-white/[.07] px-3.5 py-2.5 text-xs">
            <p className={MUTED}>{(current - 1) * PAGE_SIZE + 1} à {Math.min(current * PAGE_SIZE, shown.length)} sur {shown.length}</p>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Page précédente" className={arrow} disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16} aria-hidden /></button>
              <span className="px-1.5 font-semibold tabular-nums text-white">{current} / {pages}</span>
              <button type="button" aria-label="Page suivante" className={arrow} disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={16} aria-hidden /></button>
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}
