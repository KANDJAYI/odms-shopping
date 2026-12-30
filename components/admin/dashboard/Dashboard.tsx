"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowRight, ArrowUp, ChartNoAxesColumn, CircleAlert, CircleCheck, Download, Info, Maximize2, Minimize2, Package, Pencil, Table2, TriangleAlert,
} from "lucide-react";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { adminSetDailyGoal } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import { clock, duration, LATE_AFTER_MINUTES, shortDate, type DashboardData, type PeriodData, type PeriodKey, type Priority } from "@/lib/admin/dashboard";
import { BLUE, DataTable, GabonMap, HourBars, Legend, METHOD_LEGEND, ORANGE, OrdersLine } from "./charts";

const PERIODS: Record<PeriodKey, { tab: string; of: string; versus: string; current: string; previous: string }> = {
  today: { tab: "Aujourd'hui", of: "du jour", versus: "qu'hier à la même heure", current: "Aujourd'hui", previous: "Hier" },
  week: { tab: "7 jours", of: "sur 7 jours", versus: "que les 7 jours d'avant", current: "Ces 7 jours", previous: "Les 7 d'avant" },
  month: { tab: "30 jours", of: "sur 30 jours", versus: "que les 30 jours d'avant", current: "Ces 30 jours", previous: "Les 30 d'avant" },
};
const REFRESH_MS = 60_000;
const MUTED = "text-[#a9b6cc]";

const amount = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: value >= 10_000_000 ? 1 : 2 })} M` : Math.round(value).toLocaleString("fr-FR");
const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

function Card({ title, action, className, children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-2xl bg-[#101A2E] p-5", className)}>
      <div className="mb-3 flex min-h-6 items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-[#dfe6f2]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Figure({ value, unit, className }: { value: string; unit?: string; className?: string }) {
  return (
    <p className={cn("font-extrabold leading-none tracking-tight text-white", className ?? "text-5xl")}>
      {value}{unit && <span className={cn("ml-1.5 text-[.38em] font-semibold tracking-normal", MUTED)}>{unit}</span>}
    </p>
  );
}

function Change({ now, before, versus }: { now: number; before: number; versus: string }) {
  const value = change(now, before);
  if (value === null) return <p className={cn("text-sm", MUTED)}>{now > 0 ? "Rien à comparer sur la période d'avant" : "Pas encore de vente"}</p>;
  const Icon = value < 0 ? ArrowDown : ArrowUp;
  return (
    <p className={cn("text-sm", MUTED)}>
      {value === 0 ? "Autant " : (
        <span className="font-semibold text-white">
          <Icon size={15} aria-hidden className={cn("-mt-0.5 mr-0.5 inline", value < 0 ? "text-[#ff7b7b]" : "text-[#3ddc84]")} />{Math.abs(value)} % de {value < 0 ? "moins" : "plus"}{" "}
        </span>
      )}{versus}
    </p>
  );
}

/** Carte à deux vues : le graphique, ou les mêmes chiffres en tableau. */
function ChartCard({ title, header, chart, table, className }: { title: string; header?: ReactNode; chart: ReactNode; table: ReactNode; className?: string }) {
  const [asTable, setAsTable] = useState(false);
  const Icon = asTable ? ChartNoAxesColumn : Table2;
  const label = asTable ? "Voir le graphique" : "Voir les chiffres";
  return (
    <Card title={title} className={className} action={
      <button type="button" onClick={() => setAsTable(!asTable)} aria-label={`${title} : ${label.toLowerCase()}`} title={label} className={cn("-m-2 grid size-9 place-items-center rounded-lg hover:bg-white/8 hover:text-white", MUTED)}>
        <Icon size={16} aria-hidden />
      </button>
    }>
      {header}
      {asTable ? table : chart}
    </Card>
  );
}

function Goal({ goal, period, suggested }: { goal: number | null; period: PeriodData; suggested: number }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = Number(String(new FormData(e.currentTarget).get("goal")).replace(/\s/g, "") || 0);
    startSaving(async () => {
      const result = await adminSetDailyGoal(value).catch(() => ({ error: "Connexion impossible. Réessayez." }));
      setError(result.error ?? "");
      if (!result.error) { setEditing(false); router.refresh(); }
    });
  };

  if (editing) return (
    <form onSubmit={save} className="mt-4">
      <label htmlFor="goal" className={cn("text-sm", MUTED)}>Objectif de ventes par jour, en FCFA</label>
      <div className="mt-1.5 flex gap-2">
        <input id="goal" name="goal" inputMode="numeric" autoFocus defaultValue={goal ?? (suggested || "")} aria-describedby="goal-help" className="h-10 w-full min-w-0 rounded-lg bg-[#1b2844] px-3 text-white outline-none focus-visible:ring-2 focus-visible:ring-green-light" />
        <button disabled={saving} className="h-10 shrink-0 rounded-lg bg-green-deep px-3 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Envoi…" : "Valider"}</button>
      </div>
      <p id="goal-help" role={error ? "alert" : undefined} className={cn("mt-1.5 text-xs", error ? "text-[#ff9b9b]" : MUTED)}>{error || "Mettez 0 pour le retirer."}</p>
    </form>
  );

  if (!goal) return <button type="button" onClick={() => setEditing(true)} className="mt-4 h-10 self-start rounded-lg bg-white/8 px-3 text-sm font-semibold text-white hover:bg-white/14">Fixer un objectif par jour</button>;

  const target = goal * period.goalDays, percent = Math.round((period.sales / target) * 100);
  return (
    <div className="mt-4">
      <div role="meter" aria-label="Objectif de ventes" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percent)} aria-valuetext={`${percent} %`} className="h-3 overflow-hidden rounded-full bg-[#3987e5]/25">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.min(100, percent)}%`, background: percent >= 100 ? "#22C55E" : BLUE }} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-sm">
        <span className="font-bold text-white">{percent} %{percent >= 100 && " · atteint"}</span>
        <button type="button" onClick={() => setEditing(true)} aria-label="Modifier l'objectif" className={cn("flex items-center gap-1.5 hover:text-white", MUTED)}>{amount(target)} FCFA <Pencil size={13} aria-hidden /></button>
      </div>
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
  const tool = "grid h-11 min-w-11 place-items-center rounded-xl bg-[#101A2E] text-[#dfe6f2] hover:bg-[#1b2844]";

  return (
    <div ref={root} className="bg-[#060B18] text-[#dfe6f2] fullscreen:overflow-y-auto fullscreen:p-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Tableau de bord</h1>
          <p className={cn("mt-1 max-w-[60ch] text-sm", MUTED)}>{summary(p, key)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Période" className="flex rounded-xl bg-[#101A2E] p-1">
            {(Object.keys(PERIODS) as PeriodKey[]).map((k) => (
              <button key={k} type="button" aria-pressed={k === key} onClick={() => setKey(k)} className={cn("h-9 rounded-lg px-3 text-sm font-semibold transition-colors", k === key ? "bg-[#dfe6f2] text-ink" : "text-[#a9b6cc] hover:text-white")}>{PERIODS[k].tab}</button>
            ))}
          </div>
          <button type="button" className={tool} aria-label="Télécharger le rapport" title="Télécharger le rapport" onClick={() => exportCsv(p, words.tab)}><Download size={18} aria-hidden /></button>
          <button type="button" className={cn(tool, "hidden md:grid")} aria-label={full ? "Quitter le plein écran" : "Plein écran"} title={full ? "Quitter le plein écran" : "Plein écran"}
            onClick={() => (full ? document.exitFullscreen() : root.current?.requestFullscreen())}>{full ? <Minimize2 size={18} aria-hidden /> : <Maximize2 size={18} aria-hidden />}</button>
        </div>
      </header>

      {!data.complete && <p role="alert" className="mb-4 flex items-center gap-2 rounded-xl bg-[#3b1d25] px-4 py-3 text-sm text-white"><CircleAlert size={18} aria-hidden className="shrink-0 text-[#ff7b7b]" />Une partie des données n&apos;a pas pu être lue : certains chiffres sont peut-être incomplets.</p>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col gap-4 xl:row-span-2">
          <Card title={`Ventes ${words.of}`}>
            <Figure value={amount(p.sales)} unit="FCFA" className="mb-2.5 text-[clamp(2.5rem,3vw,3.5rem)] whitespace-nowrap" />
            <Change now={p.sales} before={p.previousSales} versus={words.versus} />
            <Goal goal={data.dailyGoal} period={p} suggested={suggested} />
          </Card>
          <ChartCard title={`Commandes ${words.of}`} className="flex-1"
            header={<div className="mb-6 space-y-3"><Figure value={String(p.orders)} className="text-6xl" /><Change now={p.orders} before={p.previousOrders} versus={words.versus} /><Legend line items={[[BLUE, words.current], [ORANGE, words.previous]]} /></div>}
            chart={<OrdersLine key={key} series={series} current={words.current} previous={words.previous} />}
            table={<DataTable caption="Commandes par période" head={["Période", words.current, words.previous]} rows={series.map((s) => [s.full, s.orders ?? "–", s.previous])} />} />
        </div>

        <div className="flex flex-col gap-4 xl:row-span-2">
          <Card title="Commandes à traiter">
            <Figure value={data.medianMinutes === null ? "–" : duration(data.medianMinutes)} className="text-4xl" />
            <p className={cn("mt-1.5 text-sm", MUTED)}>{data.medianMinutes === null ? "Délai de confirmation, pas encore mesuré" : "Délai habituel avant confirmation"}</p>
            {data.toConfirm > 0 ? (
              <Link href="/admin/commandes" className={cn("relative -mx-2 my-4 block rounded-xl p-4 transition-colors", late ? "bg-[#3b1d25] ring-2 ring-[#ff6b6b] hover:bg-[#4a232d]" : "bg-[#1b2844] hover:bg-[#233252]")}>
                {late && <span aria-hidden className="absolute -right-2 -top-2.5 grid size-7 place-items-center rounded-lg bg-[#ff6b6b] text-lg font-extrabold text-[#2a0f15]">!</span>}
                <Figure value={String(data.toConfirm)} />
                <span className="mt-2 block text-sm text-[#dfe6f2]">{data.toConfirm > 1 ? "commandes attendent" : "commande attend"} votre confirmation</span>
                <span className={cn("mt-0.5 block text-xs", MUTED)}>La plus ancienne : {duration(data.oldestMinutes)}</span>
              </Link>
            ) : (
              <p className="-mx-2 my-4 flex items-center gap-2.5 rounded-xl bg-[#1b2844] p-4 text-sm"><CircleCheck size={20} aria-hidden className="shrink-0 text-[#3ddc84]" />Tout est confirmé</p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div><Figure value={String(p.delivered)} className="text-4xl" /><p className={cn("mt-1.5 text-sm", MUTED)}>Livrées</p></div>
              <div><Figure value={String(p.cancelled)} className="text-4xl" /><p className={cn("mt-1.5 text-sm", MUTED)}>Annulées</p></div>
            </div>
          </Card>
          <ChartCard title="Heures et paiements" className="flex-1"
            header={<div className="mb-5"><Legend items={METHOD_LEGEND} /></div>}
            chart={<HourBars key={key} hours={p.hours} />}
            table={<DataTable caption="Commandes par heure et par paiement" head={["Heure", "Espèces", "Airtel", "Moov"]} rows={p.hours.map((h) => [h.label, h.cash, h.airtel, h.moov])} />} />
        </div>

        <Card title="Vos priorités">
          {data.priorities.length === 0 ? (
            <div className="grid flex-1 place-content-center justify-items-center gap-2 py-8 text-center"><CircleCheck size={36} aria-hidden className="text-[#3ddc84]" /><p className="font-semibold text-white">Rien ne vous attend</p><p className={cn("text-sm", MUTED)}>Commandes, stocks et messages sont à jour.</p></div>
          ) : (
            <ol className="-mx-2 space-y-1">
              {data.priorities.map((item) => {
                const { icon: Icon, color, label } = LEVEL[item.level];
                return (
                  <li key={item.id}><Link href={item.href} className="group flex gap-3 rounded-xl p-2 hover:bg-white/6">
                    <Icon size={19} aria-label={label} className={cn("mt-0.5 shrink-0", color)} />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold leading-snug text-white">{item.title}</span><span className={cn("mt-0.5 block text-xs", MUTED)}>{item.detail}</span></span>
                    <ArrowRight size={16} aria-hidden className={cn("mt-0.5 shrink-0 transition-transform group-hover:translate-x-0.5", MUTED)} />
                  </Link></li>
                );
              })}
            </ol>
          )}
        </Card>

        <ChartCard title="Commandes par ville"
          chart={<><GabonMap cities={p.cities} /><p className={cn("mt-2 text-xs", MUTED)}>{p.cities.length === 0 ? "Les villes s'allument à la première commande." : p.elsewhere > 0 ? `${p.elsewhere} commande${p.elsewhere > 1 ? "s" : ""} d'une ville absente de la carte` : "Plus le cercle est grand, plus la ville commande."}</p></>}
          table={<DataTable caption="Commandes par ville" head={["Ville", "Commandes"]} rows={[...p.cities.map((c) => [c.name, c.orders]), ...(p.elsewhere ? [["Autres villes", p.elsewhere]] : [])]} />} />

        <Card title="État de la boutique">
          <dl className="flex flex-1 flex-col justify-between gap-4">
            <div><dt className={cn("text-sm", MUTED)}>Articles en vente</dt><dd className="mt-1"><Figure value={String(data.online)} className="text-4xl" /></dd></div>
            <div className="grid grid-cols-2 gap-3">
              <div><dt className={cn("text-sm", MUTED)}>Épuisés</dt><dd className="mt-1"><Figure value={String(data.soldOut)} className="text-3xl" /></dd></div>
              <div><dt className={cn("text-sm", MUTED)}>Bientôt épuisés</dt><dd className="mt-1"><Figure value={String(data.lowStock)} className="text-3xl" /></dd></div>
              <div><dt className={cn("text-sm", MUTED)}>Nouveaux clients</dt><dd className="mt-1"><Figure value={String(p.newCustomers)} className="text-3xl" /></dd></div>
              <div><dt className={cn("text-sm", MUTED)}>Base de données</dt><dd className="mt-1"><Figure value={String(data.latency)} unit="ms" className="text-3xl" /></dd></div>
            </div>
          </dl>
        </Card>

        <Card title="Top ventes" action={
          <div role="group" aria-label="Classer par" className="flex text-xs font-semibold">
            {([["products", "Produits"], ["categories", "Rayons"]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={ranking === value} onClick={() => setRanking(value)} className={cn("h-8 rounded-lg px-2", ranking === value ? "bg-white/10 text-white" : "text-[#a9b6cc] hover:text-white")}>{label}</button>
            ))}
          </div>
        }>
          {p[ranking].length === 0 ? <p className={cn("grid flex-1 place-content-center py-8 text-sm", MUTED)}>Pas encore de vente sur cette période.</p> : (
            <ol className="divide-y divide-white/8">
              {p[ranking].map((row) => (
                <li key={row.name} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-[#dfe6f2]" title={`${row.name} : ${row.quantity} vendu${row.quantity > 1 ? "s" : ""}`}>{row.name}</span>
                  <span className="shrink-0 font-bold tabular-nums text-white">{amount(row.sales)}</span>
                </li>
              ))}
            </ol>
          )}
          {p[ranking].length > 0 && <p className={cn("mt-auto pt-2 text-xs", MUTED)}>En FCFA, hors livraison</p>}
        </Card>

        <Card title="Commandes en cours">
          <Figure value={String(openOrders)} className="mb-5 text-5xl" />
          <ul className="space-y-3">
            {data.pipeline.map(({ status, count }) => (
              <li key={status}>
                <div className="mb-1 flex justify-between text-sm"><span className={MUTED}>{ORDER_STATUS_LABELS[status]}</span><span className="font-bold tabular-nums text-white">{count}</span></div>
                <div className="h-2">{count > 0 && <div className="h-full rounded-r-sm transition-[width] duration-500" style={{ width: `${(count / pipelineMax) * 100}%`, background: BLUE }} />}</div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Dernières commandes" className="xl:col-span-2" action={<Link href="/admin/commandes" className="text-sm font-semibold text-[#8ab8f5] hover:underline">Tout voir</Link>}>
          {data.recent.length === 0 ? <p className={cn("grid flex-1 place-content-center py-10 text-sm", MUTED)}>La première commande s&apos;affichera ici.</p> : (
            <ul className="-mx-2 divide-y divide-white/8">
              {data.recent.map((o) => (
                <li key={o.id}><Link href={`/admin/commandes/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 rounded-lg px-2 py-2.5 text-sm hover:bg-white/6 sm:grid-cols-[1.4fr_1fr_8.5rem]">
                  <span className="min-w-0"><span className="block truncate font-semibold text-white">{o.customer}</span><span className={cn("block truncate text-xs", MUTED)}>{o.number}, {o.city}</span></span>
                  <span className="hidden sm:block">{ORDER_STATUS_LABELS[o.status]}</span>
                  <span className="text-right"><span className="block font-bold tabular-nums text-white">{amount(o.total)} FCFA</span><span className={cn("block text-xs", MUTED)}><span className="sm:hidden">{ORDER_STATUS_LABELS[o.status]}, </span>{shortDate(o.at) === shortDate(time) ? clock(o.at) : shortDate(o.at)}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Stocks à surveiller" action={<Link href="/admin/stocks" className="text-sm font-semibold text-[#8ab8f5] hover:underline">Tout voir</Link>}>
          {data.stock.length === 0 ? <p className={cn("grid flex-1 place-content-center py-10 text-sm", MUTED)}>Tous les stocks sont bons.</p> : (
            <ul className="-mx-2">
              {data.stock.map((s) => (
                <li key={s.id}><Link href={`/admin/produits/${s.id}/modifier`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-white/6">
                  <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">{s.image ? <Image src={s.image} alt="" width={40} height={40} className="size-full object-cover" /> : <Package size={18} aria-hidden className="text-ink" />}</span>
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{s.name}</span>
                    <span className={cn("block text-xs", MUTED)}>{s.stock === 0 ? "Épuisé" : `${s.stock} en stock`}{s.stock > 0 && s.daysLeft !== null && s.daysLeft <= 30 && `, ${s.daysLeft < 1 ? "moins d'un jour" : `environ ${s.daysLeft} jour${s.daysLeft > 1 ? "s" : ""}`}`}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <Image src="/logo1.png" alt="Odm's Shopping" width={180} height={120} className="h-10 w-auto object-contain" />
        <p className={cn("order-last w-full text-xs sm:order-none sm:w-auto", MUTED)}>Mis à jour à {clock(data.now)}, puis chaque minute</p>
        <p className="flex items-baseline gap-3"><span className={cn("text-sm", MUTED)}>{shortDate(time)}</span><time suppressHydrationWarning className="text-3xl font-extrabold tabular-nums text-white">{clock(time)}</time></p>
      </footer>
    </div>
  );
}
