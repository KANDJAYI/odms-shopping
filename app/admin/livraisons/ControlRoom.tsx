"use client";

import { useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, Banknote, Check, CircleAlert, CircleCheck, Crosshair, Loader2, MapPin, MessageCircle, Navigation, PackageCheck, PackageOpen, Pencil, Radio, Route, Send, Truck, UserPlus, Users, Wand2, X,
} from "lucide-react";
import { BUTTON, Glow, GREEN, MUTED, PillSelect, QUIET, SearchBox, SURFACE, Tile } from "@/components/admin/dashboard/ui";
import type { MapCourier, MapRoute, MapStop } from "@/components/map/LiveMap";
import { duration } from "@/lib/admin/dashboard";
import { normalize } from "@/lib/catalog/filter";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { COLORS, presence, toCollect, vehicleOf, type DeliveryAgent } from "@/lib/delivery/couriers";
import { directions, distribute, isLocal, locate, optimise, SHOP, showKm, showMinutes, tour, type LngLat, type Place } from "@/lib/delivery/geo";
import { adminAssignOrders, adminSetOrderPosition, adminUpdateOrderStatus } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Order } from "@/types";
import { NEXT, TINT, whatsApp } from "../commandes/shared";
import CourierEditor, { sendLink } from "./CourierEditor";
import { useLive } from "./useLive";

const LiveMap = dynamic(() => import("@/components/map/LiveMap"), { ssr: false, loading: () => <div className="grid size-full place-items-center bg-[#0d1629]"><Loader2 size={26} aria-label="Chargement de la carte" className="animate-spin text-[#a9b6cc]" /></div> });

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const STATUS_COLOR: Record<string, string> = { confirmed: "#9cc6fb", preparing: "#cdbdff", shipped: "#8be3f0", out_for_delivery: "#ffc0a3" };
type View = "all" | "prepare" | "road" | "alert" | "done";
type Tab = "orders" | "team";
interface Stop { order: Order; place: Place | null }
interface Crew { agent: DeliveryAgent; color: string; state: ReturnType<typeof presence>; at: LngLat | null; stops: Stop[]; route: { order: Order; at: LngLat }[]; km: number; minutes: number; cash: number; done: number }
type Result = { error?: string };

function Presence({ crew, now }: { crew: Crew; now: number }) {
  const { state, agent } = crew;
  const [tint, text] = !agent.is_active ? ["bg-white/30", "En pause"] : state === "online" ? ["bg-[#3ddc84]", "En ligne"]
    : state === "lost" ? ["bg-[#ffb35c]", `Signal perdu depuis ${duration((now - Date.parse(agent.seen_at!)) / 60_000)}`] : ["bg-white/30", "Hors ligne"];
  return <span className="flex items-center gap-1.5 text-[11px] text-[#c3cee0]"><span aria-hidden className={cn("relative size-2 rounded-full", tint)}>{state === "online" && <span className="absolute inset-0 animate-ping rounded-full bg-[#3ddc84] motion-reduce:hidden" />}</span>{text}</span>;
}

export default function ControlRoom({ orders, agents: initial, ready, serverNow }: { orders: Order[]; agents: DeliveryAgent[]; ready: boolean; serverNow: number }) {
  const router = useRouter();
  const { agents, live, now } = useLive(initial, serverNow, ready);
  const [tab, setTab] = useState<Tab>("orders");
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [focus, setFocus] = useState<LngLat | null>(null);
  const [placing, setPlacing] = useState<string | null>(null);
  const [editing, setEditing] = useState<DeliveryAgent | "new" | null>(null);
  const [plan, setPlan] = useState<Map<string, { id: string; at: LngLat }[]> | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const active = useMemo(() => orders.filter((o) => o.order_status !== "delivered").map((order): Stop => ({ order, place: locate(order) })), [orders]);
  const crews = useMemo(() => agents.map((agent, i): Crew => {
    const state = presence(agent, now), at: LngLat | null = agent.online && agent.latitude != null && agent.longitude != null ? [agent.longitude, agent.latitude] : null;
    const stops = active.filter((s) => s.order.delivery_agent_id === agent.id);
    const route = optimise(at ?? SHOP, stops.flatMap((s) => (s.place && isLocal(s.place.at) ? [{ order: s.order, at: s.place.at }] : [])));
    const mine = orders.filter((o) => o.delivery_agent_id === agent.id && o.order_status === "delivered");
    return { agent, color: COLORS[i % COLORS.length], state, at, stops, route, ...tour(at ?? SHOP, route), done: mine.length, cash: stops.reduce((t, s) => t + toCollect(s.order), 0) };
  }), [agents, active, orders, now]);
  const crewOf = (o: Order) => crews.find((c) => c.agent.id === o.delivery_agent_id);
  const team = crews.filter((c) => c.agent.is_active);

  const inView: Record<View, (o: Order) => boolean> = {
    all: (o) => o.order_status !== "delivered",
    prepare: (o) => o.order_status === "confirmed" || o.order_status === "preparing",
    road: (o) => o.order_status === "shipped" || o.order_status === "out_for_delivery",
    alert: (o) => o.order_status !== "delivered" && Boolean(o.delivery_issue),
    done: (o) => o.order_status === "delivered",
  };
  const count = (key: View) => orders.filter(inView[key]).length;
  const words = normalize(search).split(/\s+/).filter(Boolean);
  const shown = orders.filter((o) => inView[view](o) && words.every((w) => normalize(`${o.order_number} ${o.customer_name} ${o.delivery_district} ${o.delivery_city} ${crewOf(o)?.agent.name ?? ""}`).includes(w)))
    .sort((a, b) => Number(Boolean(b.delivery_issue)) - Number(Boolean(a.delivery_issue)));
  const online = team.filter((c) => c.state === "online").length;
  const free = active.filter((s) => !s.order.delivery_agent_id);
  const toPrepare = free.filter((s) => inView.prepare(s.order)).length;
  const spreadable = free.flatMap((s) => (s.place && isLocal(s.place.at) ? [{ id: s.order.id, at: s.place.at }] : []));

  const map = useMemo(() => {
    const rank = new Map(crews.flatMap((c) => c.route.map((s, i) => [s.order.id, { n: i + 1, color: c.color }] as const)));
    const visible = view === "done" ? [] : active.filter((s) => s.place);
    return {
      stops: visible.map((s): MapStop => {
        const r = rank.get(s.order.id);
        return { id: s.order.id, at: s.place!.at, exact: s.place!.precision === "exact", color: r?.color ?? STATUS_COLOR[s.order.order_status], label: r ? String(r.n) : "", alert: Boolean(s.order.delivery_issue), title: `${s.order.customer_name}, ${s.order.delivery_district}` };
      }),
      couriers: crews.filter((c) => c.at && c.agent.is_active).map((c): MapCourier => ({ id: c.agent.id, at: c.at!, color: c.color, name: c.agent.name.split(" ")[0], vehicle: c.agent.vehicle, heading: c.agent.heading, stale: c.state !== "online" })),
      routes: crews.filter((c) => c.agent.is_active && c.route.length).map((c): MapRoute => ({ id: c.agent.id, color: c.color, points: [c.at ?? SHOP, ...c.route.map((s) => s.at)] })),
    };
  }, [crews, active, view]);
  // La carte s'ouvre sur Libreville ; les villes de l'intérieur restent accessibles en dézoomant.
  const localMap = useMemo(() => ({ ...map, stops: map.stops.filter((s) => isLocal(s.at) || s.id === selected) }), [map, selected]);

  const run = (id: string, action: () => Promise<Result>, done: string) => {
    setTarget(id);
    setNotice(null);
    start(async () => {
      const { error } = await action().catch((): Result => ({ error: "connexion impossible, réessayez." }));
      setNotice(error ? { text: `Non enregistré : ${error}`, error: true } : { text: done });
      if (!error) router.refresh();
    });
  };
  const select = (id: string) => {
    setSelected(id);
    const place = active.find((s) => s.order.id === id)?.place?.at ?? crews.find((c) => c.agent.id === id)?.at;
    if (place) setFocus([...place]);
  };
  const place = (at: LngLat) => {
    const id = placing;
    setPlacing(null);
    if (id) run(id, () => adminSetOrderPosition(id, at[1], at[0]), "La position du client est enregistrée");
  };
  const apply = () => {
    const jobs = [...plan!];
    setPlan(null);
    run("plan", async () => {
      for (const [courier, list] of jobs) {
        const result = await adminAssignOrders(list.map((o) => o.id), courier);
        if (result.error) return result;
      }
      return {};
    }, `${plural(jobs.reduce((t, [, l]) => t + l.length, 0), "course")} réparties`);
  };
  const tile = (key: View) => ({ active: tab === "orders" && view === key && !search.trim(), onClick: () => { setTab("orders"); setView(key); setSearch(""); } });
  const chosen = active.find((s) => s.order.id === selected), chosenCrew = crews.find((c) => c.agent.id === selected);
  const small = "grid size-8 shrink-0 place-items-center rounded-lg transition-colors";

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-white">Livreurs & Tracking
            {ready && <span title={live ? "Chaque mouvement s'affiche aussitôt" : "La page se met à jour toutes les 20 secondes"} className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-normal", live ? "bg-[#ff6b6b]/18 text-[#ff9d9d]" : "bg-white/9 text-[#c3cee0]")}><Radio size={12} aria-hidden className={cn(live && "animate-pulse")} />{live ? "En direct" : "Toutes les 20 s"}</span>}
          </h1>
          <p className={cn("mt-0.5 text-xs", MUTED)}>{active.length ? `${plural(active.length, "livraison")} à faire${free.length ? `, dont ${free.length} sans livreur` : ""}.` : "Aucune livraison en attente."}</p>
        </div>
        <button type="button" disabled={!ready} onClick={() => setEditing("new")} className={cn(BUTTON, GREEN, "h-10 px-4 text-[13px] shadow-lg shadow-green-deep/30")}><UserPlus size={16} aria-hidden />Ajouter un livreur</button>
      </header>

      {!ready && <p role="note" className="mb-3.5 flex items-start gap-2.5 rounded-xl border border-[#ffb35c]/45 bg-[#3d2c1c] px-3.5 py-3 text-xs leading-relaxed text-[#ffe0bd]"><CircleAlert size={16} aria-hidden className="mt-px shrink-0 text-[#ffb35c]" />Les livreurs ne sont pas encore activés : il reste le script « 004_livreurs » à exécuter une fois dans Supabase. La carte et les livraisons marchent déjà.</p>}

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5">
        <Tile label="À préparer" value={String(count("prepare"))} icon={PackageOpen} tint="bg-[#3987e5]/22 text-[#9cc6fb]" note={toPrepare ? `${toPrepare} sans livreur` : count("prepare") ? "Toutes ont un livreur" : "Rien à préparer"} {...tile("prepare")} />
        <Tile label="Sur la route" value={String(count("road"))} icon={Truck} tint="bg-[#ff9b70]/20 text-[#ffc0a3]" note={count("alert") ? <strong className="text-[#ff9d9d]">{plural(count("alert"), "problème")}</strong> : "Aucun problème signalé"} className={count("alert") ? "border-[#ff6b6b]/55" : undefined} {...tile("road")} />
        <Tile label="Livreurs en ligne" value={String(online)} unit={`sur ${team.length}`} icon={Users} tint="bg-[#a78bfa]/20 text-[#cdbdff]" note={team.length ? "Voir l'équipe" : "Ajoutez votre premier livreur"} active={tab === "team"} onClick={() => setTab("team")} />
        <Tile label="Livrées aujourd'hui" value={String(count("done"))} icon={PackageCheck} tint="bg-white/18 text-white" className="border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" note={formatPrice(orders.filter(inView.done).reduce((t, o) => t + o.total_amount, 0))} {...tile("done")} />
      </div>

      <div aria-live="polite">
        {notice && (
          <div className={cn("mt-2.5 flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white", notice.error ? "bg-[#3b1d25]" : "bg-[#12402b]")}>
            {notice.error ? <CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" /> : <CircleCheck size={16} aria-hidden className="shrink-0 text-[#5ff0a0]" />}
            <p className="min-w-0 flex-1">{notice.text}</p>
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/10"><X size={14} aria-hidden /></button>
          </div>
        )}
      </div>

      <div className="mt-2.5 grid items-start gap-2.5 @3xl:grid-cols-[19.5rem_minmax(0,1fr)] @6xl:mt-3.5 @6xl:grid-cols-[24rem_minmax(0,1fr)] @6xl:gap-3.5">
        {/* ── Carte ── */}
        <LiveMap {...localMap} selected={selected} onSelect={select} focus={focus} onPick={placing ? place : undefined} fitKey={`${localMap.stops.length}|${localMap.couriers.length}`}
          className="h-[62dvh] min-h-96 rounded-xl border border-white/10 shadow-2xl shadow-black/40 @3xl:sticky @3xl:top-3 @3xl:order-2 @3xl:h-[min(44rem,calc(100dvh-5.5rem))]">
          {placing && <div className="absolute inset-x-3 top-3 z-20 mr-12 flex items-center gap-2 rounded-xl bg-[#3987e5] px-3 py-2 text-xs font-semibold text-white shadow-lg"><Crosshair size={16} aria-hidden className="shrink-0" /><span className="flex-1">Appuyez sur la carte, là où habite {active.find((s) => s.order.id === placing)?.order.customer_name}</span><button type="button" onClick={() => setPlacing(null)} className="rounded-md px-2 py-1 hover:bg-white/20">Annuler</button></div>}
          {!placing && (chosen || chosenCrew) && (
            <div className="absolute inset-x-2.5 bottom-7 z-20 rounded-xl border border-white/15 bg-[#0b1326]/88 p-3 shadow-2xl backdrop-blur-xl @3xl:max-w-sm">
              <button type="button" onClick={() => setSelected(null)} aria-label="Fermer" className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-lg text-[#c3cee0] hover:bg-white/10"><X size={15} aria-hidden /></button>
              {chosen && <>
                <p className="pr-8 text-sm font-bold text-white">{chosen.order.customer_name}</p>
                <p className={cn("mt-0.5 text-xs", MUTED)}>{chosen.order.delivery_district}, {chosen.order.delivery_city}{chosen.order.delivery_landmark && `. ${chosen.order.delivery_landmark}`}</p>
                <p className={cn("mt-1.5 flex items-center gap-1.5 text-[11px] font-medium", chosen.place?.precision === "exact" ? "text-[#6ff0a8]" : "text-[#ffc98a]")}><MapPin size={12} aria-hidden />{chosen.place?.precision === "exact" ? "Position exacte" : chosen.place?.precision === "quarter" ? "Position approximative : centre du quartier" : "Quartier inconnu : à placer sur la carte"}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <a href={directions(chosen.order)} target="_blank" rel="noopener noreferrer" className={cn(BUTTON, QUIET, "h-8")}><Navigation size={13} aria-hidden />Itinéraire</a>
                  <button type="button" onClick={() => setPlacing(chosen.order.id)} className={cn(BUTTON, QUIET, "h-8")}><Crosshair size={13} aria-hidden />Placer</button>
                  <Link href={`/admin/commandes/${chosen.order.id}`} className={cn(BUTTON, QUIET, "h-8")}>Commande<ArrowRight size={13} aria-hidden /></Link>
                </div>
              </>}
              {chosenCrew && <>
                <p className="flex items-center gap-2 pr-8 text-sm font-bold text-white"><span aria-hidden style={{ backgroundColor: chosenCrew.color }} className="size-2.5 rounded-full" />{chosenCrew.agent.name}</p>
                <div className="mt-1"><Presence crew={chosenCrew} now={now} /></div>
                <p className={cn("mt-1.5 text-xs", MUTED)}>{chosenCrew.route.length ? `${plural(chosenCrew.route.length, "arrêt")}, environ ${showKm(chosenCrew.km)} et ${showMinutes(chosenCrew.minutes)}` : "Aucune course"}{chosenCrew.state === "online" && chosenCrew.agent.speed != null && chosenCrew.agent.speed > 1 && `. Roule à ${Math.round(chosenCrew.agent.speed * 3.6)} km/h`}</p>
              </>}
            </div>
          )}
        </LiveMap>

        {/* ── Listes ── */}
        <div className="min-w-0 @3xl:order-1">
          <div role="tablist" aria-label="Afficher" className={cn("mb-2.5 grid grid-cols-2 gap-1 p-1", SURFACE)}>
            {([["orders", "Courses", active.length], ["team", "Équipe", agents.length]] as const).map(([key, label, n]) => (
              <button key={key} role="tab" type="button" aria-selected={tab === key} onClick={() => setTab(key)} className={cn("h-9 rounded-lg text-xs font-bold transition-colors", tab === key ? "bg-white text-ink" : "text-[#c3cee0] hover:bg-white/8")}>{label} <span className="tabular-nums opacity-65">{n}</span></button>
            ))}
          </div>

          {tab === "orders" && <>
            {plan ? (
              <section aria-label="Répartition proposée" className="mb-2.5 rounded-xl border border-[#a78bfa]/45 bg-linear-to-br from-[#2b2352] to-[#141f38] p-3.5 shadow-lg">
                <h2 className="flex items-center gap-2 text-[13px] font-bold text-white"><Wand2 size={15} aria-hidden className="text-[#cdbdff]" />Répartition proposée</h2>
                <ul className="mt-2.5 space-y-2">
                  {[...plan].map(([id, list]) => {
                    const crew = crews.find((c) => c.agent.id === id)!, all = tour(crew.at ?? SHOP, optimise(crew.at ?? SHOP, [...crew.route, ...list]));
                    return (
                      <li key={id} className="flex gap-2.5 text-xs"><span aria-hidden style={{ backgroundColor: crew.color }} className="mt-1 size-2.5 shrink-0 rounded-full" />
                        <div className="min-w-0"><p className="font-semibold text-white">{crew.agent.name} : + {plural(list.length, "course")}</p><p className={cn("mt-0.5 leading-snug", MUTED)}>{list.map((o) => orders.find((x) => x.id === o.id)?.delivery_district).join(", ")}. Tournée d&apos;environ {showMinutes(all.minutes)}.</p></div>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-3 flex gap-1.5"><button type="button" onClick={apply} className={cn(BUTTON, GREEN, "flex-1")}><Check size={14} aria-hidden />Appliquer</button><button type="button" onClick={() => setPlan(null)} className={cn(BUTTON, QUIET)}>Annuler</button></div>
              </section>
            ) : spreadable.length > 0 && team.length > 0 && (
              <button type="button" disabled={busy} onClick={() => { const on = team.filter((c) => c.state === "online"); setPlan(distribute(spreadable, (on.length ? on : team).map((c) => ({ id: c.agent.id, start: c.at ?? SHOP, stops: c.route })))); }}
                className="mb-2.5 flex w-full items-center gap-3 rounded-xl border border-[#a78bfa]/40 bg-linear-to-r from-[#3b2f73] to-[#1d2b52] p-3 text-left transition hover:brightness-115 disabled:opacity-60">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#a78bfa]/25 text-[#dcd1ff]">{busy && target === "plan" ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <Wand2 size={17} aria-hidden />}</span>
                <span className="min-w-0"><span className="block text-[13px] font-bold text-white">Répartir automatiquement</span><span className="block text-[11px] leading-snug text-[#cfd3ee]">{plural(spreadable.length, "course")} sans livreur, au plus rapide</span></span>
              </button>
            )}
            <SearchBox label="Rechercher une livraison" placeholder="Client, quartier, livreur ou numéro" value={search} onChange={setSearch} className="mb-2.5" />
            {view !== "all" && <p className={cn("mb-2 flex justify-between px-1 text-[11px]", MUTED)}><span>{{ prepare: "À préparer", road: "Sur la route", alert: "Problèmes", done: "Livrées aujourd'hui" }[view]}</span><button type="button" onClick={() => setView("all")} className="font-semibold text-[#8ab8f5] hover:underline">Tout afficher</button></p>}
            {shown.length === 0 && <div className={cn("grid justify-items-center gap-2 px-4 py-12 text-center", SURFACE)}><PackageCheck size={28} aria-hidden className={MUTED} /><p className="text-sm font-semibold text-white">{orders.length ? "Aucune livraison ici" : "Tout est livré"}</p></div>}
            <ul aria-label="Livraisons" className="space-y-2">
              {shown.map((o) => {
                const crew = crewOf(o), next = NEXT[o.order_status], working = busy && target === o.id, done = o.order_status === "delivered", due = toCollect(o);
                return (
                  <li key={o.id} style={crew && { borderLeftColor: crew.color }} className={cn("relative p-3 transition", SURFACE, crew && "border-l-3", o.delivery_issue && !done && "border-[#ff6b6b]/60 from-[#3b1d25] to-[#1b1523]", selected === o.id && "ring-2 ring-white/45")}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button type="button" onClick={() => select(o.id)} className="block max-w-full truncate text-left text-[13px] font-bold text-white after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-green-light">{o.customer_name}</button>
                        <p className={cn("mt-0.5 flex items-center gap-1 text-[11px]", MUTED)}><MapPin size={11} aria-hidden className="shrink-0" /><span className="truncate">{o.delivery_district}, {o.delivery_city}</span></p>
                      </div>
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", TINT[o.order_status])}>{ORDER_STATUS_LABELS[o.order_status]}</span>
                    </div>
                    {o.delivery_issue && !done && <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#ff9d9d]"><CircleAlert size={14} aria-hidden className="shrink-0" />{o.delivery_issue}</p>}
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#c3cee0]"><Banknote size={13} aria-hidden className={due ? "text-[#ffc98a]" : "text-[#6ff0a8]"} />{due ? <>À encaisser : <strong className="whitespace-nowrap text-white">{formatPrice(due)}</strong></> : "Déjà payée"}</p>
                    {done ? crew && <p className={cn("mt-1.5 text-[11px]", MUTED)}>Livrée par {crew.agent.name}</p> : (
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <span className="min-w-0 flex-1"><PillSelect label={`Livreur de ${o.customer_name}`} value={o.delivery_agent_id ?? ""} disabled={busy || !ready} tint={crew ? "bg-white/12 text-white" : "bg-[#ffb35c]/16 text-[#ffc98a]"}
                          options={{ "": "Sans livreur", ...Object.fromEntries(crews.filter((c) => c.agent.is_active || c === crew).map((c) => [c.agent.id, c.agent.name])) }}
                          onChange={(id) => run(o.id, () => adminAssignOrders([o.id], id || null), id ? `${crews.find((c) => c.agent.id === id)?.agent.name} livrera ${o.customer_name}` : `${o.customer_name} n'a plus de livreur`)} /></span>
                        <a href={whatsApp(o)} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${o.customer_name} sur WhatsApp`} title="Écrire au client" className={cn(small, "relative z-10 bg-[#25D366]/14 text-[#4be58a] hover:bg-[#25D366]/28")}><MessageCircle size={15} aria-hidden /></a>
                        {next && <button type="button" disabled={busy} onClick={() => run(o.id, () => adminUpdateOrderStatus(o.id, next.status), `${o.customer_name} : ${ORDER_STATUS_LABELS[next.status]}`)} title={`Passer à « ${ORDER_STATUS_LABELS[next.status]} »`} className={cn(BUTTON, QUIET, "relative z-10 h-8 px-2.5")}>{working ? <Loader2 size={13} aria-hidden className="animate-spin" /> : <ArrowRight size={13} aria-hidden />}{next.label}</button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>}

          {tab === "team" && (crews.length === 0 ? (
            <div className={cn("grid justify-items-center gap-2 px-5 py-12 text-center", SURFACE)}>
              <Users size={30} aria-hidden className={MUTED} /><p className="text-sm font-semibold text-white">Pas encore de livreur</p>
              <p className={cn("text-xs leading-relaxed", MUTED)}>Ajoutez une personne, puis envoyez-lui son lien sur WhatsApp. Elle apparaîtra sur la carte dès qu&apos;elle commencera sa tournée.</p>
            </div>
          ) : (
            <ul aria-label="Livreurs" className="space-y-2">
              {crews.map((c) => {
                const { icon: Icon } = vehicleOf(c.agent.vehicle);
                return (
                  <li key={c.agent.id} className={cn("relative p-3 transition", SURFACE, !c.agent.is_active && "opacity-60", selected === c.agent.id && "ring-2 ring-white/45")}>
                    <div className="flex items-center gap-3">
                      <span aria-hidden style={{ backgroundColor: c.agent.is_active ? c.color : "#64748b" }} className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-white/80 text-[#0b1326]"><Icon size={20} /></span>
                      <div className="min-w-0 flex-1"><button type="button" onClick={() => select(c.agent.id)} className="block max-w-full truncate text-left text-sm font-bold text-white after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-green-light">{c.agent.name}</button><Presence crew={c} now={now} /></div>
                      <button type="button" onClick={() => setEditing(c.agent)} aria-label={`Modifier ${c.agent.name}`} title="Modifier" className={cn(small, "relative z-10 text-[#c3cee0] hover:bg-white/12 hover:text-white")}><Pencil size={15} aria-hidden /></button>
                    </div>
                    <dl className="mt-2.5 grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-white/[.07] text-center">
                      {[["À livrer", String(c.stops.length)], ["Livrées", String(c.done)], ["Tournée", c.route.length ? showMinutes(c.minutes) : "–"]].map(([label, value]) => <div key={label} className="bg-[#111c33] py-2"><dt className={cn("text-[10px]", MUTED)}>{label}</dt><dd className="text-[13px] font-bold tabular-nums text-white">{value}</dd></div>)}
                    </dl>
                    {c.route.length > 0 && <p className={cn("mt-2 flex items-start gap-1.5 text-[11px] leading-snug", MUTED)}><Route size={13} aria-hidden className="mt-px shrink-0" />{c.route.map((s) => s.order.delivery_district).join(" → ")}</p>}
                    {c.cash > 0 && <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#c3cee0]"><Banknote size={13} aria-hidden className="text-[#ffc98a]" />À encaisser : <strong className="text-white">{formatPrice(c.cash)}</strong></p>}
                    {c.agent.is_active && <button type="button" onClick={() => sendLink(c.agent)} className={cn(BUTTON, "relative z-10 mt-2.5 h-8 w-full bg-[#25D366]/14 text-[#6ff0a8] hover:bg-[#25D366]/28")}><Send size={13} aria-hidden />Envoyer son lien</button>}
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
      {editing && <CourierEditor agent={editing === "new" ? null : editing} busyStops={editing === "new" ? 0 : crews.find((c) => c.agent.id === editing.id)?.stops.length ?? 0} onClose={() => setEditing(null)} onDone={(text) => { setEditing(null); setTab("team"); setNotice({ text }); router.refresh(); }} />}
    </div>
  );
}
