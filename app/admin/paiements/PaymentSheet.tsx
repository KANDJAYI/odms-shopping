"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, MessageCircle, X } from "lucide-react";
import { BUTTON, FIELD, GREEN, MUTED, QUIET } from "@/components/admin/dashboard/ui";
import { situation } from "@/lib/admin/payments";
import { adminSavePayments } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Payment, PaymentStatus } from "@/types";
import { PAYMENTS, when } from "../commandes/shared";
import { messageTo, METHOD_STYLE, SITUATIONS, waiting } from "./shared";

/** Fiche d'un paiement : statut, référence, client. */
export default function PaymentSheet({ payment, courier, now, onClose, onDone }: { payment: Payment; courier?: string; now: number; onClose: () => void; onDone: (text: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  useEffect(() => { dialog.current?.showModal(); }, []);

  const { order, method } = payment, state = situation(payment), mobile = method !== "cash_on_delivery";
  const { icon: Icon, color } = METHOD_STYLE[method] ?? METHOD_STYLE.cash_on_delivery, chat = messageTo(payment, state);
  const unpaid = payment.status === "failed" || payment.status === "paid" || payment.status === "refunded" ? waiting(method) : payment.status;
  const choices: [PaymentStatus, string][] = [[unpaid, "Pas encore reçu"], ["paid", "Reçu"], ...(mobile || payment.status === "failed" ? [["failed", "Échoué"] as [PaymentStatus, string]] : []), ["refunded", "Remboursé"]];
  const facts = [
    ["Commande passée", when(Date.parse(payment.created_at), now)],
    ...(payment.paid_at ? [["Argent reçu", when(Date.parse(payment.paid_at), now)]] : []),
    ...(order?.customer_phone ? [["Téléphone", order.customer_phone]] : []),
    ...(courier ? [["Livreur", courier]] : []),
  ];

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget), status = form.get("status") as PaymentStatus;
    setError("");
    start(async () => {
      const result = await adminSavePayments([payment.id], { ...(status !== payment.status && { status }), reference: String(form.get("reference") ?? "") }).catch((): { error?: string } => ({ error: "connexion impossible, réessayez." }));
      if (result.error) setError(result.error);
      else onDone(`${order?.customer_name ?? "Paiement"} : modifications enregistrées`);
    });
  };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="payment-title" className="m-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-white/10 bg-[#0e172a] text-[#dfe6f2] shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/[.07] bg-[#111b31] px-4 py-3">
        <h2 id="payment-title" className="truncate text-base font-bold text-white">{order?.customer_name ?? "Commande supprimée"}</h2>
        <button type="button" onClick={onClose} aria-label="Fermer" className="grid size-9 shrink-0 place-items-center rounded-lg text-[#c3cee0] hover:bg-white/10 hover:text-white"><X size={18} aria-hidden /></button>
      </header>
      <div className="space-y-5 p-4">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-linear-to-br from-[#1b2946] to-[#0d1629] p-5">
          <span aria-hidden className="absolute -right-10 -top-12 size-40 rounded-full opacity-35 blur-2xl" style={{ background: color }} />
          <div className="relative flex items-center gap-2 text-xs font-semibold text-white"><Icon size={17} aria-hidden />{PAYMENTS[method] ?? method}</div>
          <p className="relative mt-5 text-3xl font-extrabold tracking-tight text-white">{formatPrice(payment.amount)}</p>
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2"><span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", SITUATIONS[state].tint)}>{SITUATIONS[state].label}</span><span className="text-[11px] tabular-nums text-[#c3cee0]">{order?.order_number}</span></div>
        </div>
        <dl className="space-y-2 text-[13px]">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className={MUTED}>{k}</dt><dd className="text-right font-semibold text-white">{v}</dd></div>)}</dl>
        <form onSubmit={submit} className="space-y-5 border-t border-white/[.07] pt-5">
          <fieldset>
            <legend className="mb-1.5 text-xs font-semibold">Où en est l&apos;argent ?</legend>
            <div className="grid grid-cols-2 gap-2">
              {choices.map(([value, label]) => (
                <label key={value} className="flex h-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 px-2 text-xs font-semibold transition-colors hover:border-white/30 has-checked:border-[#3ddc84] has-checked:bg-[#3ddc84]/14 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-green-light">
                  <input type="radio" name="status" value={value} defaultChecked={payment.status === value} className="sr-only" />{label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block"><span className="mb-1.5 block text-xs font-semibold">{mobile ? "Numéro qui a payé, ou référence du transfert" : "Note"}</span><input name="reference" maxLength={80} defaultValue={payment.reference ?? ""} placeholder={mobile ? "Dans le SMS de confirmation" : "Facultatif"} autoComplete="off" className={cn(FIELD, "h-10")} /></label>
          {error && <p role="alert" className="text-xs font-semibold text-[#ff9d9d]">Non enregistré : {error}</p>}
          <button type="submit" disabled={busy} className={cn(BUTTON, GREEN, "h-11 w-full text-[13px]")}>{busy ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Check size={15} aria-hidden />}Enregistrer</button>
        </form>
        <div className="grid grid-cols-2 gap-2">
          {chat && <a href={chat} target="_blank" rel="noopener noreferrer" className={cn(BUTTON, "h-10 bg-[#25D366]/16 text-[#6ff0a8] hover:bg-[#25D366]/28")}><MessageCircle size={15} aria-hidden />Écrire au client</a>}
          {order && <Link href={`/admin/commandes/${order.id}`} className={cn(BUTTON, QUIET, "h-10")}>Voir la commande<ArrowRight size={14} aria-hidden /></Link>}
        </div>
      </div>
    </dialog>
  );
}
