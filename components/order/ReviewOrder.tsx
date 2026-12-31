"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { CircleCheck, Loader2, Package, Pencil, Star } from "lucide-react";
import Stars from "@/components/product/Stars";
import { getOrderReviews, submitReview } from "@/lib/supabase/actions";
import { cn } from "@/lib/utils";
import type { OrderReview } from "@/types";

const WORDS = ["", "Très déçu", "Déçu", "Correct", "Bien", "Excellent"];

/** Le client note les articles de sa commande livrée. */
export default function ReviewOrder({ number, contact }: { number: string; contact: string }) {
  const [items, setItems] = useState<OrderReview[]>([]);
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    getOrderReviews(number, contact).then((list) => { if (live) setItems(list); }).catch(() => {});
    return () => { live = false; };
  }, [number, contact]);

  // Lien « Donner mon avis » : la page descend ici dès que les articles sont là.
  const ready = items.length > 0;
  useEffect(() => { if (ready && window.location.hash === "#avis") box.current?.scrollIntoView({ block: "start" }); }, [ready]);

  if (!ready) return null;
  return (
    <section ref={box} id="avis" aria-labelledby="titre-avis" className="scroll-mt-24 overflow-hidden rounded-3xl bg-night text-white">
      <div className="relative isolate overflow-hidden px-5 pb-6 pt-7 md:px-8">
        <span aria-hidden className="absolute -right-10 -top-24 -z-10 size-72 rounded-full bg-[#ffc94d]/25 blur-3xl" />
        <h3 id="titre-avis" className="text-2xl font-bold tracking-tight">Alors, ça vous plaît ?</h3>
        <p className="mt-1.5 text-white/75">Touchez les étoiles. Votre avis aide les autres clients.</p>
      </div>
      <ul className="grid gap-2 px-2 pb-2">
        {items.map((item) => <Item key={item.product_id} item={item} number={number} contact={contact} onSaved={(saved) => setItems((all) => all.map((i) => (i.product_id === saved.product_id ? saved : i)))} />)}
      </ul>
    </section>
  );
}

function Item({ item, number, contact, onSaved }: { item: OrderReview; number: string; contact: string; onSaved: (item: OrderReview) => void }) {
  const [editing, setEditing] = useState(!item.rating);
  const [rating, setRating] = useState(item.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(item.comment ?? "");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const lit = hover || rating;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const result = await submitReview(number, contact, item.product_id, rating, comment).catch((): { error?: string } => ({ error: "Connexion impossible. Réessayez." }));
      if (result.error) return setError(result.error);
      onSaved({ ...item, rating, comment: comment.trim() || null, is_approved: item.is_approved && rating === item.rating && comment.trim() === (item.comment ?? "") });
      setEditing(false);
    });
  };

  return (
    <li className="rounded-2xl bg-white p-4 text-ink md:p-6">
      <div className="flex items-center gap-4">
        <span className="relative grid h-[4.5rem] w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">{item.image ? <Image src={item.image} alt="" fill sizes="64px" className="object-cover" /> : <Package className="text-slate-400" aria-hidden />}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{item.name}</p>
          {!editing && <Stars value={rating} size={19} light className="mt-2" />}
        </div>
        {!editing && <button type="button" onClick={() => setEditing(true)} aria-label={`Modifier mon avis sur ${item.name}`} title="Modifier" className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-300 hover:border-ink"><Pencil size={17} aria-hidden /></button>}
      </div>
      {editing ? (
        <form onSubmit={send} className="mt-4">
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <legend className="sr-only">Votre note pour {item.name}</legend>
            <span className="-ml-1.5 flex" onPointerLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(n); }} className="cursor-pointer rounded-lg p-1.5 transition-transform has-focus-visible:outline-2 has-focus-visible:outline-green hover:scale-110 active:scale-95">
                  <input type="radio" name={`note-${item.product_id}`} value={n} checked={rating === n} onChange={() => { setRating(n); setHover(0); }} className="sr-only" />
                  <span className="sr-only">{n} étoile{n > 1 && "s"}, {WORDS[n]}</span>
                  <Star size={30} aria-hidden fill={n <= lit ? "#F5A300" : "#EEF1F5"} stroke={n <= lit ? "#F5A300" : "#CBD5E1"} className="transition-colors" />
                </label>
              ))}
            </span>
            <span aria-hidden className="font-semibold">{WORDS[lit]}</span>
          </fieldset>
          {rating > 0 && (
            <div className="mt-3">
              <label><span className="sr-only">Votre commentaire</span><textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} rows={3} placeholder={rating <= 2 ? "Dites-nous ce qui n'a pas été, nous vous répondrons." : "La taille, la qualité, la livraison… (facultatif)"} className="field" /></label>
              {error && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-4 py-3 text-red-800">{error}</p>}
              <button disabled={busy} className={cn("btn btn-primary mt-3 max-sm:w-full")}>{busy ? <Loader2 size={18} aria-label="Envoi" className="animate-spin" /> : "Envoyer mon avis"}</button>
            </div>
          )}
        </form>
      ) : (
        <div className="mt-3">
          {item.comment && <p className="whitespace-pre-line text-slate-700 wrap-anywhere">{item.comment}</p>}
          <p role="status" className="mt-2 flex items-center gap-2 text-sm font-medium text-green-deep"><CircleCheck size={17} aria-hidden className="shrink-0" />{item.is_approved ? "Votre avis est publié. Merci !" : "Merci ! Votre avis sera publié après vérification."}</p>
        </div>
      )}
    </li>
  );
}
