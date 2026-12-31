"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowRight, ArrowUp, ChartNoAxesColumn, CircleAlert, CircleCheck, Clock3, Download, Info, Maximize2, Minimize2, Package, PackageCheck, ShoppingBag, Table2, Target, TriangleAlert,
} from "lucide-react";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { adminSetDailyGoal } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import { clock, duration, LATE_AFTER_MINUTES, shortDate, type DashboardData, type PeriodData, type PeriodKey, type Priority } from "@/lib/admin/dashboard";
import { BLUE, DataTable, GabonMap, HourBars, Legend, METHOD_LEGEND, ORANGE, OrdersLine, Sparkline } from "./charts";

const PERIODS: Record<PeriodKey, { tab: string; of: string; versus: string; current: string; previous: string }> = {
  today: { tab: "Aujourd'hui", of: "du jour", versus: "face à hier, même heure", current: "Aujourd'hui", previous: "Hier" },
  week: { tab: "7 jours", of: "sur 7 jours", versus: "face aux 7 jours d'avant", current: "Ces 7 jours", previous: "Les 7 d'avant" },
  month: { tab: "30 jours", of: "sur 30 jours", versus: "face aux 30 jours d'avant", current: "Ces 30 jours", previous: "Les 30 d'avant" },
};
/** La liste des commandes que compte une carte : mêmes statuts, même période. */
const ordersHref = (status: string, period?: PeriodKey) => `/admin/commandes?statut=${status}${period ? `&periode=${period}` : ""}`;
const CLICKABLE = "transition hover:-translate-y-0.5 hover:border-white/25 hover:brightness-110";
const REFRESH_MS = 60_000;
const MUTED = "text-[#a9b6cc]";

const amount = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: value >= 10_000_000 ? 1 : 2 })} M` : Math.round(value).toLocaleString("fr-FR");
const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

const SURFACE = "rounded-xl border border-white/[.07] bg-linear-to-b from-[#141f38] to-[#0e172a] shadow-lg shadow-black/25";

function Card({ title, action, className, children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("col-span-2 flex min-w-0 flex-col p-3.5", SURFACE, className)}>
      <div className="mb-2.5 flex min-h-6 items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-[#dfe6f2]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Figure({ value, unit }: { value: string; unit?: string }) {
  return (
    <p className="whitespace-nowrap text-[26px] font-extrabold leading-none tracking-tight text-white @6xl:text-[32px]">
      {value}{unit && <span className="ml-1 text-[.45em] font-semibold tracking-normal opacity-75">{unit}</span>}
    </p>
  );
}

function Change({ now, before, versus }: { now: number; before: number; versus: string }) {
  const value = change(now, before);
  if (value === null) return <>{now > 0 ? "Rien à comparer avant" : "Pas encore de vente"}</>;
  const Icon = value < 0 ? ArrowDown : ArrowUp;
  if (value === 0) return <>Stable {versus}</>;
  return <><span className="whitespace-nowrap font-bold text-white"><Icon size={13} aria-hidden className={cn("-mt-0.5 mr-0.5 inline", value < 0 ? "text-[#ff8f8f]" : "text-[#5ff0a0]")} /><span className="sr-only">{value < 0 ? "Baisse de " : "Hausse de "}</span>{Math.abs(value)} %</span> {versus}</>;
}

/** Petite carte de tête : un intitulé, un chiffre, une ligne d'explication. */
function Tile({ label, value, unit, note, icon: Icon, tint, href, className }: {
  label: string; value: string; unit?: string; note: ReactNode; icon: typeof Info; tint: string; href: string; className?: string;
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#c3cee0]">{label}</span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", tint)}><Icon size={15} aria-hidden /></span>
      </span>
      <Figure value={value} unit={unit} />
      <span className={cn("mt-auto block text-[11px] leading-snug", MUTED)}>{note}</span>
    </>
  );
  return <Link href={href} title="Voir ces commandes" className={cn("@2xl:col-span-3 flex min-h-28 min-w-0 flex-col gap-1.5 p-3.5", SURFACE, CLICKABLE, className)}>{body}</Link>;
}

/** Carte à deux vues : le graphique, ou les mêmes chiffres en tableau. */
function ChartCard({ title, header, chart, table, className }: { title: string; header?: ReactNode; chart: ReactNode; table: ReactNode; className?: string }) {
  const [asTable, setAsTable] = useState(false);
  const Icon = asTable ? ChartNoAxesColumn : Table2;
  const label = asTable ? "Voir le graphique" : "Voir les chiffres";
  return (
    <Card title={title} className={className} action={
      <button type="button" onClick={() => setAsTable(!asTable)} aria-label={`${title} : ${label.toLowerCase()}`} title={label} className={cn("-m-1.5 grid size-8 place-items-center rounded-lg hover:bg-white/8 hover:text-white", MUTED)}>
        <Icon size={16} aria-hidden />
      </button>
    }>
      {header}
      {asTable ? table : chart}
    </Card>
  );
}

function SalesTile({ goal, period, suggested, label, versus, trend, href }: { goal: number | null; period: PeriodData; suggested: number; label: string; versus: string; trend: number[]; href: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const close = () => { setEditing(false); setError(""); };

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = Number(String(new FormData(e.currentTarget).get("goal")).replace(/\s/g, "") || 0);
    startSaving(async () => {
      const result = await adminSetDailyGoal(value).catch(() => ({ error: "Connexion impossible. Réessayez." }));
      setError(result.error ?? "");
      if (!result.error) { close(); router.refresh(); }
    });
  };

  const shell = "relative isolate @2xl:col-span-3 flex min-h-28 min-w-0 flex-col gap-1.5 overflow-hidden rounded-xl border border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340] p-3.5 shadow-lg shadow-black/25";
  if (editing) return (
    <form onSubmit={save} onKeyDown={(e) => e.key === "Escape" && close()} className={shell}>
      <label htmlFor="goal" className="text-xs font-medium text-white">Objectif par jour, en FCFA</label>
      <div className="flex gap-1.5">
        <input id="goal" name="goal" inputMode="numeric" autoFocus defaultValue={goal ?? (suggested || "")} aria-describedby="goal-help" className="h-9 w-full min-w-0 rounded-lg bg-black/35 px-2.5 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-white" />
        <button disabled={saving} className="h-9 shrink-0 rounded-lg bg-white px-2.5 text-sm font-semibold text-ink disabled:opacity-60">{saving ? "…" : "Valider"}</button>
      </div>
      <p id="goal-help" role={error ? "alert" : undefined} className="mt-auto text-[11px] leading-snug text-white">{error || "0 pour le retirer, Échap pour annuler."}</p>
    </form>
  );

  const target = (goal ?? 0) * period.goalDays, percent = target ? Math.round((period.sales / target) * 100) : 0;
  return (
    <div className={cn(shell, CLICKABLE)}>
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 opacity-60"><Sparkline values={trend} /></div>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-medium text-white"><Link href={href} title="Voir ces commandes" className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-white">{label}</Link></h2>
        {goal ? (
          <button type="button" onClick={() => setEditing(true)} aria-label={`Modifier l'objectif : ${percent} % de ${amount(target)} FCFA`} title={`Objectif : ${amount(target)} FCFA`} className="relative z-10 -m-1 grid size-9 shrink-0 place-items-center rounded-full">
            <svg viewBox="0 0 40 40" aria-hidden className="col-start-1 row-start-1 size-9 -rotate-90" fill="none" strokeWidth="4">
              <circle cx="20" cy="20" r="17" stroke="#fff" strokeOpacity=".22" />
              {percent > 0 && <circle cx="20" cy="20" r="17" stroke="#fff" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.min(100, percent)} 100`} />}
            </svg>
            <span className="col-start-1 row-start-1 text-[10px] font-bold text-white">{percent > 999 ? "999+" : percent < 100 ? `${percent}%` : percent}</span>
          </button>
        ) : (
          <button type="button" onClick={() => setEditing(true)} aria-label="Fixer un objectif par jour" title="Fixer un objectif par jour" className="relative z-10 grid size-7 shrink-0 place-items-center rounded-lg bg-white/18 text-white hover:bg-white/30"><Target size={15} aria-hidden /></button>
        )}
      </div>
      <Figure value={amount(period.sales)} unit="FCFA" />
      <p className="mt-auto text-[11px] leading-snug text-white">
        {goal ? <span role="meter" aria-label="Objectif de ventes" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percent)} aria-valuetext={`${percent} %`}>{percent >= 100 ? "Objectif atteint : " : `${percent} % de `}{amount(target)} FCFA</span> : <Change now={period.sales} before={period.previousSales} versus={versus} />}
      </p>
    </div>
  );
}

const LEVEL: Record<Priority["level"], { icon: typeof Info; color: string; label: string }> = {
  critical: { icon: CircleAlert, color: "text-[#ff7b7b]", label: "Urgent" },
  warning: { icon: TriangleAlert, color: "text-[#ffb35c]", label: "À faire" },
  info: { icon: Info, color: "text-[#8ab8f5]", label: "À lire" },
};

/** Une phrase qui dit l'essentiel de la période. */
function summary(p: PeriodData, key: PeriodKey): string {
  if (!p.orders) return key === "today" ? "Aucune commande pour le moment aujourd'hui." : "Aucune commande sur cette période.";
  const parts = [`${p.orders} commande${p.orders > 1 ? "s" : ""}, ${formatPrice(Math.round(p.basket))} en moyenne.`];
  // Une tendance ne se lit que sur assez de commandes, et seulement s'il y a un vrai premier.
  const slots = p.hours.map((h) => ({ label: h.label, orders: h.cash + h.airtel + h.moov })).sort((a, b) => b.orders - a.orders);
  const [city, second] = p.cities;
  if (p.orders >= 15 && slots[0].orders > slots[1].orders) parts.push(`Heure forte : entre ${slots[0].label.replace(" – ", " et ")}.`);
  if (p.orders >= 15 && city && city.orders > (second?.orders ?? 0)) parts.push(`${city.name} arrive en tête des villes.`);
  return parts.join(" ");
}

function exportCsv(p: PeriodData, label: string) {
  const rows: (string | number)[][] = [
    ["Tableau de bord", label], ["Ventes (FCFA)", p.sales], ["Commandes", p.orders], ["Panier moyen (FCFA)", Math.round(p.basket)],
    ["Livrées", p.delivered], ["Annulées ou retournées", p.cancelled], ["Nouveaux clients", p.newCustomers], [],
    ["Période", "Commandes", "Ventes (FCFA)", "Commandes, période d'avant"], ...p.series.map((s) => [s.full, s.orders ?? "", s.sales, s.previous]), [],
    ["Produit", "Quantité", "Ventes (FCFA)"], ...p.products.map((r) => [r.name, r.quantity, r.sales]), [],
    ["Ville", "Commandes"], ...p.cities.map((c) => [c.name, c.orders]),
  ];
  // Un nom qui commence par = + - @ serait lu comme une formule par Excel.
  const cell = (c: string | number) => `"${String(c).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `odms-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Dashboard({ data }: { data: DashboardData }) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState<PeriodKey>("today");
  const [ranking, setRanking] = useState<"products" | "categories">("products");
  const [time, setTime] = useState(data.now);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const tick = setInterval(() => setTime(Date.now()), 1000);
    const refresh = setInterval(() => { if (!document.hidden) router.refresh(); }, REFRESH_MS);
    const onFull = () => setFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onFull);
    return () => { clearInterval(tick); clearInterval(refresh); document.removeEventListener("fullscreenchange", onFull); };
  }, [router]);

  const p = data.periods[key], words = PERIODS[key];
  // Dans une journée, les commandes s'additionnent : la courbe finit sur le total affiché.
  const series = key !== "today" ? p.series : p.series.map((point, i) => {
    const until = p.series.slice(0, i + 1);
    return { ...point, full: `Depuis minuit, jusqu'à ${i + 1} h`, orders: point.orders === null ? null : until.reduce((t, s) => t + (s.orders ?? 0), 0), previous: until.reduce((t, s) => t + s.previous, 0) };
  });
  const late = data.oldestMinutes >= LATE_AFTER_MINUTES;
  const suggested = Math.ceil((data.periods.month.sales / 30) * 1.2 / 5000) * 5000;
  const openOrders = data.pipeline.reduce((total, step) => total + step.count, 0);
  const pipelineMax = Math.max(1, ...data.pipeline.map((step) => step.count));
  const topSales = Math.max(1, ...p[ranking].map((row) => row.sales));
  const trend = p.series.filter((s) => s.orders !== null).reduce<number[]>((all, s) => [...all, s.sales + (key === "today" ? all.at(-1) ?? 0 : 0)], []);
  const tool = "grid size-9 place-items-center rounded-lg border border-white/[.07] bg-[#141f38] text-[#dfe6f2] hover:bg-[#1f2d4d]";
  const all = "text-xs font-semibold text-[#8ab8f5] hover:underline";
  const facts: [string, string][] = [
    ["Articles en vente", String(data.online)], ["Épuisés", String(data.soldOut)], ["Bientôt épuisés", String(data.lowStock)],
    ["Nouveaux clients", String(p.newCustomers)], ["Délai de confirmation", data.medianMinutes === null ? "–" : duration(data.medianMinutes)], ["Base de données", `${data.latency} ms`],
  ];

  return (
    <div ref={root} className="@container relative isolate text-[#dfe6f2] fullscreen:overflow-y-auto fullscreen:bg-[#060B18] fullscreen:p-6">
      <div aria-hidden className="pointer-events-none absolute -inset-x-4 -top-4 -z-10 h-80 bg-[radial-gradient(60%_100%_at_15%_0%,rgb(22_163_74/.16),transparent),radial-gradient(55%_100%_at_90%_0%,rgb(57_135_229/.16),transparent)]" />
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight text-white">Tableau de bord</h1>
          <p className={cn("mt-0.5 max-w-[60ch] text-xs", MUTED)}>{summary(p, key)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <div role="group" aria-label="Période" className="flex rounded-lg border border-white/[.07] bg-[#141f38] p-0.5">
            {(Object.keys(PERIODS) as PeriodKey[]).map((k) => (
              <button key={k} type="button" aria-pressed={k === key} onClick={() => setKey(k)} className={cn("h-8 rounded-md px-2.5 text-xs font-semibold transition-colors", k === key ? "bg-[#dfe6f2] text-ink" : "text-[#a9b6cc] hover:text-white")}>{PERIODS[k].tab}</button>
            ))}
          </div>
          <button type="button" className={tool} aria-label="Télécharger le rapport" title="Télécharger le rapport" onClick={() => exportCsv(p, words.tab)}><Download size={16} aria-hidden /></button>
          <button type="button" className={cn(tool, "hidden md:grid")} aria-label={full ? "Quitter le plein écran" : "Plein écran"} title={full ? "Quitter le plein écran" : "Plein écran"}
            onClick={() => (full ? document.exitFullscreen() : root.current?.requestFullscreen())}>{full ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}</button>
        </div>
      </header>

      {!data.complete && <p role="alert" className="mb-3 flex items-center gap-2 rounded-xl bg-[#3b1d25] px-3.5 py-2.5 text-xs text-white"><CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" />Une partie des données n&apos;a pas pu être lue : certains chiffres sont peut-être incomplets.</p>}

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-12 @6xl:gap-3.5">
        <SalesTile key={key} goal={data.dailyGoal} period={p} suggested={suggested} label={`Ventes ${words.of}`} versus={words.versus} trend={trend} href={ordersHref("ventes", key)} />
        <Tile label="Commandes" href={ordersHref("ventes", key)} value={String(p.orders)} icon={ShoppingBag} tint="bg-[#3987e5]/22 text-[#9cc6fb]" note={<Change now={p.orders} before={p.previousOrders} versus={words.versus} />} />
        <Tile label="À confirmer" value={String(data.toConfirm)} icon={late ? CircleAlert : data.toConfirm ? Clock3 : CircleCheck} href={ordersHref("pending")}
          tint={late ? "bg-[#ff6b6b] text-[#2a0f15]" : data.toConfirm ? "bg-[#ffb35c]/20 text-[#ffc98a]" : "bg-[#3ddc84]/18 text-[#6ff0a8]"}
          className={late ? "border-[#ff6b6b]/70 from-[#4a1f2a] to-[#2a141d]" : undefined}
          note={data.toConfirm ? <>{late && <strong className="text-white">En retard. </strong>}La plus ancienne : {duration(data.oldestMinutes)}</> : "Tout est confirmé"} />
        <Tile label="Livrées" href={ordersHref("delivered", key)} value={String(p.delivered)} icon={PackageCheck} tint="bg-[#199e70]/28 text-[#7ce8c0]" note={p.cancelled ? `${p.cancelled} annulée${p.cancelled > 1 ? "s" : ""} ou retournée${p.cancelled > 1 ? "s" : ""}` : "Aucune annulation"} />

        <ChartCard title={`Commandes ${words.of}`} className="@2xl:col-span-7"
          header={<div className="mb-4"><Legend line items={[[BLUE, words.current], [ORANGE, words.previous]]} /></div>}
          chart={<OrdersLine key={key} series={series} current={words.current} previous={words.previous} />}
          table={<DataTable caption="Commandes par période" head={["Période", words.current, words.previous]} rows={series.map((s) => [s.full, s.orders ?? "–", s.previous])} />} />

        <Card title="Vos priorités" className="@2xl:col-span-5" action={data.priorities.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white/10 px-1.5 text-[11px] font-bold text-white">{data.priorities.length}</span>}>
          {data.priorities.length === 0 ? (
            <div className="grid flex-1 place-content-center justify-items-center gap-1 py-5 text-center"><CircleCheck size={28} aria-hidden className="text-[#3ddc84]" /><p className="text-sm font-semibold text-white">Rien ne vous attend</p><p className={cn("text-xs", MUTED)}>Commandes, stocks et messages sont à jour.</p></div>
          ) : (
            <ol className="-mx-1.5 space-y-0.5">
              {data.priorities.map((item) => {
                const { icon: Icon, color, label } = LEVEL[item.level];
                return (
                  <li key={item.id}><Link href={item.href} className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-white/6">
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/7"><Icon size={15} aria-label={label} className={color} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-snug text-white">{item.title}</span><span className={cn("block text-[11px] leading-snug", MUTED)}>{item.detail}</span></span>
                    <ArrowRight size={14} aria-hidden className={cn("shrink-0 transition-transform group-hover:translate-x-0.5", MUTED)} />
                  </Link></li>
                );
              })}
            </ol>
          )}
        </Card>

        <ChartCard title="Commandes par ville" className="@2xl:col-span-4"
          chart={<><GabonMap cities={p.cities} />{(p.cities.length === 0 || p.elsewhere > 0) && <p className={cn("mt-1.5 text-center text-[11px]", MUTED)}>{p.cities.length === 0 ? "Les villes s'allument à la première commande." : `Hors carte : ${p.elsewhere} commande${p.elsewhere > 1 ? "s" : ""}`}</p>}</>}
          table={<DataTable caption="Commandes par ville" head={["Ville", "Commandes"]} rows={[...p.cities.map((c) => [c.name, c.orders]), ...(p.elsewhere ? [["Autres villes", p.elsewhere]] : [])]} />} />

        <ChartCard title="Heures et paiements" className="@2xl:col-span-4"
          header={<div className="mb-4"><Legend items={METHOD_LEGEND} /></div>}
          chart={<HourBars key={key} hours={p.hours} />}
          table={<DataTable caption="Commandes par heure et par paiement" head={["Heure", "Espèces", "Airtel", "Moov"]} rows={p.hours.map((h) => [h.label, h.cash, h.airtel, h.moov])} />} />

        <Card title="Top ventes" className="@2xl:col-span-4" action={
          <div role="group" aria-label="Classer par" className="-mr-1 flex text-[11px] font-semibold">
            {([["products", "Produits"], ["categories", "Rayons"]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={ranking === value} onClick={() => setRanking(value)} className={cn("h-7 rounded-md px-2", ranking === value ? "bg-white/10 text-white" : "text-[#a9b6cc] hover:text-white")}>{label}</button>
            ))}
          </div>
        }>
          {p[ranking].length === 0 ? <p className={cn("grid flex-1 place-content-center py-6 text-center text-xs", MUTED)}>Pas encore de vente sur cette période.</p> : (
            <>
              <ol className="space-y-2.5">
                {p[ranking].map((row) => (
                  <li key={row.name} title={`${row.name} : ${row.quantity} vendu${row.quantity > 1 ? "s" : ""}`}>
                    <span className="flex items-baseline justify-between gap-3 text-xs"><span className="min-w-0 truncate">{row.name}</span><span className="shrink-0 font-bold tabular-nums text-white">{amount(row.sales)}</span></span>
                    <span aria-hidden className="mt-1 block h-1 rounded-r-full" style={{ width: `${Math.max(2, (row.sales / topSales) * 100)}%`, background: BLUE }} />
                  </li>
                ))}
              </ol>
              <p className={cn("mt-auto pt-2.5 text-[11px]", MUTED)}>En FCFA, hors livraison</p>
            </>
          )}
        </Card>

        <Card title="Dernières commandes" className="@2xl:col-span-6" action={<Link href="/admin/commandes" className={all}>Tout voir</Link>}>
          {data.recent.length === 0 ? <p className={cn("grid flex-1 place-content-center py-6 text-xs", MUTED)}>La première commande s&apos;affichera ici.</p> : (
            <ul className="-mx-1.5 divide-y divide-white/[.06]">
              {data.recent.slice(0, 5).map((o) => (
                <li key={o.id}><Link href={`/admin/commandes/${o.id}`} className="flex items-center justify-between gap-3 rounded-lg px-1.5 py-1.5 hover:bg-white/6">
                  <span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-white">{o.customer}</span><span className={cn("block truncate text-[11px]", MUTED)}>{o.city}, {shortDate(o.at) === shortDate(time) ? clock(o.at) : shortDate(o.at)}</span></span>
                  <span className="shrink-0 text-right"><span className="block text-[13px] font-bold tabular-nums text-white">{amount(o.total)} FCFA</span><span className={cn("block text-[11px]", MUTED)}>{ORDER_STATUS_LABELS[o.status]}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="En cours" className="@2xl:col-span-3" action={<span className="text-lg font-extrabold leading-none text-white">{openOrders}</span>}>
          <ul className="flex flex-1 flex-col justify-between gap-2">
            {data.pipeline.map(({ status, count }) => (
              <li key={status}>
                <div className="flex justify-between text-xs"><span className={MUTED}>{ORDER_STATUS_LABELS[status]}</span><span className="font-bold tabular-nums text-white">{count}</span></div>
                <div aria-hidden className="mt-1 h-1.5">{count > 0 && <div className="h-full rounded-r-full transition-[width] duration-500" style={{ width: `${(count / pipelineMax) * 100}%`, background: BLUE }} />}</div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Stocks" className="@2xl:col-span-3" action={<Link href="/admin/stocks" className={all}>Tout voir</Link>}>
          {data.stock.length === 0 ? <p className={cn("grid flex-1 place-content-center py-6 text-xs", MUTED)}>Tous les stocks sont bons.</p> : (
            <ul className="-mx-1.5">
              {data.stock.map((s) => (
                <li key={s.id}><Link href={`/admin/produits/${s.id}/modifier`} className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-white/6">
                  <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-md bg-white">{s.image ? <Image src={s.image} alt="" width={32} height={32} className="size-full object-cover" /> : <Package size={15} aria-hidden className="text-ink" />}</span>
                  <span className="min-w-0"><span className="block truncate text-xs font-semibold text-white">{s.name}</span>
                    <span className={cn("block text-[11px]", MUTED)}>{s.stock === 0 ? "Épuisé" : `${s.stock} en stock`}{s.stock > 0 && s.daysLeft !== null && s.daysLeft <= 30 && `, ${s.daysLeft < 1 ? "moins d'un jour" : `environ ${s.daysLeft} j`}`}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>

        <dl className={cn("col-span-2 grid grid-cols-3 gap-y-3 px-1 py-3 @2xl:col-span-12 @2xl:grid-cols-6", SURFACE)}>
          {facts.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse px-2.5"><dt className={cn("text-[11px]", MUTED)}>{label}</dt><dd className="text-base font-extrabold leading-tight text-white">{value}</dd></div>
          ))}
        </dl>
      </div>

      <footer className={cn("mt-3.5 flex items-center justify-between gap-4 text-[11px]", MUTED)}>
        <Image src="/logo1.png" alt="Odm's Shopping" width={180} height={120} className="h-8 w-auto object-contain" />
        <p className="hidden sm:block">Mis à jour à {clock(data.now)}, puis chaque minute</p>
        <p className="flex items-baseline gap-2">{shortDate(time)} <time suppressHydrationWarning className="text-lg font-extrabold tabular-nums text-white">{clock(time)}</time></p>
      </footer>
    </div>
  );
}
