"use client";

import { useEffect, useState, type RefObject } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Package, Search, X } from "lucide-react";
import { useProductSuggestions } from "@/hooks/useProductSuggestions";
import { formatPrice } from "@/lib/utils";

const RECENT_KEY = "odms-recent-searches";
const POPULAR = ["Nike", "iPhone", "Casque", "Montre", "Sac"];

function readRecent(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((s): s is string => typeof s === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

export default function SearchDialog({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const { results, ready, load } = useProductSuggestions(query);
  const active = query.trim().length >= 2;

  useEffect(() => {
    const dialog = ref.current;
    const refresh = () => { if (dialog?.open) { setRecent(readRecent()); void load(); } };
    dialog?.addEventListener("toggle", refresh);
    return () => dialog?.removeEventListener("toggle", refresh);
  }, [ref, load]);

  const close = () => ref.current?.close();
  const remember = (term: string) => {
    const kept = readRecent().filter((r) => r.toLowerCase() !== term.toLowerCase());
    try { localStorage.setItem(RECENT_KEY, JSON.stringify([term, ...kept].slice(0, 5))); } catch { /* stockage refusé */ }
  };
  const go = (term: string) => {
    const wanted = term.trim();
    if (!wanted) return;
    remember(wanted);
    close();
    router.push(`/recherche?q=${encodeURIComponent(wanted)}`);
  };

  const chips = (label: string, terms: string[]) => terms.length > 0 && (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm text-text-secondary">{label}</span>
      {terms.map((term) => (
        <button key={term} type="button" onClick={() => { setQuery(term); go(term); }} className="min-h-10 px-4 rounded-full border border-slate-300 text-[15px] font-medium hover:border-ink">{term}</button>
      ))}
    </div>
  );

  return (
    <dialog
      ref={ref} aria-label="Rechercher un produit"
      onClick={(e) => e.target === e.currentTarget && close()}
      className="m-0 w-full max-w-none max-h-dvh overflow-y-auto bg-white text-ink backdrop:bg-night/70"
    >
      <form onSubmit={(e) => { e.preventDefault(); go(query); }} role="search" className="wrap flex items-center gap-3 pt-5 md:pt-9 pb-4 md:pb-6">
        <Search size={26} className="shrink-0 text-green-deep" aria-hidden="true" />
        <input
          name="q" type="search" required autoFocus autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)}
          aria-label="Rechercher un produit, une marque ou une catégorie" placeholder="Chaussures, montre, iPhone…"
          className="flex-1 min-w-0 bg-transparent text-xl md:text-4xl font-semibold tracking-tight outline-none placeholder:text-slate-400"
        />
        <button className="btn btn-primary max-md:hidden">Rechercher</button>
        <button type="button" onClick={close} aria-label="Fermer la recherche" className="grid place-items-center w-11 h-11 rounded-xl hover:bg-slate-100"><X size={24} /></button>
      </form>
      <div className="wrap pb-6 md:pb-9">
        {!active ? (
          <div className="space-y-3">{chips("Récentes", recent)}{chips("Populaires", POPULAR)}</div>
        ) : results.length > 0 ? (
          <>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1" aria-label="Suggestions">
              {results.map((p) => (
                <li key={p.id}>
                  <Link href={`/produit/${p.slug}`} onClick={() => { remember(query.trim()); close(); }} className="flex items-center gap-3.5 -mx-2 p-2 rounded-xl hover:bg-slate-100">
                    <span className="relative w-14 h-16 shrink-0 rounded-lg overflow-hidden bg-[#EEF1F5] grid place-items-center">
                      {p.main_image_url ? <Image src={p.main_image_url} alt="" fill sizes="56px" className="object-cover" /> : <Package size={18} className="text-slate-400" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium leading-snug line-clamp-2">{p.name}</span>
                      <span className="block text-[15px] font-bold tabular-nums">{formatPrice(p.current_price)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => go(query)} className="link-arrow mt-4 min-h-11 text-green-deep">Voir tous les résultats <ArrowRight size={17} /></button>
          </>
        ) : (
          <p className="text-text-secondary" aria-live="polite">{!ready ? "Recherche…" : `Aucun produit pour « ${query.trim()} »`}</p>
        )}
      </div>
    </dialog>
  );
}
