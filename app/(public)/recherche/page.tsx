import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import ProductCard from "@/components/product/ProductCard";
import { WhatsAppIcon } from "@/components/icons/brands";
import { CATEGORIES } from "@/lib/constants";
import { matchesSearch } from "@/lib/catalog/filter";
import { getProducts } from "@/lib/supabase/queries";
import { getWhatsAppUrl } from "@/lib/utils";

export const metadata: Metadata = { title: "Recherche", robots: { index: false } };

export default async function RecherchePage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100) ?? "";
  const results = q ? (await getProducts()).filter((p) => matchesSearch(p, q)) : [];

  return (
    <div className="wrap py-10 md:py-16 min-h-[60vh]">
      <h1 className="title">{q ? `Résultats pour « ${q} »` : "Rechercher"}</h1>
      <Form action="/recherche" className="flex gap-2 mt-6 max-w-2xl">
        <input key={q} name="q" type="search" defaultValue={q} required aria-label="Produit, marque ou catégorie" placeholder="Produit, marque ou catégorie" className="field text-lg!" />
        <button className="btn btn-primary px-4! sm:px-6!"><Search size={19} aria-hidden="true" /><span className="max-sm:sr-only">Rechercher</span></button>
      </Form>
      <ul className="flex flex-wrap gap-2 mt-5">
        {CATEGORIES.map((c) => (
          <li key={c.slug}><Link href={`/boutique?categorie=${c.slug}`} className="inline-block px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium hover:border-ink">{c.name}</Link></li>
        ))}
      </ul>

      {q && results.length > 0 && (
        <>
          <p className="mt-10 mb-5 text-text-secondary">{results.length} article{results.length > 1 ? "s" : ""}</p>
          <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-x-3 gap-y-8 md:gap-x-5">
            {results.map((product, i) => <li key={product.id}><ProductCard product={product} eager={i < 4} /></li>)}
          </ul>
        </>
      )}
      {q && results.length === 0 && (
        <div className="py-16 md:py-20">
          <p className="text-xl font-semibold tracking-tight">Nous n&apos;avons rien trouvé</p>
          <p className="mt-2 text-text-secondary max-w-prose">Essayez un mot plus court, ou demandez-nous : l&apos;article est peut-être disponible sans être en ligne.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={getWhatsAppUrl(`Bonjour Odm's Shopping, je cherche « ${q} ». L'avez-vous ?`)} target="_blank" rel="noopener noreferrer" className="btn bg-[#25D366] text-night hover:brightness-105"><WhatsAppIcon size={21} /> Demander cet article</a>
            <Link href="/boutique" className="btn btn-ghost">Voir la boutique</Link>
          </div>
        </div>
      )}
    </div>
  );
}
