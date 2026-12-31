"use client";

import { useState } from "react";
import { Banknote, CalendarRange, ChartLine, CircleAlert, Clock3, Crown, Download, HeartHandshake, MapPin, PackageCheck, PhoneCall, ShoppingBag, ShoppingBasket, TrendingDown, TrendingUp, Truck, Users, type LucideIcon } from "lucide-react";
import { Card, ChartCard } from "@/components/admin/dashboard/cards";
import { BLUE, DataTable, GabonMap, GREEN as TEAL, Legend, ORANGE, OrdersLine } from "@/components/admin/dashboard/charts";
import { amount, BUTTON, Figure, Glow, MUTED, QUIET, SURFACE } from "@/components/admin/dashboard/ui";
import { duration } from "@/lib/admin/dashboard";
import { toCsv } from "@/lib/admin/payments";
import { slotName, WEEK, type Advice, type ReportKey, type Reports } from "@/lib/admin/reports";
import { cn, formatPrice } from "@/lib/utils";
import { PAYMENTS } from "../commandes/shared";
import { CategoryMap, HeatMap, MonthRing, Podium, Trend } from "./visuals";

const PERIODS: Record<ReportKey, { tab: string; now: string; before: string; versus: string }> = {
  month: { tab: "30 jours", now: "Ces 30 jours", before: "Les 30 d'avant", versus: "face aux 30 jours d'avant" },
  quarter: { tab: "3 mois", now: "Ces 3 mois", before: "Les 3 d'avant", versus: "face aux 3 mois d'avant" },
  year: { tab: "12 mois", now: "Ces 12 mois", before: "L'année d'avant", versus: "face à l'année d'avant" },
};
const ADVICE: Record<Advice["icon"], { icon: LucideIcon; tint: string; glow: string }> = {
  clock: { icon: Clock3, tint: "bg-[#a78bfa]/22 text-[#cdbdff]", glow: "from-[#a78bfa]/16" },
  product: { icon: Crown, tint: "bg-[#ffc94d]/20 text-[#ffdc85]", glow: "from-[#ffc94d]/14" },
  city: { icon: MapPin, tint: "bg-[#22b8cf]/20 text-[#8be3f0]", glow: "from-[#22b8cf]/14" },
  up: { icon: TrendingUp, tint: "bg-[#3ddc84]/18 text-[#6ff0a8]", glow: "from-[#3ddc84]/14" },
  down: { icon: TrendingDown, tint: "bg-[#ff9b70]/20 text-[#ffc0a3]", glow: "from-[#ff9b70]/14" },
  cancel: { icon: PhoneCall, tint: "bg-[#ff6b6b]/20 text-[#ffb0b0]", glow: "from-[#ff6b6b]/16" },
  loyal: { icon: HeartHandshake, tint: "bg-[#f472b6]/20 text-[#ffb3da]", glow: "from-[#f472b6]/14" },
};
const METHOD_COLOR = { cash_on_delivery: BLUE, airtel_money: ORANGE, moov_money: TEAL };
const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

function Stat({ label, value, unit, icon: Icon, tint, note, trend }: { label: string; value: string; unit?: string; icon: LucideIcon; tint: string; note: string; trend?: [number, number] }) {
  return (
    <div className={cn("flex min-h-28 min-w-0 flex-col gap-1.5 p-3.5 @2xl:col-span-3", SURFACE)}>
      <span className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-[#dfe6f2]">{label}</span><span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", tint)}><Icon size={15} aria-hidden /></span></span>
      <Figure value={value} unit={unit} />
      <span className="mt-auto flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[#c3cee0]">{note}{trend && <Trend now={trend[0]} before={trend[1]} />}</span>
    </div>
  );
}

/** Une barre partagée, et la valeur de chaque part écrite dessous. */
function Split({ label, parts }: { label: string; parts: { name: string; value: number; show: string; color: string }[] }) {
  const whole = parts.reduce((t, p) => t + p.value, 0);
  return (
    <>
      <div role="img" aria-label={`${label} : ${parts.map((p) => `${p.name} ${share(p.value, whole)} %`).join(", ")}`} className="flex h-9 gap-0.5 overflow-hidden rounded-lg bg-white/5">
        {parts.filter((p) => p.value > 0).map((p) => <span key={p.name} title={`${p.name} : ${p.show}`} className="min-w-1.5 transition-[flex-grow] duration-500" style={{ flexGrow: p.value, flexBasis: 0, background: p.color }} />)}
      </div>
      <ul className="mt-4 space-y-3">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-2.5 text-xs"><span aria-hidden className="size-2.5 shrink-0 rounded-xs" style={{ background: p.color }} /><span className="min-w-0 flex-1 truncate">{p.name}</span><span className={cn("tabular-nums", MUTED)}>{share(p.value, whole)} %</span><strong className="min-w-12 text-right tabular-nums text-white">{p.show}</strong></li>
        ))}
      </ul>
    </>
  );
}

export default function ReportView({ data }: { data: Reports }) {
  const [key, setKey] = useState<ReportKey>("month");
  const r = data.periods[key], words = PERIODS[key], closed = r.outcome.delivered + r.outcome.cancelled + r.outcome.returned;
  const bigCity = r.cities[0]?.sales ?? 1;

  const download = () => {
    const csv = toCsv([
      ["Rapport Odm's Shopping", words.tab, r.range], [],
      ["Période", "Ventes (FCFA)", words.before], ...r.series.map((s) => [s.full, s.sales, s.previous]), ["Total", r.sales, ""], [],
      ["Produit", "Ventes (FCFA)", "Quantité"], ...r.products.map((p) => [p.name, p.sales, p.quantity]), [],
      ["Rayon", "Ventes (FCFA)"], ...r.categories.map((c) => [c.name, c.sales]), [],
      ["Ville", "Ventes (FCFA)", "Commandes"], ...r.cities.map((c) => [c.name, c.sales, c.orders]),
    ]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })), link = document.createElement("a");
    link.href = url; link.download = `rapport-${new Date(data.now).toISOString().slice(0, 10)}.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-extrabold tracking-tight text-white">Rapports & Statistiques</h1><p className={cn("mt-0.5 flex items-center gap-1.5 text-xs", MUTED)}><CalendarRange size={13} aria-hidden />{r.range}</p></div>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Période" className="flex rounded-lg border border-white/10 bg-[#0b1326] p-0.5">
            {(Object.keys(PERIODS) as ReportKey[]).map((k) => <button key={k} type="button" aria-pressed={k === key} onClick={() => setKey(k)} className={cn("h-8 rounded-md px-3 text-xs font-semibold transition-colors", k === key ? "bg-[#dfe6f2] text-ink" : "text-[#c3cee0] hover:text-white")}>{PERIODS[k].tab}</button>)}
          </div>
          <button type="button" onClick={download} aria-label="Télécharger ce rapport, pour Excel" title="Télécharger ce rapport, pour Excel" className={cn(BUTTON, QUIET, "size-9 px-0")}><Download size={15} aria-hidden /></button>
        </div>
      </header>
      {!data.complete && <p role="alert" className="mb-3 flex items-center gap-2.5 rounded-xl border border-[#ff6b6b]/45 bg-[#3b1d25] px-3.5 py-3 text-xs text-white"><CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" />Une partie des ventes n&apos;a pas pu être lue : ces chiffres sont incomplets. Rechargez la page.</p>}

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-12 @6xl:gap-3.5">
        <section aria-label="Ventes" className="relative isolate col-span-2 flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-linear-to-br from-[#17294f] via-[#101c36] to-[#0c1528] p-4 shadow-lg shadow-black/25 @2xl:col-span-8 @6xl:p-5">
          <span aria-hidden className="absolute -left-20 -top-32 -z-10 size-80 rounded-full bg-[#3987e5]/25 blur-3xl" />
          <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="flex items-center gap-2 text-xs font-medium text-[#dfe6f2]"><ChartLine size={15} aria-hidden className="text-[#7fb6f5]" />Ventes</h2>
              <p className="mt-2 whitespace-nowrap text-4xl font-black leading-none tracking-tight text-white @6xl:text-5xl">{amount(r.sales)}<span className="ml-1.5 text-base font-semibold opacity-70">FCFA</span></p>
              <p className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#c3cee0]"><Trend now={r.sales} before={r.previousSales} />{r.previousSales ? words.versus : "Trop tôt pour comparer"}</p>
            </div>
            {r.best && <div className="rounded-xl border border-white/10 bg-white/6 px-3.5 py-2.5 text-right"><p className={cn("text-[11px]", MUTED)}>Record : {r.best.label}</p><p className="mt-0.5 text-lg font-extrabold tabular-nums text-white">{formatPrice(r.best.sales)}</p></div>}
          </div>
          <OrdersLine key={key} money series={r.series} current={words.now} previous={words.before} className="min-h-56" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><Legend line items={[[BLUE, words.now], [ORANGE, words.before]]} /><p className={cn("text-[11px]", MUTED)}>Hors annulations et retours</p></div>
        </section>
        <Card title="Le mois en cours" className="@2xl:col-span-4"><MonthRing pace={data.pace} /></Card>

        <Stat label="Commandes" value={r.orders.toLocaleString("fr-FR")} icon={ShoppingBag} tint="bg-[#3987e5]/22 text-[#9cc6fb]" note="vendues" trend={[r.orders, r.previousOrders]} />
        <Stat label="Panier moyen" value={amount(r.basket)} unit="FCFA" icon={ShoppingBasket} tint="bg-[#ffb35c]/18 text-[#ffc98a]" note="par commande" trend={[r.basket, r.previousBasket]} />
        <Stat label="Clients" value={r.customers.toLocaleString("fr-FR")} icon={Users} tint="bg-[#a78bfa]/20 text-[#cdbdff]" note={`${share(r.returning, r.customers)} % déjà venus`} trend={[r.customers, r.previousCustomers]} />
        <Stat label="Livraison réussie" value={closed ? `${share(r.outcome.delivered, closed)} %` : "–"} icon={PackageCheck} tint="bg-[#3ddc84]/16 text-[#6ff0a8]" note={r.deliveryHours != null ? `en ${duration(r.deliveryHours * 60)} en général` : closed ? `${r.outcome.delivered} sur ${closed}` : "Aucune terminée"} />

        {r.advice.length > 0 && (
          <section aria-labelledby="advice" className="col-span-2 @2xl:col-span-12">
            <h2 id="advice" className="mb-2 mt-1 text-[13px] font-semibold text-white">Ce que disent vos chiffres</h2>
            <ul className="grid gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-4 @6xl:gap-3.5">
              {r.advice.map((a) => { const { icon: Icon, tint, glow } = ADVICE[a.icon]; return (
                <li key={a.icon} className={cn("flex gap-3 rounded-xl border border-white/8 bg-[#101a2e] bg-linear-to-br to-transparent p-3.5", glow)}>
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tint)}><Icon size={19} aria-hidden /></span>
                  <div className="min-w-0"><p className="text-[13px] font-bold leading-snug text-white first-letter:uppercase">{a.title}</p><p className="mt-1 text-xs leading-relaxed text-[#c3cee0]">{a.detail}</p></div>
                </li>
              ); })}
            </ul>
          </section>
        )}

        {r.orders === 0 ? (
          <div className={cn("col-span-2 grid justify-items-center gap-2 px-4 py-16 text-center @2xl:col-span-12", SURFACE)}><ChartLine size={30} aria-hidden className="text-[#7fb6f5]" /><p className="text-sm font-semibold text-white">Pas encore de vente sur cette période</p><p className={cn("text-xs", MUTED)}>Le podium, les rayons et les heures s&apos;afficheront à la première commande.</p></div>
        ) : <>
          <Card title="Vos meilleurs articles" className="@2xl:col-span-12 @5xl:col-span-7"><Podium products={r.products} /></Card>
          <ChartCard title="Les rayons qui rapportent" className="@2xl:col-span-12 @5xl:col-span-5" chart={<CategoryMap rows={r.categories} />}
            table={<DataTable caption="Ventes par rayon, en FCFA" head={["Rayon", words.now, words.before]} rows={r.categories.map((c) => [c.name, c.sales.toLocaleString("fr-FR"), c.before.toLocaleString("fr-FR")])} />} />

          <ChartCard title="Quand vos clients commandent" className="@2xl:col-span-7" chart={<HeatMap key={key} heat={r.heat} />}
            table={<DataTable caption="Commandes par tranche de deux heures" head={["Heure", ...WEEK.map((d) => d.slice(0, 3))]} rows={r.heat[0].map((_, h) => [slotName(h), ...r.heat.map((row) => row[h])])} />} />
          <ChartCard title="Où partent vos colis" className="@2xl:col-span-5"
            chart={<div className="grid flex-1 content-center gap-4"><GabonMap cities={r.cities} />
              <ul className="space-y-2.5">{r.cities.slice(0, 4).map((c) => <li key={c.name}><span className="flex justify-between gap-3 text-xs"><span className="truncate text-white">{c.name}<span className={cn("ml-1.5", MUTED)}>{c.orders} commande{c.orders > 1 ? "s" : ""}</span></span><strong className="shrink-0 tabular-nums text-white">{amount(c.sales)}</strong></span><span aria-hidden className="mt-1 block h-1.5 rounded-full bg-white/8"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, (c.sales / bigCity) * 100)}%`, background: BLUE }} /></span></li>)}</ul>
              {r.elsewhere > 0 && <p className={cn("text-[11px]", MUTED)}>Hors carte : {r.elsewhere} commande{r.elsewhere > 1 ? "s" : ""}</p>}</div>}
            table={<DataTable caption="Ventes par ville" head={["Ville", "Commandes", "FCFA"]} rows={r.cities.map((c) => [c.name, c.orders, c.sales.toLocaleString("fr-FR")])} />} />

          <Card title="Vos clients" className="@2xl:col-span-4" action={<Users size={15} aria-hidden className="text-[#cdbdff]" />}><Split label="Clients" parts={[{ name: "Déjà venus", value: r.returning, show: String(r.returning), color: BLUE }, { name: "Première commande", value: r.customers - r.returning, show: String(r.customers - r.returning), color: ORANGE }]} /></Card>
          <Card title="Moyens de paiement" className="@2xl:col-span-4" action={<Banknote size={15} aria-hidden className="text-[#6ff0a8]" />}><Split label="Ventes par moyen de paiement" parts={r.methods.map((m) => ({ name: PAYMENTS[m.id], value: m.sales, show: amount(m.sales), color: METHOD_COLOR[m.id] }))} /></Card>
          <Card title="Ce que deviennent les commandes" className="@2xl:col-span-4" action={<Truck size={15} aria-hidden className="text-[#ffc0a3]" />}><Split label="Commandes" parts={[{ name: "Livrées", value: r.outcome.delivered, show: String(r.outcome.delivered), color: "#1fa95b" }, { name: "En cours", value: r.outcome.running, show: String(r.outcome.running), color: "#64748b" }, { name: "Annulées", value: r.outcome.cancelled, show: String(r.outcome.cancelled), color: "#e05252" }, { name: "Retournées", value: r.outcome.returned, show: String(r.outcome.returned), color: "#d99a1c" }]} /></Card>
        </>}
      </div>
    </div>
  );
}
