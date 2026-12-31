"use client";

import { useState, useTransition, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Check, CircleAlert, CircleCheck, Copy, CreditCard, History, Loader2, Mail, MapPin, MessageCircle, MessageSquareText, Navigation, NotebookPen, Package, Phone, Printer, ShoppingBag, User, X,
} from "lucide-react";
import { Glow, MUTED, SURFACE } from "@/components/admin/dashboard/ui";
import { clock, duration, LATE_AFTER_MINUTES, shortDate } from "@/lib/admin/dashboard";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { adminUpdateOrderNote, adminUpdateOrderStatus, adminUpdatePaymentStatus } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Order, OrderStatus, PaymentStatus } from "@/types";
import { confirmStatus, NEXT, PAYMENTS, PillSelect, STEPS, TINT, when, whatsApp } from "../shared";
import Receipt from "./Receipt";

const PAYMENT_STATUS: Record<PaymentStatus, string> = { pending: "En attente", paid: "Payé", failed: "Échoué", refunded: "Remboursé", cash_on_delivery: "À la livraison" };
const PAYMENT_TINT: Record<PaymentStatus, string> = { pending: TINT.pending, paid: TINT.delivered, failed: TINT.cancelled, refunded: TINT.returned, cash_on_delivery: TINT.confirmed };
const BUTTON = "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60";
const QUIET = "border border-white/12 bg-white/6 text-white hover:bg-white/14";
const GREEN = "bg-green-deep text-white hover:bg-green";

type Result = { error?: string };
const offline = (): Result => ({ error: "connexion impossible, réessayez." });

function Panel({ title, icon: Icon, action, className, children }: { title: string; icon: typeof User; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("min-w-0 p-3.5", SURFACE, className)}>
      <div className="mb-3 flex min-h-7 items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-white"><Icon size={15} aria-hidden className="text-[#5ff0a0]" />{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Money({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3 text-xs"><dt className={MUTED}>{label}</dt><dd className="font-semibold tabular-nums text-white">{value}</dd></div>;
}

/** Les six étapes, avec la date à laquelle chacune a été franchie. */
function Steps({ order, status }: { order: Order; status: OrderStatus }) {
  const current = STEPS.indexOf(status);
  const reached = (step: OrderStatus) => (order.tracking ?? []).filter((t) => t.status === step).map((t) => Date.parse(t.created_at)).sort((a, b) => b - a)[0];
  return (
    <ol className="grid grid-cols-6">
      {STEPS.map((step, i) => {
        const done = i <= current, at = done ? reached(step) ?? (i === 0 ? Date.parse(order.created_at) : undefined) : undefined;
        return (
          <li key={step} aria-current={i === current ? "step" : undefined} className="relative flex flex-col items-center px-0.5 text-center">
            {i > 0 && <span aria-hidden className={cn("absolute right-1/2 top-3 h-0.5 w-full", done ? "bg-[#3ddc84]" : "bg-white/10")} />}
            <span className={cn("relative grid size-6 place-items-center rounded-full text-[11px] font-bold", done ? "bg-[#3ddc84] text-[#06210f]" : "bg-[#25324f] text-[#c3cee0]", i === current && "ring-4 ring-[#3ddc84]/25")}>{done ? <Check size={13} strokeWidth={3} aria-hidden /> : i + 1}</span>
            <span className={cn("mt-2 text-[11px] font-semibold leading-tight @max-2xl:text-[10px]", done ? "text-white" : MUTED)}>{ORDER_STATUS_LABELS[step]}</span>
            {at !== undefined && <span className={cn("mt-0.5 text-[10px] leading-tight @max-2xl:hidden", MUTED)}>{shortDate(at)}<br />{clock(at)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderDetailClient({ order, now }: { order: Order; now: number }) {
  const router = useRouter();
  const [status, setStatus] = useState(order.order_status);
  const [payment, setPayment] = useState(order.payment_status);
  const [note, setNote] = useState(order.admin_note ?? "");
  const [savedNote, setSavedNote] = useState(order.admin_note ?? "");
  const [notice, setNotice] = useState<{ text: string; error?: boolean; tell?: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, startSaving] = useTransition();

  const save = (action: () => Promise<Result>, done: () => void) => {
    setNotice(null);
    startSaving(async () => {
      const { error } = await action().catch(offline);
      if (error) return setNotice({ text: `Rien n'a été modifié : ${error}`, error: true });
      done();
      router.refresh();
    });
  };
  const changeStatus = (next: OrderStatus) => {
    if (confirmStatus(order, next)) save(() => adminUpdateOrderStatus(order.id, next), () => { setStatus(next); setNotice({ text: `Commande : ${ORDER_STATUS_LABELS[next]}`, tell: true }); });
  };
  const changePayment = (next: PaymentStatus) => save(() => adminUpdatePaymentStatus(order.id, next), () => { setPayment(next); setNotice({ text: `Paiement : ${PAYMENT_STATUS[next]}` }); });
  const saveNote = () => save(() => adminUpdateOrderNote(order.id, note.trim()), () => { setSavedNote(note); setNotice({ text: "Note enregistrée" }); });

  const live = { ...order, order_status: status };
  const at = Date.parse(order.created_at), minutes = Math.max(0, (now - at) / 60_000);
  const late = status === "pending" && minutes >= LATE_AFTER_MINUTES, closed = status === "cancelled" || status === "returned";
  const next = NEXT[status], items = order.items ?? [];
  const history = (order.tracking ?? []).slice().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const place = [order.delivery_district, order.delivery_city].filter(Boolean).join(", ");
  const address = [place, order.delivery_address_details, order.delivery_landmark && `Repère : ${order.delivery_landmark}`].filter(Boolean).join("\n");
  const target = order.delivery_latitude != null && order.delivery_longitude != null ? `${order.delivery_latitude},${order.delivery_longitude}` : `${place}, Gabon`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${order.customer_name}\n${order.customer_phone}\n${address}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { setNotice({ text: "La copie est bloquée par votre navigateur.", error: true }); }
  };

  // Ce qui mérite une action, au-delà de l'étape suivante.
  const advice = late ? { text: `Cette commande attend votre confirmation depuis ${duration(minutes)}.`, red: true }
    : status === "delivered" && payment !== "paid" && payment !== "refunded" ? { text: "Commande livrée, mais le paiement n'est pas encore marqué comme reçu.", label: "Paiement reçu", to: "paid" as const }
    : closed && payment === "paid" ? { text: `Commande ${ORDER_STATUS_LABELS[status].toLowerCase()} alors qu'elle est payée : pensez à rembourser le client.`, label: "Client remboursé", to: "refunded" as const, red: true }
    : null;

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <Receipt order={order} paid={payment === "paid"} />
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/admin/commandes" aria-label="Retour aux commandes" title="Retour aux commandes" className={cn("grid size-9 shrink-0 place-items-center rounded-lg", QUIET)}><ArrowLeft size={16} aria-hidden /></Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold tracking-tight text-white">{order.customer_name}</h1>
            <p className={cn("text-xs", MUTED)}><span className="whitespace-nowrap">{order.order_number}</span>, <span className="whitespace-nowrap">{when(at, now)}</span></p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <a href={`tel:${order.customer_phone.replace(/[^\d+]/g, "")}`} className={cn(BUTTON, QUIET)}><Phone size={14} aria-hidden />Appeler</a>
          <a href={whatsApp(live)} target="_blank" rel="noopener noreferrer" className={cn(BUTTON, "bg-[#25D366]/16 text-[#5ff0a0] hover:bg-[#25D366]/28")}><MessageCircle size={14} aria-hidden />WhatsApp</a>
          <button type="button" onClick={() => window.print()} className={cn(BUTTON, QUIET)}><Printer size={14} aria-hidden />Imprimer</button>
        </div>
      </header>

      <div aria-live="polite">
        {notice && (
          <div className={cn("mb-2.5 flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs text-white", notice.error ? "bg-[#3b1d25]" : "bg-[#12402b]")}>
            {notice.error ? <CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" /> : <CircleCheck size={16} aria-hidden className="shrink-0 text-[#5ff0a0]" />}
            <p className="min-w-0 flex-1 font-semibold">{notice.text}</p>
            {notice.tell && <a href={whatsApp(live)} target="_blank" rel="noopener noreferrer" className="shrink-0 font-semibold text-[#5ff0a0] hover:underline">Prévenir le client</a>}
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/10"><X size={14} aria-hidden /></button>
          </div>
        )}
      </div>

      <section aria-label="Avancement" className={cn("p-3.5", SURFACE, (late || closed) && "border-[#ff6b6b]/50")}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <PillSelect label="Statut de la commande" value={status} options={ORDER_STATUS_LABELS} tint={TINT[status]} disabled={busy} onChange={(value) => changeStatus(value as OrderStatus)} />
          {next && (
            <button type="button" disabled={busy} onClick={() => changeStatus(next.status)} title={`Passer à « ${ORDER_STATUS_LABELS[next.status]} »`} className={cn(BUTTON, GREEN)}>
              {busy ? <Loader2 size={14} aria-hidden className="animate-spin" /> : status === "pending" ? <CircleCheck size={14} aria-hidden /> : <ArrowRight size={14} aria-hidden />}{next.label}
            </button>
          )}
        </div>
        {closed ? <p className="rounded-lg bg-[#ff6b6b]/12 px-3 py-2.5 text-xs text-white">Commande {ORDER_STATUS_LABELS[status].toLowerCase()}. Ses articles ont été remis en stock.</p> : <Steps order={order} status={status} />}
        {advice && (
          <div className={cn("mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs text-white", advice.red ? "bg-[#ff6b6b]/14" : "bg-[#ffb35c]/14")}>
            <p className="flex min-w-0 flex-1 items-center gap-2"><CircleAlert size={15} aria-hidden className={cn("shrink-0", advice.red ? "text-[#ff8f8f]" : "text-[#ffc98a]")} />{advice.text}</p>
            {advice.to && <button type="button" disabled={busy} onClick={() => changePayment(advice.to)} className={cn(BUTTON, GREEN)}>{advice.label}</button>}
          </div>
        )}
      </section>

      <div className="mt-2.5 grid items-start gap-2.5 @2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] @6xl:gap-3.5">
        <div className="grid min-w-0 gap-2.5 @6xl:gap-3.5">
          <Panel title={`Articles (${items.reduce((total, item) => total + item.quantity, 0)})`} icon={ShoppingBag}>
            <ul className="divide-y divide-white/[.06]">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                  <span className="grid size-13 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">{item.product_image_url ? <Image src={item.product_image_url} alt="" width={52} height={52} className="size-full object-cover" /> : <Package size={20} aria-hidden className="text-ink" />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold leading-snug text-white">{item.product_name}</p>
                    {(item.color || item.size) && <p className="mt-1 flex flex-wrap gap-1">{[item.color, item.size && `Taille ${item.size}`].filter(Boolean).map((text) => <span key={text} className="rounded bg-white/9 px-1.5 py-0.5 text-[11px] font-medium text-[#dfe6f2]">{text}</span>)}</p>}
                    <p className={cn("mt-0.5 text-[11px] tabular-nums", MUTED)}>{item.quantity} x {formatPrice(item.unit_price)}</p>
                  </div>
                  <p className="whitespace-nowrap text-[13px] font-bold tabular-nums text-white">{formatPrice(item.total_price)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-1 space-y-1.5 border-t border-white/[.09] pt-3">
              <Money label="Sous-total" value={formatPrice(order.subtotal)} />
              <Money label="Livraison" value={order.delivery_fee ? formatPrice(order.delivery_fee) : "Offerte"} />
              {order.discount_amount > 0 && <Money label="Réduction" value={`- ${formatPrice(order.discount_amount)}`} />}
              <div className="flex items-baseline justify-between gap-3 pt-1"><dt className="text-[13px] font-semibold text-white">Total</dt><dd className="text-xl font-extrabold tabular-nums tracking-tight text-[#5ff0a0]">{formatPrice(order.total_amount)}</dd></div>
            </dl>
          </Panel>

          <Panel title="Historique" icon={History}>
            {history.length === 0 ? <p className={cn("text-xs", MUTED)}>Les changements de statut s&apos;afficheront ici.</p> : (
              <ol className="space-y-2">
                {history.map((t) => (
                  <li key={t.id} className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-baseline gap-2"><span aria-hidden className={cn("size-1.5 shrink-0 -translate-y-px rounded-full", t.status === "cancelled" || t.status === "returned" ? "bg-[#ff6b6b]" : "bg-[#3ddc84]")} />{ORDER_STATUS_LABELS[t.status] ?? t.message}</span>
                    <time dateTime={t.created_at} className={cn("shrink-0 tabular-nums", MUTED)}>{when(Date.parse(t.created_at), now)}</time>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="grid min-w-0 gap-2.5 @6xl:gap-3.5">
          <Panel title="Livraison" icon={MapPin} action={<button type="button" onClick={copy} aria-label="Copier l'adresse pour le livreur" title="Copier le nom, le téléphone et l'adresse" className={cn(BUTTON, QUIET, "h-7 px-2")}>{copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}{copied ? "Copié" : "Copier"}</button>}>
            <p className="text-[13px] font-semibold text-white">{place}</p>
            {order.delivery_address_details && <p className="mt-0.5 break-words text-xs">{order.delivery_address_details}</p>}
            {order.delivery_landmark && <p className={cn("mt-0.5 break-words text-xs", MUTED)}>Repère : {order.delivery_landmark}</p>}
            {order.estimated_delivery_date && !closed && status !== "delivered" && <p className={cn("mt-2 text-xs", MUTED)}>Prévue le <strong className="text-white">{shortDate(Date.parse(order.estimated_delivery_date))}</strong></p>}
            {order.customer_note && <div className="mt-2.5 flex gap-2 rounded-lg bg-[#ffb35c]/14 px-2.5 py-2 text-xs text-white"><MessageSquareText size={14} aria-hidden className="mt-0.5 shrink-0 text-[#ffc98a]" /><p className="min-w-0 break-words"><span className="block font-semibold">Message du client</span>{order.customer_note}</p></div>}
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`} target="_blank" rel="noopener noreferrer" className={cn(BUTTON, QUIET, "mt-3 w-full")}><Navigation size={14} aria-hidden />Voir sur la carte</a>
          </Panel>

          <Panel title="Client" icon={User}>
            <ul className="space-y-1.5 text-xs">
              <li className="flex items-center gap-2"><Phone size={13} aria-hidden className={MUTED} /><span className="tabular-nums">{order.customer_phone}</span></li>
              {order.customer_email && <li className="flex min-w-0 items-center gap-2"><Mail size={13} aria-hidden className={cn("shrink-0", MUTED)} /><a href={`mailto:${order.customer_email}`} className="truncate hover:underline">{order.customer_email}</a></li>}
            </ul>
          </Panel>

          <Panel title="Paiement" icon={CreditCard}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-white">{PAYMENTS[order.payment_method] ?? order.payment_method}</p>
              <PillSelect label="Statut du paiement" value={payment} options={PAYMENT_STATUS} tint={PAYMENT_TINT[payment]} disabled={busy} onChange={(value) => changePayment(value as PaymentStatus)} />
            </div>
          </Panel>

          <Panel title="Note interne" icon={NotebookPen}>
            <label htmlFor="note" className={cn("mb-1.5 block text-[11px]", MUTED)}>Le client ne la voit jamais.</label>
            <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Ex. : rappeler avant de livrer" className="w-full resize-y rounded-lg border border-white/10 bg-[#0b1326] px-3 py-2 text-xs text-white outline-none scheme-dark placeholder:text-[#8d9bb3] hover:border-white/25 focus-visible:ring-2 focus-visible:ring-green-light" />
            <button type="button" onClick={saveNote} disabled={busy || note === savedNote} className={cn(BUTTON, GREEN, "mt-1.5 w-full")}>Enregistrer la note</button>
          </Panel>
        </div>
      </div>
    </div>
  );
}
