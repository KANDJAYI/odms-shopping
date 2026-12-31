"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bike, ChartColumn, Check, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Download, HandCoins, Loader2, MessageCircle, RotateCcw, ShieldCheck, Smartphone, Table2, Undo2, Wallet, X } from "lucide-react";
import { DataTable, MoneyBars } from "@/components/admin/dashboard/charts";
import { amount, BUTTON, Glow, GREEN, MUTED, Panel, Picker, QUIET, SearchBox, SURFACE, Tile } from "@/components/admin/dashboard/ui";
import { duration, startOfDay } from "@/lib/admin/dashboard";
import { moneyByDay, moneyHeld, situation, toCsv, total, type Holder, type Situation } from "@/lib/admin/payments";
import { adminSavePayments } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Payment, PaymentMethod, PaymentStatus } from "@/types";
import { DAY, PAYMENTS, when } from "../commandes/shared";
import PaymentSheet from "./PaymentSheet";
import { messageTo, METHOD_STYLE, NEXT_STEP, SITUATIONS } from "./shared";

const PAGE_SIZE = 15, DAYS = 30;
const PERIODS: Record<string, string> = { all: "Toutes les dates", "1": "Aujourd'hui", "7": "7 derniers jours", "30": "30 derniers jours" };
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
type Row = { p: Payment; state: Situation };
type Notice = { text: string; error?: boolean; undo?: { id: string; status: PaymentStatus } };

export default function PaymentsBoard({ payments, failed, couriers, initialView, now }: { payments: Payment[]; failed: boolean; couriers: Record<string, string>; initialView: string; now: number }) {
  const router = useRouter();
  const [view, setView] = useState<Situation | "">(initialView in SITUATIONS ? (initialView as Situation) : "");
  const [method, setMethod] = useState("");
  const [period, setPeriod] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [table, setTable] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [target, setTarget] = useState("");
  const [busy, start] = useTransition();

  const rows = useMemo(() => payments.map((p): Row => ({ p, state: situation(p) })), [payments]);
  const of = (state: Situation) => rows.filter((r) => r.state === state).map((r) => r.p);
  const received = of("received"), check = of("check"), held = of("held"), refund = of("refund"), door = of("door");
  const days = useMemo(() => moneyByDay(payments, now, DAYS), [payments, now]);
  const holders = useMemo(() => moneyHeld(payments, couriers), [payments, couriers]);
  const byMethod = (Object.keys(METHOD_STYLE) as PaymentMethod[]).map((id) => ({ id, sum: days.reduce((t, d) => t + d[METHOD_STYLE[id].key], 0) }));
  const month = byMethod.reduce((t, m) => t + m.sum, 0), today = days.at(-1)!, todaySum = today.cash + today.airtel + today.moov;

  // Tout sauf la situation : les onglets comptent donc ce qu'ils vont afficher.
  const scope = useMemo(() => {
    const words = plain(search).split(/\s+/).filter(Boolean), since = period === "all" ? 0 : startOfDay(now) - (Number(period) - 1) * DAY;
    return rows.filter(({ p }) => (!method || p.method === method) && Date.parse(p.created_at) >= since
      && words.every((w) => plain(`${p.order?.order_number ?? ""} ${p.order?.customer_name ?? ""} ${(p.order?.customer_phone ?? "").replace(/\s/g, "")} ${p.reference ?? ""} ${couriers[p.order?.delivery_agent_id ?? ""] ?? ""}`).includes(w)));
  }, [rows, method, period, search, now, couriers]);
  const shown = scope.filter((r) => !view || r.state === view);
  if (view === "check" || view === "held" || view === "refund") shown.reverse(); // À régler : le plus ancien d'abord.
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE)), current = Math.min(page, pages);
  const isFiltered = Boolean(view || method || search.trim()) || period !== "all";
  const tabs = (Object.keys(SITUATIONS) as Situation[]).map((key) => ({ key, count: scope.filter((r) => r.state === key).length })).filter((t) => t.count > 0 || t.key === view);

  const apply = (set: (value: string) => void) => (value: string) => { set(value); setPage(1); };
  const showOnly = (value: Situation | "") => { setView(value); setMethod(""); setPeriod("all"); setSearch(""); setPage(1); };
  const tile = (value: Situation) => ({ active: view === value && !method && !search.trim() && period === "all", onClick: () => showOnly(value) });

  const save = (key: string, ids: string[], status: PaymentStatus, done: Notice) => {
    setTarget(key);
    setNotice(null);
    start(async () => {
      const { error } = await adminSavePayments(ids, { status }).catch((): { error?: string } => ({ error: "connexion impossible, réessayez." }));
      setNotice(error ? { text: `Non enregistré : ${error}`, error: true } : done);
      if (!error) router.refresh();
    });
  };
  const advance = ({ p, state }: Row) => {
    const next = NEXT_STEP[state]!;
    save(p.id, [p.id], next.status, { text: `${p.order?.customer_name ?? "Paiement"} : ${next.done}, ${formatPrice(p.amount)}`, undo: { id: p.id, status: p.status } });
  };
  const collect = (h: Holder) => {
    const batch = h.payments.slice(-200), sum = formatPrice(total(batch)); // Les plus anciennes d'abord.
    if (window.confirm(`Avez-vous bien reçu ${sum}${h.id ? ` de ${h.name}` : ""}, pour ${plural(batch.length, "livraison")} ?`)) save(`h${h.id}`, batch.map((p) => p.id), "paid", { text: `${sum} reçus${h.id ? ` de ${h.name}` : ""}` });
  };
  const download = () => {
    const csv = toCsv([["Commande", "Client", "Téléphone", "Moyen", "Montant (FCFA)", "Situation", "Référence", "Commandé le", "Reçu le"],
      ...shown.map(({ p, state }) => [p.order?.order_number ?? "", p.order?.customer_name ?? "", p.order?.customer_phone ?? "", PAYMENTS[p.method] ?? p.method, p.amount, SITUATIONS[state].label, p.reference ?? "", ...[p.created_at, p.paid_at].map((d) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Africa/Libreville" }) : ""))])]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })), link = document.createElement("a");
    link.href = url; link.download = `paiements-${new Date(now).toISOString().slice(0, 10)}.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const chosen = payments.find((p) => p.id === open), spin = (key: string) => busy && target === key;
  const arrow = "grid size-8 place-items-center rounded-lg text-[#dfe6f2] hover:bg-white/8 disabled:opacity-35 disabled:hover:bg-transparent";
  const todo = check.length + held.length + refund.length;

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-white">Paiements</h1>
          <p className={cn("mt-0.5 text-xs", MUTED)}>{failed ? "Lecture impossible." : todo ? `${plural(todo, "paiement")} à régler.` : payments.length ? "Tout est à jour." : "Votre premier paiement s'affichera ici."}</p>
        </div>
        <button type="button" onClick={download} disabled={!shown.length} title="Télécharger la liste affichée, pour Excel" className={cn(BUTTON, QUIET)}><Download size={15} aria-hidden />Exporter</button>
      </header>
      {failed && <p role="alert" className="mb-3 flex items-center gap-2.5 rounded-xl border border-[#ff6b6b]/45 bg-[#3b1d25] px-3.5 py-3 text-xs text-white"><CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" />Les paiements n&apos;ont pas pu être lus : les montants ci-dessous ne sont pas les vrais. Rechargez la page.</p>}

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5">
        <Tile label="Encaissé" value={amount(total(received))} unit="FCFA" icon={Wallet} tint="bg-white/18 text-white" className="border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" note={todaySum ? `${formatPrice(todaySum)} aujourd'hui` : "Rien encore aujourd'hui"} {...tile("received")} />
        <Tile label="Mobile à vérifier" value={amount(total(check))} unit="FCFA" icon={Smartphone} tint={SITUATIONS.check.tint} note={check.length ? `${plural(check.length, "transfert")} Airtel ou Moov` : "Tout est vérifié"} {...tile("check")} />
        <Tile label="Espèces à récupérer" value={amount(total(held))} unit="FCFA" icon={HandCoins} tint={SITUATIONS.held.tint} note={held.length ? `${plural(held.length, "commande")} déjà livrée${held.length > 1 ? "s" : ""}` : door.length ? `${formatPrice(total(door))} à venir` : "Rien dehors"} {...tile("held")} />
        <Tile label="À rembourser" value={amount(total(refund))} unit="FCFA" icon={refund.length ? CircleAlert : ShieldCheck} tint={refund.length ? "bg-[#ff6b6b] text-[#2a0f15]" : SITUATIONS.received.tint} className={refund.length ? "border-[#ff6b6b]/70 from-[#4a1f2a] to-[#2a141d]" : undefined} note={refund.length ? `${plural(refund.length, "commande")} payée${refund.length > 1 ? "s" : ""} puis annulée${refund.length > 1 ? "s" : ""}` : "Aucun client à rembourser"} {...tile("refund")} />
      </div>

      <div className="mt-2.5 grid gap-2.5 @3xl:grid-cols-12 @6xl:mt-3.5 @6xl:gap-3.5">
        <Panel title={`Argent encaissé, ${DAYS} jours`} icon={ChartColumn} className="flex flex-col @3xl:col-span-7"
          action={<button type="button" aria-pressed={table} onClick={() => setTable(!table)} aria-label={table ? "Voir le graphique" : "Voir les chiffres"} title={table ? "Voir le graphique" : "Voir les chiffres"} className="grid size-8 place-items-center rounded-lg text-[#c3cee0] hover:bg-white/10 hover:text-white">{table ? <ChartColumn size={15} aria-hidden /> : <Table2 size={15} aria-hidden />}</button>}>
          <ul className="mb-5 grid grid-cols-3 gap-2">
            {byMethod.map(({ id, sum }) => (
              <li key={id} className="min-w-0">
                <span className={cn("flex items-center gap-1.5 text-[11px]", MUTED)}><span aria-hidden className="size-2.5 shrink-0 rounded-xs" style={{ background: METHOD_STYLE[id].color }} />{PAYMENTS[id]}</span>
                <span className="mt-1 block whitespace-nowrap text-base font-extrabold tabular-nums text-white @6xl:text-lg">{amount(sum)}<span className={cn("ml-1.5 text-[11px] font-medium", MUTED)}>{month ? `${Math.round((sum / month) * 100)} %` : ""}</span></span>
              </li>
            ))}
          </ul>
          {table ? <DataTable caption="Argent encaissé par jour, en FCFA" head={["Jour", "Espèces", "Airtel", "Moov"]} rows={[...days].reverse().map((d) => [d.full, ...[d.cash, d.airtel, d.moov].map((v) => v.toLocaleString("fr-FR"))])} />
            : month ? <MoneyBars days={days} /> : <p className={cn("grid min-h-36 flex-1 place-content-center text-center text-xs", MUTED)}>Marquez un paiement « Reçu » : il s&apos;affichera ici.</p>}
        </Panel>

        <Panel title="Qui a votre argent" icon={HandCoins} className="@3xl:col-span-5" action={held.length > 0 && <strong className="whitespace-nowrap text-[13px] tabular-nums text-white">{formatPrice(total(held))}</strong>}>
          {holders.length === 0 ? (
            <div className="grid min-h-44 place-content-center justify-items-center gap-1.5 text-center"><CircleCheck size={30} aria-hidden className="text-[#3ddc84]" /><p className="text-sm font-semibold text-white">Tout est rentré</p><p className={cn("text-xs", MUTED)}>Les espèces des livraisons s&apos;affichent ici, par livreur.</p></div>
          ) : (
            <ul className="-mx-1.5 max-h-72 space-y-1.5 overflow-y-auto px-1.5 [scrollbar-width:thin]">
              {holders.map((h) => (
                <li key={h.id} className="flex items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.035] p-2.5">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-bold", h.id ? "bg-linear-to-br from-[#ff9b70] to-[#d95926] text-[#1d0d05]" : "bg-white/10 text-[#dfe6f2]")}>{h.id ? h.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() : <Bike size={17} aria-hidden />}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold text-white">{h.name}</p><p className="text-[15px] font-extrabold tabular-nums text-white">{formatPrice(h.amount)}</p><p className={cn("text-[11px]", MUTED)}>{plural(h.payments.length, "livraison")}, depuis {duration((now - h.oldest) / 60_000)}</p></div>
                  <button type="button" disabled={busy} onClick={() => collect(h)} aria-label={`Argent reçu, ${h.name}`} className={cn(BUTTON, GREEN)}>{spin(`h${h.id}`) ? <Loader2 size={14} aria-hidden className="animate-spin" /> : <Check size={14} aria-hidden />}Reçu</button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section aria-label="Liste des paiements" className={cn("mt-2.5 overflow-hidden @6xl:mt-3.5", SURFACE)}>
        <div className="space-y-3 border-b border-white/[.07] p-3.5">
          <div className="grid grid-cols-2 gap-2 @2xl:flex">
            <SearchBox label="Rechercher un paiement" placeholder="Client, commande, livreur ou référence" value={search} onChange={apply(setSearch)} className="col-span-2 @2xl:flex-1" />
            <Picker label="Moyen de paiement" value={method} onChange={apply(setMethod)} options={[["", "Tous les moyens"], ...Object.entries(PAYMENTS)]} className="@2xl:w-40" />
            <Picker label="Date de commande" value={period} onChange={apply(setPeriod)} options={Object.entries(PERIODS)} className="@2xl:w-38" />
          </div>
          <div role="group" aria-label="Situation" className="-mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 py-0.5 [scrollbar-width:none] @2xl:flex-wrap">
            {[{ key: "" as const, count: scope.length }, ...tabs].map(({ key, count }) => (
              <button key={key} type="button" aria-pressed={key === view} onClick={() => { setView(key); setPage(1); }} className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors", key === view ? "bg-[#dfe6f2] text-ink" : "bg-white/6 text-[#c3cee0] hover:bg-white/12 hover:text-white")}>
                {key ? SITUATIONS[key].label : "Tous"}<span className={cn("rounded-full px-1.5 text-[10px] font-bold tabular-nums", key === view ? "bg-ink/12" : key ? SITUATIONS[key].tint : "bg-white/10")}>{count}</span>
              </button>
            ))}
          </div>
          {isFiltered && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p role="status" className={MUTED}><strong className="text-white">{plural(shown.length, "paiement")}</strong>, total {formatPrice(total(shown.map((r) => r.p)))}</p>
              <button type="button" onClick={() => showOnly("")} className="inline-flex items-center gap-1 font-semibold text-[#8ab8f5] hover:underline"><X size={13} aria-hidden />Tout afficher</button>
            </div>
          )}
        </div>

        {shown.length === 0 ? (
          <div className="grid justify-items-center gap-1.5 px-4 py-14 text-center">
            <span className={cn("mb-1 grid size-11 place-items-center rounded-xl bg-white/7", MUTED)}><Wallet size={20} aria-hidden /></span>
            <p className="text-sm font-semibold text-white">Aucun paiement ici</p>
            <p className={cn("text-xs", MUTED)}>{isFiltered ? "Essayez une autre situation, une autre date ou « Tout afficher »." : "Il s'affichera à la première commande."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[.06]">
            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((row) => {
              const { p, state } = row, { icon: Icon, color } = METHOD_STYLE[p.method] ?? METHOD_STYLE.cash_on_delivery;
              const next = NEXT_STEP[state], chat = messageTo(p, state), name = p.order?.customer_name ?? "Commande supprimée", courier = couriers[p.order?.delivery_agent_id ?? ""];
              return (
                <li key={p.id} className={cn("relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 p-3.5 transition-colors hover:bg-white/[.04] @2xl:grid-cols-[minmax(0,1fr)_7.5rem_13rem_9.5rem] @2xl:py-3", state === "refund" && "bg-[#ff6b6b]/[.07] shadow-[inset_3px_0_0_#ff6b6b]")}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: `${color}40`, boxShadow: `inset 0 0 0 1px ${color}` }}><Icon size={18} aria-hidden /></span>
                    <div className="min-w-0">
                      <button type="button" onClick={() => setOpen(p.id)} className="block max-w-full truncate text-left text-[13px] font-semibold text-white after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-green-light">{name}<span className="sr-only">, ouvrir le paiement</span></button>
                      <p className={cn("truncate text-[11px] tabular-nums", MUTED)}>{p.order?.order_number}</p>
                      <p className={cn("truncate text-[11px]", MUTED)}>{when(Date.parse(p.created_at), now)}</p>
                    </div>
                  </div>
                  <div className="text-right"><p className="whitespace-nowrap text-[13px] font-bold tabular-nums text-white">{formatPrice(p.amount)}</p><p className={cn("text-[11px]", MUTED)}>{PAYMENTS[p.method] ?? p.method}</p></div>
                  <div className="min-w-0 @2xl:pl-4"><span className={cn("inline-block max-w-full truncate rounded-full px-2.5 py-1 text-[11px] font-semibold", SITUATIONS[state].tint)}>{SITUATIONS[state].label}</span>{(state === "held" && courier ? courier : p.reference) && <p className={cn("mt-1 truncate text-[11px]", MUTED)}>{state === "held" && courier ? `Chez ${courier}` : p.reference}</p>}</div>
                  <div className="relative z-10 flex items-center justify-end gap-1.5">
                    {next && <button type="button" disabled={busy} onClick={() => advance(row)} aria-label={`${next.label}, ${name}`} className={cn(BUTTON, next.status === "paid" ? GREEN : QUIET)}>{spin(p.id) ? <Loader2 size={14} aria-hidden className="animate-spin" /> : next.status === "paid" ? <Check size={14} aria-hidden /> : <Undo2 size={14} aria-hidden />}{next.label}</button>}
                    {chat && <a href={chat} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${name} sur WhatsApp`} title="Écrire au client sur WhatsApp" className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#25D366]/14 text-[#5ff0a0] transition-colors hover:bg-[#25D366]/28"><MessageCircle size={16} aria-hidden /></a>}
                  </div>
                </li>
              );
            })}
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

      {/* Toujours visible, même en bas de la liste. */}
      <div aria-live="polite" className="sticky bottom-2 z-20 mt-3">
        {notice && (
          <div className={cn("mx-auto flex max-w-xl items-center gap-2.5 rounded-xl border border-white/12 px-3.5 py-2.5 text-xs font-medium text-white shadow-2xl shadow-black/60", notice.error ? "bg-[#4a1f2a]" : "bg-[#14502f]")}>
            {notice.error ? <CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff9d9d]" /> : <CircleCheck size={16} aria-hidden className="shrink-0 text-[#5ff0a0]" />}
            <p className="min-w-0 flex-1">{notice.text}</p>
            {notice.undo && <button type="button" disabled={busy} onClick={() => save("undo", [notice.undo!.id], notice.undo!.status, { text: "C'est annulé" })} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-white/14 px-2.5 font-semibold hover:bg-white/24"><RotateCcw size={13} aria-hidden />Annuler</button>}
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/10"><X size={14} aria-hidden /></button>
          </div>
        )}
      </div>
      {chosen && <PaymentSheet key={chosen.id} payment={chosen} courier={couriers[chosen.order?.delivery_agent_id ?? ""]} now={now} onClose={() => setOpen(null)} onDone={(text) => { setOpen(null); setNotice({ text }); router.refresh(); }} />}
    </div>
  );
}
