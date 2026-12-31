import { BadgeCheck, Quote, Star } from "lucide-react";
import { GOLD, showRating } from "./Stars";
import Stars from "./Stars";
import { formatDate } from "@/lib/utils";
import type { PublicReviews } from "@/types";

/** Les avis validés d'un produit. Sans avis, la page n'affiche rien. */
export default function ProductReviews({ reviews }: { reviews: PublicReviews }) {
  const { counts, list } = reviews, total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const mean = counts.reduce((t, n, i) => t + n * (i + 1), 0) / total;
  return (
    <section id="avis" aria-labelledby="titre-avis" className="wrap scroll-mt-24 py-10 md:py-16">
      <div className="grid items-start gap-5 lg:grid-cols-[22rem_1fr] lg:gap-8">
        <div className="relative isolate overflow-hidden rounded-3xl bg-night p-7 text-white lg:sticky lg:top-24">
          <span aria-hidden className="absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-[#ffc94d]/25 blur-3xl" />
          <h2 id="titre-avis" className="text-xl font-bold tracking-tight">Ce qu&apos;en disent nos clients</h2>
          <p className="mt-6 text-6xl font-black leading-none tracking-tighter">{showRating(mean)}<span className="text-xl font-bold tracking-normal text-white/60"> / 5</span></p>
          <Stars value={mean} size={26} className="mt-4" />
          <p className="mt-2.5 text-sm text-white/75">sur {total} avis</p>
          <ul className="mt-6 space-y-2.5">
            {[5, 4, 3, 2, 1].map((n) => (
              <li key={n} className="flex items-center gap-3 text-sm">
                <span className="flex w-7 items-center gap-1 font-semibold"><span className="sr-only">Note </span>{n}<Star size={12} aria-hidden fill={GOLD} stroke={GOLD} /></span>
                <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-white/12"><span className="block h-full rounded-full bg-[#ffc94d]" style={{ width: `${(counts[n - 1] / total) * 100}%` }} /></span>
                <span className="w-8 text-right tabular-nums text-white/80">{counts[n - 1]}<span className="sr-only"> avis</span></span>
              </li>
            ))}
          </ul>
        </div>
        <ul className="gap-4 sm:columns-2">
          {list.map((r) => (
            <li key={r.id} className="card relative mb-4 break-inside-avoid overflow-hidden p-5">
              <Quote size={72} aria-hidden fill="currentColor" className="absolute -right-2 -top-3 rotate-180 text-slate-100" />
              <Stars value={r.rating} size={17} light className="relative" />
              {r.comment && <p className="relative mt-3 whitespace-pre-line leading-relaxed wrap-anywhere">{r.comment}</p>}
              <div className="relative mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <strong className="font-semibold">{r.author}</strong>
                <span className="text-text-secondary">{formatDate(r.created_at)}</span>
                {r.verified && <span className="inline-flex items-center gap-1 font-medium text-green-deep"><BadgeCheck size={15} aria-hidden />Achat vérifié</span>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
