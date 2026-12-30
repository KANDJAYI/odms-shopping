"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, LayoutGrid, Rows3, SlidersHorizontal, X } from "lucide-react";
import ProductCard from "@/components/product/ProductCard";
import { discountOf, inStock } from "@/lib/catalog/filter";
import { cn, formatPrice } from "@/lib/utils";
import type { Brand, Category, Product } from "@/types";

const PAGE_SIZE = 24;
const SORTS = [
  { value: "", label: "Plus récents" },
  { value: "prix-asc", label: "Prix croissant" },
  { value: "prix-desc", label: "Prix décroissant" },
  { value: "offres", label: "Meilleures offres" },
];
const FILTER_KEYS = ["categorie", "marque", "taille", "couleur", "max", "stock", "promo", "reduction"];

interface CatalogProps {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  /** Page Promotions : filtre par niveau de réduction au lieu de « En promotion ». */
  discounts?: boolean;
}

/** Les filtres vivent dans l'URL (partageable, bouton retour). La grille complète reste dans le HTML pour Google. */
export default function Catalog(props: CatalogProps) {
  return (
    <Suspense fallback={<CatalogView {...props} query="" />}>
      <CatalogFromUrl {...props} />
    </Suspense>
  );
}

function CatalogFromUrl(props: CatalogProps) {
  const url = useSearchParams().toString();
  // Réponse immédiate au clic : l'URL suit une fraction de seconde après.
  const [state, setState] = useState({ url, query: url });
  if (state.url !== url) setState({ url, query: url });
  return <CatalogView {...props} query={state.query} onQuery={(query) => setState({ url, query })} />;
}

const list = (params: URLSearchParams, key: string) => (params.get(key) ?? "").split(",").filter(Boolean);

function CatalogView({ products, categories, brands, discounts, query, onQuery }: CatalogProps & { query: string; onQuery?: (query: string) => void }) {
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const panel = useRef<HTMLDialogElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const facets = useMemo(() => {
    const values = (key: "size" | "color") =>
      [...new Set(products.flatMap((p) => p.variants?.map((v) => v[key]) ?? []))]
        .filter((v): v is string => !!v && v !== "Unique")
        .sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
    const highest = Math.max(...products.map((p) => p.current_price), 0);
    return {
      sizes: values("size"), colors: values("color"), highest,
      categories: categories.filter((c) => products.some((p) => p.category?.slug === c.slug)),
      brands: brands.filter((b) => products.some((p) => p.brand?.slug === b.slug)),
    };
  }, [products, categories, brands]);

  const filtered = useMemo(() => {
    const cat = list(params, "categorie"), brand = list(params, "marque"), size = list(params, "taille"), color = list(params, "couleur");
    const max = Number(params.get("max")) || Infinity;
    const minDiscount = Number(params.get("reduction")) || 0;
    const result = products.filter((p) =>
      (!cat.length || cat.includes(p.category?.slug ?? "")) &&
      (!brand.length || brand.includes(p.brand?.slug ?? "")) &&
      ((!size.length && !color.length) || p.variants?.some((v) =>
        (!size.length || size.includes(v.size ?? "")) && (!color.length || color.includes(v.color ?? "")))) &&
      p.current_price <= max && discountOf(p) >= minDiscount &&
      (!params.has("stock") || inStock(p)) && (!params.has("promo") || p.is_promo)
    );
    switch (params.get("tri")) {
      case "prix-asc": return result.sort((a, b) => a.current_price - b.current_price);
      case "prix-desc": return result.sort((a, b) => b.current_price - a.current_price);
      case "offres": return result.sort((a, b) => discountOf(b) - discountOf(a));
      default: return result;
    }
  }, [products, params]);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(query);
    if (!("page" in changes)) next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const qs = next.toString();
    onQuery?.(qs);
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };
  const toggle = (key: string, value: string) => {
    const current = list(params, key);
    update({ [key]: (current.includes(value) ? current.filter((v) => v !== value) : [...current, value]).join(",") || null });
  };
  const reset = () => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));

  const pages = Math.max(Math.ceil(filtered.length / PAGE_SIZE), 1);
  const page = Math.min(Math.max(Number(params.get("page")) || 1, 1), pages);
  const goTo = (n: number) => { update({ page: n > 1 ? String(n) : null }); top.current?.scrollIntoView(); };
  const rows = params.get("vue") === "liste";
  const activeCount = FILTER_KEYS.filter((k) => params.has(k)).length;

  const check = (key: string, value: string, label: string, checked: boolean, onChange: () => void) => (
    <label key={key + value} className="flex items-center gap-3 py-2 cursor-pointer text-[15px] hover:text-green-deep">
      <input type="checkbox" checked={checked} onChange={onChange} className="w-[1.15rem] h-[1.15rem] accent-green-deep" />
      {label}
    </label>
  );
  const chip = (key: string, value: string) => {
    const on = list(params, key).includes(value);
    return (
      <button key={value} type="button" aria-pressed={on} onClick={() => toggle(key, value)}
        className={cn("min-w-11 min-h-10 px-3 rounded-lg border text-sm font-medium transition-colors", on ? "bg-night border-night text-white" : "border-slate-300 bg-white hover:border-ink")}>{value}</button>
    );
  };
  const group = (title: string, body: React.ReactNode) => (
    <fieldset className="border-t border-slate-200 pt-5"><legend className="float-left w-full font-semibold mb-2">{title}</legend><div className="clear-both">{body}</div></fieldset>
  );

  const filters = (
    <div className="space-y-6">
      {facets.categories.length > 1 && group("Catégories", facets.categories.map((c) => check("categorie", c.slug, c.name, list(params, "categorie").includes(c.slug), () => toggle("categorie", c.slug))))}
      {discounts && group("Réduction", ["20", "30", "50"].map((v) => check("reduction", v, `${v} % et plus`, params.get("reduction") === v, () => update({ reduction: params.get("reduction") === v ? null : v }))))}
      {facets.highest > 0 && group("Prix maximum", <PriceFilter key={params.get("max") ?? "all"} highest={facets.highest} value={Number(params.get("max")) || null} onCommit={(v) => update({ max: v })} />)}
      {facets.sizes.length > 0 && group("Tailles", <div className="flex flex-wrap gap-2">{facets.sizes.map((s) => chip("taille", s))}</div>)}
      {facets.colors.length > 0 && group("Couleurs", <div className="flex flex-wrap gap-2">{facets.colors.map((c) => chip("couleur", c))}</div>)}
      {facets.brands.length > 1 && group("Marques", facets.brands.map((b) => check("marque", b.slug, b.name, list(params, "marque").includes(b.slug), () => toggle("marque", b.slug))))}
      {group("Disponibilité", <>
        {check("stock", "1", "En stock", params.has("stock"), () => update({ stock: params.has("stock") ? null : "1" }))}
        {!discounts && check("promo", "1", "En promotion", params.has("promo"), () => update({ promo: params.has("promo") ? null : "1" }))}
      </>)}
    </div>
  );

  return (
    <div ref={top} className="wrap py-8 md:py-12 scroll-mt-20">
      <div className="grid lg:grid-cols-[15rem_1fr] gap-8 xl:gap-14 items-start">
        <aside className="hidden lg:block sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-3" aria-label="Filtres">
          <div className="flex items-center justify-between h-11 mb-5">
            <h2 className="text-lg font-bold tracking-tight">Filtres</h2>
            {activeCount > 0 && <button onClick={reset} className="text-sm font-medium text-green-deep hover:underline">Effacer</button>}
          </div>
          {filters}
        </aside>

        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-6">
            <button onClick={() => panel.current?.showModal()} className="lg:hidden btn btn-ghost min-h-11! px-4!"><SlidersHorizontal size={17} /> Filtres{activeCount > 0 && ` (${activeCount})`}</button>
            <p className="mr-auto text-text-secondary max-sm:sr-only" aria-live="polite">{filtered.length} article{filtered.length > 1 ? "s" : ""}</p>
            <select aria-label="Trier par" value={params.get("tri") ?? ""} onChange={(e) => update({ tri: e.target.value || null })} className="field w-auto! min-h-11! py-2! max-sm:flex-1 min-w-0 font-medium">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <button onClick={() => update({ vue: rows ? null : "liste" })} aria-label={rows ? "Afficher en grille" : "Afficher en liste"} className="grid place-items-center w-11 h-11 shrink-0 rounded-xl border border-slate-300 bg-white hover:border-ink">
              {rows ? <LayoutGrid size={18} /> : <Rows3 size={18} />}
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="py-24 text-center">
              <p className="text-xl font-semibold tracking-tight">{products.length ? "Aucun article ne correspond à ces filtres" : "Les articles arrivent bientôt"}</p>
              {products.length > 0 && <button onClick={reset} className="btn btn-primary mt-6">Effacer les filtres</button>}
            </div>
          ) : (
            <ul className={cn("grid", rows ? "gap-6" : "grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 gap-y-8 md:gap-x-5 md:gap-y-11")}>
              {filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((product, i) => (
                <li key={product.id}><ProductCard product={product} layout={rows ? "list" : "grid"} eager={i < 4} /></li>
              ))}
            </ul>
          )}

          {pages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-center gap-3 mt-14">
              <button disabled={page === 1} onClick={() => goTo(page - 1)} className="btn btn-ghost px-4!" aria-label="Page précédente"><ChevronLeft size={18} /></button>
              <p className="tabular-nums px-2">Page <strong>{page}</strong> sur {pages}</p>
              <button disabled={page === pages} onClick={() => goTo(page + 1)} className="btn btn-ghost px-4!" aria-label="Page suivante"><ChevronRight size={18} /></button>
            </nav>
          )}
        </div>
      </div>

      <dialog ref={panel} aria-label="Filtres" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none max-h-[86dvh] rounded-t-3xl bg-white text-ink backdrop:bg-night/60 translate-y-0 transition-transform duration-300 ease-out-soft starting:open:translate-y-full">
        <div className="flex flex-col max-h-[86dvh]">
          <div className="flex items-center justify-between pl-5 pr-3 py-3 border-b border-slate-200">
            <h2 className="text-xl font-bold tracking-tight">Filtres</h2>
            <button onClick={() => panel.current?.close()} aria-label="Fermer les filtres" className="grid place-items-center w-11 h-11"><X size={22} /></button>
          </div>
          <div className="overflow-y-auto px-5 py-5">{filters}</div>
          <div className="flex gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-200">
            {activeCount > 0 && <button onClick={reset} className="btn btn-ghost">Effacer</button>}
            <button onClick={() => panel.current?.close()} className="btn btn-primary flex-1">Voir {filtered.length} article{filtered.length > 1 ? "s" : ""}</button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function PriceFilter({ highest, value, onCommit }: { highest: number; value: number | null; onCommit: (value: string | null) => void }) {
  const step = highest > 200_000 ? 10_000 : 1_000;
  const max = Math.ceil(highest / step) * step;
  const [draft, setDraft] = useState(value ?? max);
  const commit = () => onCommit(draft >= max ? null : String(draft));
  return (
    <div className="pt-2">
      <input type="range" min={step} max={max} step={step} value={draft} aria-label="Prix maximum" aria-valuetext={formatPrice(draft)}
        onChange={(e) => setDraft(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="w-full h-8 accent-green-deep" />
      <p className="text-sm text-text-secondary tabular-nums">{draft >= max ? "Tous les prix" : `Jusqu'à ${formatPrice(draft)}`}</p>
    </div>
  );
}
