"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Banknote, Check, ChevronDown, CircleAlert, Loader2, MapPin, MessageCircle, Navigation, PackageCheck, Phone, Play, Power, RefreshCw, Satellite, TriangleAlert, WifiOff } from "lucide-react";
import { ISSUES, toCollect } from "@/lib/delivery/couriers";
import { directions, isLocal, locate, optimise, SHOP, showKm, showMinutes, tour, type LngLat } from "@/lib/delivery/geo";
import { createClient } from "@/lib/supabase/client";
import { cn, formatPrice, getClientWhatsAppUrl } from "@/lib/utils";
import type { Order } from "@/types";
import { useTracking } from "./useTracking";

const LiveMap = dynamic(() => import("@/components/map/LiveMap"), { ssr: false });
interface Home { courier: { name: string; vehicle: string; online: boolean }; orders: Order[] }
const COLOR = "#3ddc84", CARD = "rounded-2xl border border-white/[.08] bg-linear-to-b from-[#141f38] to-[#0e172a]";
const BIG = "flex h-13 items-center justify-center gap-2 rounded-xl text-[15px] font-bold transition active:scale-[.98] disabled:opacity-60";

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="min-h-dvh flex-1 bg-night text-[#dfe6f2] scheme-dark"><div className="mx-auto max-w-lg px-4 pb-10 pt-4">{children}</div></main>;
}

export default function CourierApp({ token }: { token: string }) {
  const [home, setHome] = useState<Home | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "invalid" | "offline">("loading");
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ id: string; kind: "delivered" | "issue" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const track = useTracking(token);

  const load = useCallback(async () => {
    const { data, error } = await createClient().rpc("courier_home", { p_token: token });
    if (error) return setState((s) => (s === "ready" ? s : "offline"));
    if (!data) return setState("invalid");
    setHome(data as Home);
    setState("ready");
  }, [token]);
  useEffect(() => {
    const first = setTimeout(load), id = setInterval(() => { if (!document.hidden) void load(); }, 20_000);
    const back = () => { if (!document.hidden) void load(); };
    document.addEventListener("visibilitychange", back);
    return () => { clearTimeout(first); clearInterval(id); document.removeEventListener("visibilitychange", back); };
  }, [load]);

  const todo = useMemo(() => home?.orders.filter((o) => o.order_status !== "delivered") ?? [], [home]);
  const done = home?.orders.filter((o) => o.order_status === "delivered") ?? [];
  // Départ arrondi à un kilomètre environ : la liste ne change pas d'ordre à chaque mètre.
  const lng = Math.round((track.at?.[0] ?? SHOP[0]) * 100) / 100, lat = Math.round((track.at?.[1] ?? SHOP[1]) * 100) / 100;
  const { route, list } = useMemo(() => {
    const placed = todo.flatMap((order) => { const p = locate(order); return p && isLocal(p.at) ? [{ order, at: p.at, exact: p.precision === "exact" }] : []; });
    // Le client déjà prévenu passe en premier, puis le trajet le plus court.
    const now = placed.filter((s) => s.order.order_status === "out_for_delivery" && !s.order.delivery_issue), rest = placed.filter((s) => !now.includes(s));
    const first = optimise([lng, lat], now), route = [...first, ...optimise(first.at(-1)?.at ?? [lng, lat], rest)];
    return { route, list: [...route.map((s) => s.order), ...todo.filter((o) => !placed.some((s) => s.order.id === o.id))] };
  }, [todo, lng, lat]);
  const stops = useMemo(() => route.map((s, i) => ({ id: s.order.id, at: s.at, exact: s.exact, color: COLOR, label: String(i + 1), alert: Boolean(s.order.delivery_issue), title: s.order.customer_name })), [route]);
  const here = track.at, vehicle = home?.courier.vehicle ?? "moto", heading = track.heading;
  const me = useMemo(() => (here ? [{ id: "moi", at: here, color: "#60a5fa", name: "Vous", vehicle, heading }] : []), [here, vehicle, heading]);
  const routes = useMemo(() => [{ id: "moi", color: COLOR, points: [here ?? SHOP, ...route.map((s) => s.at)] as LngLat[] }], [here, route]);

  // La fiche reste ouverte pendant la question, même si l'ordre des courses change.
  const question = (id: string, kind: "delivered" | "issue") => { setOpen(id); setAsking({ id, kind }); };
  const act = async (id: string, action: "start" | "delivered" | "issue", note?: string) => {
    setBusy(true); setError("");
    const { data, error } = await createClient().rpc("courier_update", { p_token: token, p_order: id, p_action: action, p_note: note ?? null });
    if (error || !data) setError(error ? "Pas de connexion. Rien n'a été enregistré, réessayez." : "Cette course n'est plus à vous ou est déjà terminée.");
    else { setAsking(null); navigator.vibrate?.(60); }
    await load();
    setBusy(false);
  };

  if (state === "loading") return <Shell><div className="grid min-h-[80dvh] place-items-center"><Loader2 size={30} aria-label="Chargement" className="animate-spin text-[#3ddc84]" /></div></Shell>;
  if (state !== "ready" || !home) return (
    <Shell><div className="grid min-h-[80dvh] place-content-center justify-items-center gap-3 text-center">
      {state === "offline" ? <WifiOff size={34} aria-hidden /> : <CircleAlert size={34} aria-hidden className="text-[#ffb35c]" />}
      <h1 className="text-xl font-extrabold text-white">{state === "offline" ? "Pas de connexion" : "Ce lien ne marche plus"}</h1>
      <p className="max-w-xs text-sm text-[#a9b6cc]">{state === "offline" ? "Vérifiez votre réseau, puis réessayez." : "Demandez un nouveau lien à la boutique."}</p>
      {state === "offline" && <button type="button" onClick={load} className={cn(BIG, "bg-white px-6 text-ink")}><RefreshCw size={17} aria-hidden />Réessayer</button>}
    </div></Shell>
  );

  const all = tour(here ?? SHOP, route), cash = todo.reduce((t, o) => t + toCollect(o), 0), current = open === "" || list.some((o) => o.id === open) ? open : list[0]?.id;
  return (
    <Shell>
      <header className="flex items-center gap-3">
        <Image src="/img/logo.webp" alt="Odm's Shopping" width={60} height={42} className="h-10 w-auto" />
        <div className="min-w-0 flex-1"><h1 className="truncate text-lg font-extrabold text-white">Bonjour {home.courier.name.split(" ")[0]}</h1><p className="text-xs text-[#a9b6cc]">{todo.length ? `${todo.length} course${todo.length > 1 ? "s" : ""} à faire` : "Aucune course pour l'instant"}{done.length > 0 && `, ${done.length} livrée${done.length > 1 ? "s" : ""} aujourd'hui`}</p></div>
        <button type="button" onClick={load} aria-label="Actualiser" className="grid size-11 place-items-center rounded-xl bg-white/8"><RefreshCw size={18} aria-hidden /></button>
      </header>

      <section aria-label="Ma tournée" className={cn("mt-4 p-4", track.on ? "rounded-2xl border border-[#3ddc84]/40 bg-linear-to-br from-[#12402b] to-[#0e2320]" : CARD)}>
        {track.on ? (
          <div className="flex items-center gap-3">
            <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-[#3ddc84] text-[#0b1326]">{track.gps === "on" && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-[#3ddc84]/50 [animation-duration:2s] motion-reduce:hidden" />}<Satellite size={21} aria-hidden className="relative" /></span>
            <div role="status" className="min-w-0 flex-1 text-sm"><p className="font-bold text-white">{track.gps === "on" ? (track.offline ? "Réseau coupé" : "Position partagée") : track.gps === "denied" ? "Localisation refusée" : track.gps === "weak" ? "Signal GPS faible" : "Recherche du GPS…"}</p><p className="text-xs leading-snug text-[#c3d9cd]">{track.gps === "denied" ? "Autorisez la localisation dans les réglages du navigateur, puis recommencez." : track.offline ? "L'envoi reprendra tout seul." : "Gardez cette page ouverte pendant la tournée."}</p></div>
            <button type="button" onClick={() => { if (window.confirm("Terminer la tournée ? Votre position ne sera plus partagée.")) void track.stop(); }} className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-bold text-white"><Power size={15} aria-hidden />Terminer</button>
          </div>
        ) : (
          <>
            <button type="button" onClick={track.start} className={cn(BIG, "w-full bg-green-light text-night")}><Play size={18} aria-hidden fill="currentColor" />Commencer ma tournée</button>
            <p className="mt-2.5 text-center text-xs leading-relaxed text-[#a9b6cc]">{track.gps === "denied" ? "Ce téléphone ne permet pas la localisation." : "La boutique verra votre position, et chaque client pendant sa livraison, jusqu'à ce que vous terminiez."}</p>
          </>
        )}
      </section>

      {route.length > 0 && <>
        <LiveMap stops={stops} couriers={me} routes={routes} selected={current || null} onSelect={setOpen} fitKey={`${stops.length}|${me.length}`} className="mt-3 h-64 rounded-2xl border border-white/10" />
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">{[["Distance", showKm(all.km)], ["Durée", showMinutes(all.minutes)], ["À encaisser", formatPrice(cash)]].map(([k, v]) => <div key={k} className={cn(CARD, "px-1 py-2.5")}><dt className="text-[11px] text-[#a9b6cc]">{k}</dt><dd className="mt-0.5 whitespace-nowrap text-sm font-extrabold tabular-nums text-white">{v}</dd></div>)}</dl>
      </>}

      {error && <p role="alert" className="mt-3 flex items-center gap-2 rounded-xl bg-[#3b1d25] px-3.5 py-3 text-sm font-semibold text-[#ffc2c2]"><TriangleAlert size={17} aria-hidden className="shrink-0" />{error}</p>}
      {list.length === 0 && <div className={cn(CARD, "mt-3 grid justify-items-center gap-2 px-5 py-12 text-center")}><PackageCheck size={34} aria-hidden className="text-[#3ddc84]" /><p className="font-bold text-white">{done.length ? "Tout est livré, bravo !" : "Pas encore de course"}</p><p className="text-sm text-[#a9b6cc]">Les nouvelles courses s&apos;affichent ici toutes seules.</p></div>}

      <ol className="mt-3 space-y-3">
        {list.map((o, i) => {
          const show = current === o.id, due = toCollect(o), going = o.order_status === "out_for_delivery", ask = asking?.id === o.id ? asking.kind : null;
          return (
            <li key={o.id} className={cn(CARD, "overflow-hidden", o.delivery_issue ? "border-[#ff6b6b]/50" : going && "border-[#3ddc84]/50")}>
              <button type="button" aria-expanded={show} onClick={() => setOpen(show ? "" : o.id)} className="flex w-full items-center gap-3 p-4 text-left">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold", going ? "bg-[#3ddc84] text-night" : "bg-white/12 text-white")}>{i + 1}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-bold text-white">{o.customer_name}</span><span className="block truncate text-sm text-[#a9b6cc]">{o.delivery_district}, {o.delivery_city}</span></span>
                {(o.delivery_issue || going) && <span className={cn("shrink-0 rounded-full px-2 py-1 text-[11px] font-bold", o.delivery_issue ? "bg-[#ff6b6b]/16 text-[#ff9d9d]" : "bg-[#3ddc84]/16 text-[#6ff0a8]")}>{o.delivery_issue ? "Problème" : "En route"}</span>}
                <ChevronDown size={18} aria-hidden className={cn("shrink-0 transition-transform", show && "rotate-180")} />
              </button>
              {show && (
                <div className="space-y-3 px-4 pb-4">
                  {o.delivery_issue && <p className="flex items-center gap-2 text-sm font-semibold text-[#ff9d9d]"><CircleAlert size={16} aria-hidden />{o.delivery_issue}</p>}
                  {(o.delivery_address_details || o.delivery_landmark) && <p className="flex gap-2 text-sm leading-relaxed text-white"><MapPin size={17} aria-hidden className="mt-0.5 shrink-0 text-[#ffc98a]" /><span>{o.delivery_address_details}{o.delivery_landmark && <span className="block text-[#c3cee0]">Repère : {o.delivery_landmark}</span>}</span></p>}
                  {o.customer_note && <p className="rounded-lg bg-white/6 px-3 py-2 text-sm">« {o.customer_note} »</p>}
                  <ul className="space-y-1.5">{o.items?.map((item) => <li key={item.id} className="flex justify-between gap-3 text-sm"><span className="min-w-0">{item.product_name}<span className="text-[#a9b6cc]">{[item.color, item.size !== "Unique" && item.size].filter(Boolean).map((x) => `, ${x}`)}</span></span><strong className="shrink-0 text-white">× {item.quantity}</strong></li>)}</ul>
                  <p className={cn("flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold", due ? "bg-[#ffb35c]/14 text-[#ffd9ae]" : "bg-[#3ddc84]/14 text-[#6ff0a8]")}><span className="flex items-center gap-2"><Banknote size={18} aria-hidden />{due ? "À encaisser" : "Déjà payée"}</span>{due > 0 && <strong className="text-lg text-white">{formatPrice(due)}</strong>}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {([[directions(o), Navigation, "Itinéraire", "bg-[#3987e5]/22 text-[#b5d4fc]"], [`tel:${o.customer_phone.replace(/[^\d+]/g, "")}`, Phone, "Appeler", "bg-white/9 text-white"], [getClientWhatsAppUrl(o.customer_phone, `Bonjour ${o.customer_name}, je suis le livreur Odm's Shopping pour votre commande ${o.order_number}. J'arrive bientôt.`), MessageCircle, "WhatsApp", "bg-[#25D366]/16 text-[#6ff0a8]"]] as const).map(([href, Icon, label, tint]) => (
                      <a key={label} href={href} target={href.startsWith("tel:") ? undefined : "_blank"} rel="noopener noreferrer" className={cn("grid justify-items-center gap-1 rounded-xl py-3 text-xs font-bold", tint)}><Icon size={20} aria-hidden />{label}</a>
                    ))}
                  </div>
                  {ask === "delivered" ? (
                    <div className="rounded-xl border border-[#3ddc84]/40 bg-[#12402b] p-3.5"><p className="text-center font-bold text-white">{due ? `Avez-vous reçu ${formatPrice(due)} ?` : "Le colis est bien remis ?"}</p><div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => setAsking(null)} className={cn(BIG, "bg-white/12 text-white")}>Pas encore</button><button type="button" disabled={busy} onClick={() => act(o.id, "delivered")} className={cn(BIG, "bg-green-light text-night")}>{busy ? <Loader2 size={18} aria-hidden className="animate-spin" /> : <Check size={18} aria-hidden />}Oui, livré</button></div></div>
                  ) : ask === "issue" ? (
                    <div className="rounded-xl border border-[#ff6b6b]/40 bg-[#3b1d25] p-3.5"><p className="font-bold text-white">Que se passe-t-il ?</p><div className="mt-3 grid grid-cols-2 gap-2">{ISSUES.map((text) => <button key={text} type="button" disabled={busy} onClick={() => act(o.id, "issue", text)} className="min-h-12 rounded-xl bg-white/12 px-2 py-2 text-[13px] font-semibold leading-tight text-white disabled:opacity-60">{text}</button>)}</div><button type="button" onClick={() => setAsking(null)} className="mt-2 h-11 w-full text-sm font-semibold text-[#ffc2c2]">Annuler</button></div>
                  ) : (
                    <div className="grid grid-cols-[1fr_auto] gap-2">
                      {going && !o.delivery_issue ? <button type="button" onClick={() => question(o.id, "delivered")} className={cn(BIG, "bg-green-light text-night")}><PackageCheck size={19} aria-hidden />J&apos;ai livré</button>
                        : <button type="button" disabled={busy} onClick={() => act(o.id, "start")} className={cn(BIG, "bg-white text-ink")}>{busy ? <Loader2 size={18} aria-hidden className="animate-spin" /> : <Navigation size={18} aria-hidden />}{o.delivery_issue ? "J'y retourne" : "Je pars livrer"}</button>}
                      <button type="button" onClick={() => question(o.id, "issue")} className={cn(BIG, "bg-[#ff6b6b]/16 px-4 text-[13px] text-[#ff9d9d]")}>Problème</button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Shell>
  );
}
