"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Crown, HeartHandshake, MapPin, MessageCircle, ShoppingBag, Sparkles, Users } from "lucide-react";
import { amount, Glow, MUTED, Picker, SearchBox, SURFACE, Tile } from "@/components/admin/dashboard/ui";
import { ago, type Customer, isLoyal, isNew, isQuiet, NEW_DAYS, QUIET_DAYS, showPhone } from "@/lib/admin/customers";
import { normalize } from "@/lib/catalog/filter";
import { cn, formatPrice } from "@/lib/utils";
import { Avatar, Badges, hello } from "./parts";

const PAGE_SIZE = 24;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const VIEWS: [string, string, (c: Customer, now: number) => boolean][] = [
  ["all", "Tous", () => true],
  ["buyers", "Ont commandé", (c) => c.kept > 0],
  ["loyal", "Fidèles", isLoyal],
  ["new", "Nouveaux", isNew],
  ["quiet", "À relancer", isQuiet],
  ["never", "Jamais commandé", (c) => c.orders === 0],
  ["guest", "Sans compte", (c) => !c.account],
  ["blocked", "Bloqués", (c) => !c.active],
];
const SORTS: Record<string, [string, (a: Customer, b: Customer) => number]> = {
  recent: ["Les plus récents", (a, b) => (b.lastAt ?? b.since) - (a.lastAt ?? a.since)],
  spent: ["Meilleurs acheteurs", (a, b) => b.spent - a.spent || b.kept - a.kept],
  orders: ["Plus de commandes", (a, b) => b.kept - a.kept || b.spent - a.spent],
  name: ["Nom, de A à Z", (a, b) => a.name.localeCompare(b.name, "fr")],
};
const PODIUM = [
  { label: "1er", card: "border-[#fbbf24]/45 from-[#4a3512] to-[#1c1a1f]", medal: "bg-[#fbbf24] text-[#3b2503]" },
  { label: "2e", card: "border-[#cbd5e1]/35 from-[#333f55] to-[#151d30]", medal: "bg-[#cbd5e1] text-[#1e293b]" },
  { label: "3e", card: "border-[#e08a4f]/40 from-[#452a1c] to-[#1b1820]", medal: "bg-[#e08a4f] text-[#341504]" },
];
const COVER = "after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-green-light";

function Card({ customer: c, now }: { customer: Customer; now: number }) {
  return (
    <li className={cn("relative flex min-w-0 flex-col p-3.5 transition hover:-translate-y-0.5 hover:border-white/25", SURFACE)}>
      <div className="flex items-center gap-3">
        <Avatar customer={c} className="size-12 text-base" />
        <div className="min-w-0 flex-1">
          <Link href={`/admin/clients/${c.key}`} className={cn("block truncate text-sm font-bold text-white", COVER)}>{c.name}</Link>
          <p className={cn("truncate text-[11px] tabular-nums", MUTED)}>{c.phone ? showPhone(c.phone) : c.email || "Aucune coordonnée"}</p>
        </div>
        {c.phone && <a href={hello(c)} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${c.name} sur WhatsApp`} title="Écrire sur WhatsApp" className="relative z-10 grid size-9 shrink-0 place-items-center rounded-lg bg-[#25D366]/14 text-[#4be58a] transition-colors hover:bg-[#25D366]/28"><MessageCircle size={16} aria-hidden /></a>}
      </div>
      <div className="mt-2.5 flex min-h-5 flex-wrap gap-1"><Badges customer={c} now={now} /></div>
      <div className="mt-auto pt-3">
        <dl className="flex justify-between gap-2 rounded-lg bg-white/[.045] p-2.5">
          <div className="min-w-0"><dt className={cn("text-[10px]", MUTED)}>Dépensé</dt><dd className={cn("mt-0.5 whitespace-nowrap text-[13px] font-bold tabular-nums", c.spent ? "text-[#6ff0a8]" : "text-white")}>{formatPrice(c.spent)}</dd></div>
          <div className="text-right"><dt className={cn("text-[10px]", MUTED)}>Commandes</dt><dd className="mt-0.5 text-[13px] font-bold tabular-nums text-white">{c.open > 0 && <span className="mr-1.5 text-[10px] font-semibold text-[#9cc6fb]">{c.open} en cours</span>}{c.orders}</dd></div>
        </dl>
        <p className={cn("mt-2.5 flex items-center justify-between gap-2 text-[11px]", MUTED)}>
          <span className="truncate">{c.lastAt ? `Dernier achat ${ago(c.lastAt, now)}` : `Inscrit ${ago(c.since, now)}`}</span>
          {c.city && <span className="flex min-w-0 items-center gap-1"><MapPin size={11} aria-hidden className="shrink-0" /><span className="truncate">{c.city}</span></span>}
        </p>
      </div>
    </li>
  );
}

export default function ClientsContent({ customers, now }: { customers: Customer[]; now: number }) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("all");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);

  const count = Object.fromEntries(VIEWS.map(([key, , has]) => [key, customers.filter((c) => has(c, now)).length]));
  const words = normalize(search).split(/\s+/).filter(Boolean), digits = search.replace(/\D/g, "").replace(/^(00)?241/, "").replace(/^0/, "");
  const byPhone = digits.length >= 3 && /^[\d\s+().-]+$/.test(search);
  const has = VIEWS.find(([key]) => key === view)![2];
  const shown = customers
    .filter((c) => has(c, now) && (byPhone ? c.phone.replace(/\D/g, "").includes(digits) : words.every((w) => normalize(`${c.name} ${c.email} ${c.city}`).includes(w))))
    .sort(SORTS[sort][1]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE)), current = Math.min(page, pages);
  const best = [...customers].filter((c) => c.spent > 0).sort(SORTS.spent[1]).slice(0, 3);
  const spent = customers.reduce((total, c) => total + c.spent, 0), topShare = spent ? Math.round((best.reduce((t, c) => t + c.spent, 0) / spent) * 100) : 0;

  const show = (next: string) => { setView(next); setSearch(""); setPage(1); };
  const tile = (key: string) => ({ value: String(count[key]), active: view === key && !search.trim(), onClick: () => show(key) });
  const arrow = "grid size-9 place-items-center rounded-lg border border-white/12 bg-white/6 text-white hover:bg-white/14 disabled:opacity-35";

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5">
        <h1 className="text-xl font-extrabold tracking-tight text-white">Clients</h1>
        <p className={cn("mt-0.5 text-xs", MUTED)}>Tous ceux qui ont un compte ou qui ont déjà commandé.</p>
      </header>

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5">
        <Tile label="Clients" icon={Users} tint="bg-white/18 text-white" className="border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" note={`${customers.length - count.guest} avec un compte`} {...tile("all")} />
        <Tile label="Ont commandé" icon={ShoppingBag} tint="bg-[#3987e5]/22 text-[#9cc6fb]" note={customers.length ? `${Math.round((count.buyers / customers.length) * 100)} % de vos clients` : "Aucun pour l'instant"} {...tile("buyers")} />
        <Tile label="Fidèles" icon={HeartHandshake} tint="bg-[#ffb35c]/20 text-[#ffc98a]" note="2 commandes ou plus" {...tile("loyal")} />
        <Tile label="Nouveaux" icon={Sparkles} tint="bg-[#3ddc84]/18 text-[#6ff0a8]" note={`Depuis ${NEW_DAYS} jours`} {...tile("new")} />
      </div>

      {best.length > 0 && view === "all" && !search.trim() && (
        <section aria-labelledby="best" className={cn("mt-2.5 p-3.5 @6xl:mt-3.5", SURFACE)}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 id="best" className="flex items-center gap-2 text-[13px] font-semibold text-white"><Crown size={16} aria-hidden className="text-[#fbbf24]" />Vos meilleurs clients</h2>
            {customers.length > best.length && <p className={cn("text-[11px]", MUTED)}>{topShare} % de vos ventes livrées</p>}
          </div>
          <ol className="grid gap-2.5 @2xl:grid-cols-3">
            {best.map((c, i) => (
              <li key={c.key} className={cn("relative flex min-w-0 items-center gap-3 rounded-xl border bg-linear-to-br p-3 transition hover:-translate-y-0.5 hover:brightness-110", PODIUM[i].card)}>
                <span className="relative shrink-0">
                  <Avatar customer={c} className="size-14 text-lg" />
                  <span className={cn("absolute -bottom-1 -right-1.5 grid h-5.5 min-w-5.5 place-items-center rounded-full px-1 text-[10px] font-extrabold shadow", PODIUM[i].medal)}>{PODIUM[i].label}</span>
                </span>
                <div className="min-w-0">
                  <Link href={`/admin/clients/${c.key}`} className={cn("block truncate text-[13px] font-semibold text-white", COVER)}>{c.name}</Link>
                  <p className="mt-0.5 whitespace-nowrap text-lg font-extrabold leading-tight tracking-tight text-white">{amount(c.spent)} <span className="text-[11px] font-semibold opacity-75">FCFA</span></p>
                  <p className="text-[11px] text-[#d3dbe8]">{plural(c.kept, "commande")}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className={cn("mt-2.5 p-3 @6xl:mt-3.5", SURFACE)}>
        <div className="flex flex-col gap-2 @2xl:flex-row">
          <SearchBox label="Rechercher un client" placeholder="Nom, téléphone, email ou ville" value={search} onChange={(v) => { setSearch(v); setPage(1); }} className="flex-1" />
          <Picker label="Trier par" value={sort} onChange={(v) => { setSort(v); setPage(1); }} options={Object.entries(SORTS).map(([key, [label]]) => [key, label])} className="@2xl:w-48" />
        </div>
        <div role="group" aria-label="Afficher" className="mt-2.5 flex flex-wrap gap-1.5">
          {VIEWS.filter(([key]) => key === "all" || key === view || count[key] > 0).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={view === key} title={key === "quiet" ? `Aucun achat depuis ${QUIET_DAYS} jours` : undefined} onClick={() => { setView(key); setPage(1); }}
              className={cn("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors", view === key ? "bg-white text-ink" : "bg-white/7 text-[#dfe6f2] hover:bg-white/14")}>
              {label}<span className={cn("tabular-nums", view === key ? "opacity-65" : MUTED)}>{count[key]}</span>
            </button>
          ))}
        </div>
      </div>

      <p role="status" className={cn("px-1 pt-3 text-[11px]", MUTED)}>{plural(shown.length, "client")}{search.trim() && ` pour « ${search.trim()} »`}{view === "quiet" && `, aucun achat depuis ${QUIET_DAYS} jours`}</p>
      {shown.length === 0 ? (
        <div className={cn("mt-2 grid justify-items-center gap-1.5 px-4 py-14 text-center", SURFACE)}>
          <Users size={30} aria-hidden className={MUTED} />
          <p className="mt-1 text-sm font-semibold text-white">{customers.length ? "Aucun client ici" : "Pas encore de client"}</p>
          {customers.length ? <button type="button" onClick={() => show("all")} className="text-xs font-semibold text-[#8ab8f5] hover:underline">Tout afficher</button> : <p className={cn("text-xs", MUTED)}>Ils apparaîtront ici dès leur inscription ou leur première commande.</p>}
        </div>
      ) : (
        <ul aria-label="Clients" className="mt-2 grid gap-2.5 @xl:grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-4 @6xl:gap-3.5">
          {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((c) => <Card key={c.key} customer={c} now={now} />)}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-3.5 flex items-center justify-center gap-3 text-xs">
          <button type="button" aria-label="Page précédente" disabled={current === 1} onClick={() => setPage(current - 1)} className={arrow}><ChevronLeft size={16} aria-hidden /></button>
          <span className="tabular-nums">Page {current} sur {pages}</span>
          <button type="button" aria-label="Page suivante" disabled={current === pages} onClick={() => setPage(current + 1)} className={arrow}><ChevronRight size={16} aria-hidden /></button>
        </nav>
      )}
    </div>
  );
}
