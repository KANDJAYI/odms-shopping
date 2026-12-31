"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { Check, CircleAlert, EyeOff, Heart, Loader2, Mail, MessageCircle, Package, Quote, Star, ThumbsDown, Trash2, Trophy, X } from "lucide-react";
import Notice, { type NoticeData } from "@/components/admin/Notice";
import { BUTTON, Glow, GREEN, MUTED, Panel, QUIET, SearchBox, SURFACE } from "@/components/admin/dashboard/ui";
import { ago } from "@/lib/admin/customers";
import { adminDeleteReview, adminUpdateReviewApproval } from "@/lib/supabase/actions";
import { cn, getClientWhatsAppUrl } from "@/lib/utils";
import type { Review } from "@/types";
import { Avatar } from "../clients/parts";

const GOLD = "#ffc94d", PAGE = 18;
type View = "pending" | "approved" | "all";
const plural = (n: number, word: string) => `${n} ${word}`;
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const average = (list: Review[]) => (list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0);
const note = (value: number) => value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const author = (r: Review) => [r.profile?.first_name, r.profile?.last_name].filter(Boolean).join(" ") || "Client";

/** Étoiles remplies au dixième près. */
function Stars({ value, size }: { value: number; size: number }) {
  const row = (filled: boolean) => [1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} aria-hidden fill={filled ? GOLD : "rgb(255 255 255 / .1)"} stroke={filled ? GOLD : "rgb(255 255 255 / .16)"} className="shrink-0" />);
  return (
    <span role="img" aria-label={`${value.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} sur 5`} className="relative inline-flex">
      <span className="flex gap-0.5">{row(false)}</span>
      <span className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden" style={{ width: `${(value / 5) * 100}%` }}>{row(true)}</span>
    </span>
  );
}

function ReviewCard({ review: r, now, busy, spinning, onApprove, onDelete }: { review: Review; now: number; busy: boolean; spinning: boolean; onApprove: (value: boolean) => void; onDelete: () => void }) {
  const name = author(r), sad = r.rating <= 2, product = r.product?.name ?? "Article supprimé";
  const hello = sad ? `Bonjour ${name}, ici Odm's Shopping. Nous sommes désolés que « ${product} » ne vous ait pas plu. Que pouvons-nous faire pour vous ?` : `Bonjour ${name}, ici Odm's Shopping. Merci beaucoup pour votre avis sur « ${product} » !`;
  return (
    <li className={cn("relative mb-2.5 break-inside-avoid overflow-hidden p-4 @6xl:mb-3.5", SURFACE, !r.is_approved && (sad ? "border-[#ff6b6b]/45" : "border-[#ffc94d]/40"))}>
      <Quote size={84} aria-hidden fill="currentColor" className="absolute -right-3 -top-4 rotate-180 text-white/[.035]" />
      <div className="relative flex items-center justify-between gap-3"><Stars value={r.rating} size={17} /><span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", r.is_approved ? "bg-[#3ddc84]/16 text-[#6ff0a8]" : "bg-[#ffc94d]/18 text-[#ffdc85]")}>{r.is_approved ? "Validé" : "À valider"}</span></div>
      <p className={cn("relative mt-3 whitespace-pre-wrap wrap-anywhere leading-relaxed", r.comment ? "text-[15px] text-white" : cn("text-xs italic", MUTED))}>{r.comment || "Une note, sans commentaire."}</p>
      <div className="relative mt-4 flex items-center gap-2.5"><Avatar customer={{ key: r.user_id ?? name, name, active: true }} className="size-9 text-xs" /><div className="min-w-0"><p className="truncate text-[13px] font-bold text-white">{name}</p><p className={cn("text-[11px]", MUTED)}>{ago(Date.parse(r.created_at), now)}{r.order_id && ", achat vérifié"}</p></div></div>
      <div className="relative mt-3.5 flex items-center gap-2.5 rounded-xl bg-white/[.045] p-2">
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white text-ink">{r.product?.main_image_url ? <Image src={r.product.main_image_url} alt="" width={40} height={40} className="size-full object-cover" /> : <Package size={16} aria-hidden />}</span>
        <p className="line-clamp-2 min-w-0 text-xs font-medium leading-snug text-[#dfe6f2]">{product}</p>
      </div>
      <div className="relative mt-3.5 flex items-center gap-1.5">
        <button type="button" disabled={busy} onClick={() => onApprove(!r.is_approved)} aria-label={`${r.is_approved ? "Retirer" : "Valider"} l'avis de ${name}`} className={cn(BUTTON, r.is_approved ? QUIET : GREEN, "flex-1")}>{spinning ? <Loader2 size={14} aria-hidden className="animate-spin" /> : r.is_approved ? <EyeOff size={14} aria-hidden /> : <Check size={14} aria-hidden />}{r.is_approved ? "Retirer" : "Valider"}</button>
        {r.profile?.phone ? <a href={getClientWhatsAppUrl(r.profile.phone, hello)} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${name} sur WhatsApp`} title="Écrire sur WhatsApp" className="grid size-9 place-items-center rounded-lg bg-[#25D366]/14 text-[#5ff0a0] transition-colors hover:bg-[#25D366]/28"><MessageCircle size={16} aria-hidden /></a>
          : r.profile?.email && <a href={`mailto:${r.profile.email}?subject=${encodeURIComponent("Votre avis sur Odm's Shopping")}&body=${encodeURIComponent(hello)}`} aria-label={`Écrire à ${name} par email`} title="Écrire par email" className={cn(BUTTON, QUIET, "size-9 px-0")}><Mail size={15} aria-hidden /></a>}
        <button type="button" disabled={busy} onClick={onDelete} aria-label={`Supprimer l'avis de ${name}`} title="Supprimer" className={cn(BUTTON, QUIET, "size-9 px-0 text-[#ff9d9d]")}><Trash2 size={15} aria-hidden /></button>
      </div>
    </li>
  );
}

export default function ReviewsWall({ reviews, failed, now }: { reviews: Review[]; failed: boolean; now: number }) {
  const waiting = reviews.filter((r) => !r.is_approved).length;
  const [view, setView] = useState<View>(waiting ? "pending" : "all");
  const [rating, setRating] = useState(0);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [target, setTarget] = useState("");
  const [busy, start] = useTransition();

  const mean = average(reviews), happy = reviews.filter((r) => r.rating >= 4).length, sad = reviews.filter((r) => r.rating <= 2).length;
  const products = useMemo(() => {
    const groups = new Map<string, Review[]>();
    for (const r of reviews) if (r.product) groups.set(r.product.id, [...(groups.get(r.product.id) ?? []), r]);
    return [...groups.values()].map((list) => ({ product: list[0].product!, count: list.length, mean: average(list) })).sort((a, b) => b.mean - a.mean || b.count - a.count);
  }, [reviews]);
  const words = plain(search).split(/\s+/).filter(Boolean);
  const scope = reviews.filter((r) => (!rating || r.rating === rating) && words.every((w) => plain(`${author(r)} ${r.product?.name ?? ""} ${r.comment ?? ""}`).includes(w)));
  const inView = (r: Review, v: View) => v === "all" || r.is_approved === (v === "approved");
  const shown = scope.filter((r) => inView(r, view)), filtered = view !== "all" || rating > 0 || words.length > 0;

  const run = (id: string, action: () => Promise<{ error?: string }>, done: NoticeData) => {
    setTarget(id); setNotice(null);
    start(async () => {
      const { error } = await action().catch((): { error?: string } => ({ error: "connexion impossible, réessayez." }));
      setNotice(error ? { text: `Non enregistré : ${error}`, error: true } : done);
    });
  };
  const approve = (r: Review, value: boolean) => run(r.id, () => adminUpdateReviewApproval(r.id, value), {
    text: `Avis de ${author(r)} ${value ? "validé" : "retiré"}`, undo: () => run(r.id, () => adminUpdateReviewApproval(r.id, !value), { text: "C'est annulé" }),
  });
  const remove = (r: Review) => { if (window.confirm(`Supprimer définitivement l'avis de ${author(r)} ?`)) run(r.id, () => adminDeleteReview(r.id), { text: `Avis de ${author(r)} supprimé` }); };

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5"><h1 className="text-xl font-extrabold tracking-tight text-white">Avis clients</h1><p className={cn("mt-0.5 text-xs", MUTED)}>{failed ? "Lecture impossible." : waiting ? `${plural(waiting, "avis")} à valider.` : reviews.length ? "Tous les avis sont traités." : "Aucun avis pour l'instant."}</p></header>
      {failed && <p role="alert" className="mb-3 flex items-center gap-2.5 rounded-xl border border-[#ff6b6b]/45 bg-[#3b1d25] px-3.5 py-3 text-xs text-white"><CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" />Les avis n&apos;ont pas pu être lus. Rechargez la page.</p>}

      {reviews.length === 0 ? !failed && (
        <section className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-linear-to-br from-[#2b2440] via-[#141d36] to-[#0c1528] px-5 py-16 text-center">
          <span aria-hidden className="absolute left-1/2 top-0 -z-10 h-64 w-96 -translate-x-1/2 rounded-full bg-[#ffc94d]/18 blur-3xl" />
          <div aria-hidden className="mx-auto flex items-end justify-center gap-2">{[34, 46, 64, 46, 34].map((s, i) => <Star key={i} size={s} fill={GOLD} stroke={GOLD} className="drop-shadow-[0_0_18px_rgb(255_201_77/.45)]" />)}</div>
          <h2 className="mt-7 text-xl font-extrabold text-white">Vos premiers avis arriveront ici</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#c3cee0]">Le site ne propose pas encore aux clients de noter leurs achats. Dès que ce sera le cas, vous lirez et validerez leurs avis sur cette page.</p>
        </section>
      ) : <>
        <div className="grid gap-2.5 @3xl:grid-cols-12 @6xl:gap-3.5">
          <section aria-label="Note moyenne" className="relative isolate flex flex-col items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-linear-to-br from-[#3a2f1c] via-[#1b1f33] to-[#0e172a] p-5 text-center shadow-lg shadow-black/25 @3xl:col-span-4">
            <span aria-hidden className="absolute -top-16 left-1/2 -z-10 size-60 -translate-x-1/2 rounded-full bg-[#ffc94d]/25 blur-3xl" />
            <p className="text-6xl font-black leading-none tracking-tighter text-white">{note(mean)}<span className="text-xl font-bold tracking-normal text-white/60"> / 5</span></p>
            <div className="mt-4"><Stars value={mean} size={28} /></div>
            <p className="mt-3 text-xs text-[#e6dcc6]">sur {plural(reviews.length, "avis")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 text-[11px] font-semibold"><span className="inline-flex items-center gap-1.5 rounded-full bg-[#3ddc84]/16 px-2.5 py-1 text-[#6ff0a8]"><Heart size={12} aria-hidden />{happy} content{happy > 1 && "s"}</span>{sad > 0 && <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ff6b6b]/18 px-2.5 py-1 text-[#ffb0b0]"><ThumbsDown size={12} aria-hidden />{sad} déçu{sad > 1 && "s"}</span>}</div>
          </section>
          <Panel title="Toutes les notes" icon={Star} className="@3xl:col-span-4">
            <ul className="space-y-1">
              {[5, 4, 3, 2, 1].map((n) => { const count = reviews.filter((r) => r.rating === n).length; return (
                <li key={n}><button type="button" aria-pressed={rating === n} onClick={() => { setRating(rating === n ? 0 : n); setView("all"); setLimit(PAGE); }} aria-label={`${n} étoile${n > 1 ? "s" : ""} : ${count} avis`} className="flex h-9 w-full items-center gap-3 rounded-lg px-2 text-xs transition-colors hover:bg-white/7 aria-pressed:bg-white/12">
                  <span className="flex w-7 shrink-0 items-center gap-1 font-bold text-white">{n}<Star size={12} aria-hidden fill={GOLD} stroke={GOLD} /></span>
                  <span aria-hidden className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/8"><span className="block h-full rounded-full bg-linear-to-r from-[#d99a1c] to-[#ffc94d] transition-[width] duration-500" style={{ width: `${(count / reviews.length) * 100}%` }} /></span>
                  <span className="w-7 text-right font-bold tabular-nums text-white">{count}</span>
                </button></li>
              ); })}
            </ul>
          </Panel>
          <Panel title="Les mieux notés" icon={Trophy} className="@3xl:col-span-4">
            <ol className="space-y-2.5">{products.slice(0, 4).map((p) => (
              <li key={p.product.id} className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white text-ink">{p.product.main_image_url ? <Image src={p.product.main_image_url} alt="" width={40} height={40} className="size-full object-cover" /> : <Package size={16} aria-hidden />}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white">{p.product.name}</span><span className={cn("text-[11px]", MUTED)}>{plural(p.count, "avis")}</span></span><span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-extrabold tabular-nums text-white">{note(p.mean)}<Star size={13} aria-hidden fill={GOLD} stroke={GOLD} /></span></li>
            ))}</ol>
          </Panel>
        </div>

        <section aria-label="Liste des avis" className="mt-2.5 @6xl:mt-3.5">
          <div className={cn("mb-2.5 flex flex-wrap items-center gap-2.5 p-3 @6xl:mb-3.5", SURFACE)}>
            <div role="group" aria-label="Avis affichés" className="flex rounded-lg border border-white/10 bg-[#0b1326] p-0.5">
              {([["pending", "À valider"], ["approved", "Validés"], ["all", "Tous"]] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => { setView(key); setLimit(PAGE); }} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors", view === key ? "bg-[#dfe6f2] text-ink" : "text-[#c3cee0] hover:text-white")}>{label}<span className="tabular-nums opacity-70">{scope.filter((r) => inView(r, key)).length}</span></button>)}
            </div>
            <SearchBox label="Rechercher un avis" placeholder="Client, article ou mot" value={search} onChange={(v) => { setSearch(v); setLimit(PAGE); }} className="min-w-52 flex-1" />
            {rating > 0 && <button type="button" onClick={() => setRating(0)} className={cn(BUTTON, QUIET)}>{rating} étoile{rating > 1 ? "s" : ""}<X size={13} aria-hidden /></button>}
          </div>
          {shown.length === 0 ? (
            <div className={cn("grid justify-items-center gap-1.5 px-4 py-14 text-center", SURFACE)}><Check size={28} aria-hidden className="text-[#3ddc84]" /><p className="text-sm font-semibold text-white">{view === "pending" && !rating && !words.length ? "Tout est validé" : "Aucun avis ici"}</p>{filtered && <button type="button" onClick={() => { setView("all"); setRating(0); setSearch(""); }} className="text-xs font-semibold text-[#8ab8f5] hover:underline">Voir tous les avis</button>}</div>
          ) : (
            <ul className="gap-2.5 @2xl:columns-2 @5xl:columns-3 @6xl:gap-3.5">{shown.slice(0, limit).map((r) => <ReviewCard key={r.id} review={r} now={now} busy={busy} spinning={busy && target === r.id} onApprove={(v) => approve(r, v)} onDelete={() => remove(r)} />)}</ul>
          )}
          {shown.length > limit && <div className="mt-1 text-center"><button type="button" onClick={() => setLimit(limit + PAGE)} className={cn(BUTTON, QUIET, "h-10 px-5")}>Voir plus d&apos;avis</button></div>}
        </section>
      </>}
      <Notice notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
}
