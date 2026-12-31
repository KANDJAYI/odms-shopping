"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Clapperboard, ExternalLink, ImageOff, LayoutGrid, List, Loader2, Package, PackageX, Pencil, Plus, Star, Trash2, TriangleAlert, Wallet, X,
} from "lucide-react";
import { amount, BUTTON, Glow, GREEN, MUTED, Picker, PillSelect, QUIET, SearchBox, SURFACE, Tile } from "@/components/admin/dashboard/ui";
import { discountOf, normalize } from "@/lib/catalog/filter";
import { adminDeleteProduct, adminToggleProductStatus } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Brand, Category, Product, ProductStatus } from "@/types";
import { isLow, missing, STATUS_LABELS, STATUS_TINT, stockOf, stockTone } from "./shared";

const PAGE_SIZE = 20;
/** Filtre des produits sans catégorie ou sans marque. */
const NONE = "aucune";
const SORTS: Record<string, { label: string; by?: (a: Product, b: Product) => number }> = {
  recent: { label: "Plus récents" },
  name: { label: "Nom, de A à Z", by: (a, b) => a.name.localeCompare(b.name, "fr") },
  price_asc: { label: "Prix croissant", by: (a, b) => a.current_price - b.current_price },
  price_desc: { label: "Prix décroissant", by: (a, b) => b.current_price - a.current_price },
  stock: { label: "Stock le plus bas", by: (a, b) => stockOf(a) - stockOf(b) },
};
/** Ce qu'une carte ou un onglet affiche. */
const VIEWS: Record<string, { label: string; has: (p: Product) => boolean; always?: boolean; tint?: string }> = {
  all: { label: "Tous", has: () => true, always: true },
  ...Object.fromEntries((Object.keys(STATUS_LABELS) as ProductStatus[]).map((s) => [s, { label: STATUS_LABELS[s], has: (p: Product) => p.status === s, tint: STATUS_TINT[s] }])),
  promo: { label: "Promotions", has: (p) => discountOf(p) > 0, tint: STATUS_TINT.out_of_stock },
  low: { label: "Stock faible", has: isLow, tint: STATUS_TINT.hidden },
  empty: { label: "Épuisés", has: (p) => stockOf(p) === 0, tint: STATUS_TINT.out_of_stock },
  incomplete: { label: "Fiches à compléter", has: (p) => missing(p).length > 0, tint: "bg-[#a78bfa]/20 text-[#cdbdff]" },
};
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

interface RowProps { product: Product; locked: boolean; busy: boolean; onStatus: (p: Product, s: ProductStatus) => void; onDelete: (p: Product) => void }

function Photo({ product, sizes }: { product: Product; sizes: string }) {
  return product.main_image_url
    ? <Image src={product.main_image_url} alt="" fill sizes={sizes} className="object-cover transition-transform duration-500 group-hover:scale-105" />
    : <span className="grid size-full place-items-center text-[#64748b]"><ImageOff size={22} aria-hidden /></span>;
}

function Stock({ product }: { product: Product }) {
  const stock = stockOf(product), tone = stockTone(stock);
  return (
    <div>
      <p className={cn("text-[11px] font-semibold", tone.text)}>{tone.label}</p>
      <div aria-hidden className="mt-1 h-1 overflow-hidden rounded-full bg-white/9"><div className={cn("h-full rounded-full", tone.bar)} style={{ width: `${stock === 0 ? 100 : Math.min(100, Math.max(8, stock * 5))}%`, opacity: stock === 0 ? 0.5 : 1 }} /></div>
    </div>
  );
}

function Price({ product }: { product: Product }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5">
      <span className="whitespace-nowrap text-sm font-extrabold tabular-nums text-white">{formatPrice(product.current_price)}</span>
      {discountOf(product) > 0 && <s className={cn("whitespace-nowrap text-[11px] tabular-nums", MUTED)}>{formatPrice(product.old_price!)}</s>}
    </p>
  );
}

function Actions({ product, locked, busy, onDelete, compact, className }: Omit<RowProps, "onStatus"> & { compact?: boolean; className?: string }) {
  const icon = "grid size-7 place-items-center rounded-lg text-[#c3cee0] transition-colors hover:bg-white/12 hover:text-white";
  return (
    <div className={cn("relative z-10 flex items-center", className)}>
      {product.status === "active" && <Link href={`/produit/${product.slug}`} target="_blank" aria-label={`Voir ${product.name} dans la boutique`} title="Voir dans la boutique" className={icon}><ExternalLink size={15} aria-hidden /></Link>}
      {!compact && <Link href={`/admin/produits/${product.id}/modifier`} aria-label={`Modifier ${product.name}`} title="Modifier" className={icon}><Pencil size={15} aria-hidden /></Link>}
      <button type="button" disabled={locked} onClick={() => onDelete(product)} aria-label={`Supprimer ${product.name}`} title="Supprimer" className={cn(icon, "hover:bg-[#ff6b6b]/18 hover:text-[#ff9d9d] disabled:opacity-50")}>{busy ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Trash2 size={15} aria-hidden />}</button>
    </div>
  );
}

const editLink = "after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-green-light";

function ProductTile({ product, onStatus, ...row }: RowProps) {
  const discount = discountOf(product), todo = missing(product);
  return (
    <li className={cn("group relative flex min-w-0 flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-white/25", SURFACE)}>
      <div className="relative aspect-square overflow-hidden bg-[#eef1f6]">
        <Photo product={product} sizes="(max-width: 640px) 50vw, 260px" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-[#0e172a]/75 to-transparent" />
        {product.status !== "active" && <div aria-hidden className="absolute inset-0 bg-[#0e172a]/50" />}
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1 text-[10px] font-bold text-white">
          {discount > 0 && <span className="rounded-md bg-[#dc2626] px-1.5 py-0.5">-{discount} %</span>}
          {product.is_new && <span className="rounded-md bg-green-deep px-1.5 py-0.5">Nouveau</span>}
        </div>
        <div className="absolute right-2 top-2 flex gap-1 text-white">
          {product.is_featured && <span title="Produit vedette" className="grid size-6 place-items-center rounded-md bg-black/60"><Star size={12} aria-label="Produit vedette" className="fill-[#ffd166] text-[#ffd166]" /></span>}
          {product.video_url && <span title="Avec vidéo" className="grid size-6 place-items-center rounded-md bg-black/60"><Clapperboard size={12} aria-label="Avec vidéo" /></span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <Link href={`/admin/produits/${product.id}/modifier`} className={cn("line-clamp-2 text-[13px] font-semibold leading-snug text-white", editLink)}>{product.name}</Link>
          <p className={cn("mt-0.5 truncate text-[11px]", MUTED)}>{[product.category?.name ?? "Sans catégorie", product.brand?.name].filter(Boolean).join(", ")}</p>
        </div>
        <div className="mt-auto space-y-2">
          <Price product={product} />
          <Stock product={product} />
          {todo.length > 0 && <p className="flex items-center gap-1.5 text-[11px] text-[#cdbdff]"><TriangleAlert size={12} aria-hidden className="shrink-0" />Manque : {todo.join(", ")}</p>}
          <div className="flex items-center justify-between gap-0.5 border-t border-white/[.07] pt-2">
            <PillSelect label={`Statut de ${product.name}`} value={product.status} options={STATUS_LABELS} tint={STATUS_TINT[product.status]} disabled={row.locked} onChange={(s) => onStatus(product, s as ProductStatus)} />
            <Actions product={product} {...row} compact className="-mr-1.5" />
          </div>
        </div>
      </div>
    </li>
  );
}

function ProductRow({ product, onStatus, ...row }: RowProps) {
  const discount = discountOf(product), todo = missing(product);
  return (
    <li className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-3.5 py-3 transition-colors hover:bg-white/[.04] @2xl:grid-cols-[minmax(0,1fr)_7.5rem_6rem_7.5rem_6.5rem]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-[#eef1f6]"><Photo product={product} sizes="48px" /></span>
        <div className="min-w-0">
          <Link href={`/admin/produits/${product.id}/modifier`} className={cn("block truncate text-[13px] font-semibold text-white", editLink)}>{product.name}</Link>
          <p className={cn("truncate text-[11px]", todo.length ? "text-[#cdbdff]" : MUTED)}>{todo.length ? `Manque : ${todo.join(", ")}` : [product.category?.name, product.brand?.name].filter(Boolean).join(", ")}</p>
        </div>
      </div>
      <div className="text-right @2xl:text-left"><Price product={product} />{discount > 0 && <span className="text-[11px] font-semibold text-[#ff9d9d]">-{discount} %</span>}</div>
      <Stock product={product} />
      <div className="justify-self-end @2xl:justify-self-start"><PillSelect label={`Statut de ${product.name}`} value={product.status} options={STATUS_LABELS} tint={STATUS_TINT[product.status]} disabled={row.locked} onChange={(s) => onStatus(product, s as ProductStatus)} /></div>
      <Actions product={product} {...row} className="col-span-2 -my-1 justify-end @2xl:col-span-1 @2xl:my-0" />
    </li>
  );
}

export default function ProductsContent({ products, categories, brands, initialSearch, initialCategory, initialBrand }: { products: Product[]; categories: Category[]; brands: Brand[]; initialSearch: string; initialCategory: string; initialBrand: string }) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const [view, setView] = useState("all");
  const [category, setCategory] = useState(initialCategory);
  const [brand, setBrand] = useState(initialBrand);
  const [sort, setSort] = useState("recent");
  const [asList, setAsList] = useState(false);
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startSaving] = useTransition();

  const scope = useMemo(() => {
    const words = normalize(search).split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      if ((category && (p.category_id ?? NONE) !== category) || (brand && (p.brand_id ?? NONE) !== brand)) return false;
      const text = normalize(`${p.name} ${p.sku ?? ""} ${p.brand?.name ?? ""} ${p.category?.name ?? ""}`);
      return words.every((word) => text.includes(word));
    });
  }, [products, search, category, brand]);
  const shown = useMemo(() => {
    const list = scope.filter(VIEWS[view].has), by = SORTS[sort].by;
    return by ? list.sort(by) : list;
  }, [scope, view, sort]);

  const count = (key: string) => scope.filter(VIEWS[key].has).length;
  const tabs = Object.keys(VIEWS).filter((key) => VIEWS[key].always || key === view || count(key) > 0);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE)), current = Math.min(page, pages);
  const paged = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const goTo = (n: number) => { setPage(n); document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" }); };
  const isFiltered = Boolean(search.trim() || category || brand) || view !== "all";

  const apply = (set: (value: string) => void) => (value: string) => { set(value); setPage(1); };
  const showOnly = (key: string) => { setView(key); setSearch(""); setCategory(""); setBrand(""); setPage(1); };
  const tile = (key: string) => ({ active: view === key && !search.trim() && !category && !brand, onClick: () => showOnly(key) });

  const low = products.filter(isLow).length, empty = products.filter(VIEWS.empty.has).length;
  const selling = products.filter(VIEWS.active.has).length, promos = products.filter(VIEWS.promo.has).length;
  const units = products.reduce((total, p) => total + stockOf(p), 0), value = products.reduce((total, p) => total + stockOf(p) * p.current_price, 0);

  const save = (product: Product, action: () => Promise<{ error?: string }>, done: string) => {
    setTarget(product.id);
    setNotice(null);
    startSaving(async () => {
      const { error } = await action().catch(() => ({ error: "connexion impossible, réessayez." }));
      setNotice(error ? { text: `${product.name} n'a pas été modifié : ${error}`, error: true } : { text: done });
      if (!error) router.refresh();
    });
  };
  const changeStatus = (p: Product, s: ProductStatus) => save(p, () => adminToggleProductStatus(p.id, s), `${p.name} : ${STATUS_LABELS[s]}`);
  const remove = (p: Product) => {
    if (window.confirm(`Supprimer définitivement « ${p.name} » ?\n\nSes photos et ses avis disparaîtront aussi. Pour le retirer de la vente sans le perdre, choisissez plutôt le statut « Masqué ».`))
      save(p, () => adminDeleteProduct(p.id), `${p.name} est supprimé`);
  };
  const rowProps = (product: Product): RowProps => ({ product, locked: busy, busy: busy && target === product.id, onStatus: changeStatus, onDelete: remove });
  const toggle = (on: boolean) => cn("grid size-8 place-items-center rounded-md transition-colors", on ? "bg-[#dfe6f2] text-ink" : "text-[#a9b6cc] hover:text-white");
  const arrow = "grid size-8 place-items-center rounded-lg text-[#dfe6f2] hover:bg-white/8 disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-white">Produits</h1>
          <p className={cn("mt-0.5 text-xs", MUTED)}>{products.length ? `${selling} en vente dans la boutique${promos ? `, dont ${promos} en promotion` : ""}.` : "Ajoutez votre premier produit pour commencer à vendre."}</p>
        </div>
        <Link href="/admin/produits/nouveau" className={cn(BUTTON, GREEN, "h-10 px-4 text-[13px] shadow-lg shadow-green-deep/30")}><Plus size={16} aria-hidden />Ajouter un produit</Link>
      </header>

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5">
        <Tile label="Valeur du stock" value={amount(value)} unit="FCFA" icon={Wallet} tint="bg-white/18 text-white" className="border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" note={plural(units, "article")} active={false} onClick={() => { showOnly("all"); setSort("stock"); }} />
        <Tile label="Produits" value={String(products.length)} icon={Package} tint="bg-[#3987e5]/22 text-[#9cc6fb]" note={products.length === selling ? "Tous en vente" : `${products.length - selling} hors vente`} {...tile("all")} />
        <Tile label="Stock faible" value={String(low)} icon={low ? TriangleAlert : CircleCheck} tint={low ? STATUS_TINT.hidden : STATUS_TINT.active} note={low ? `Moins de 5 en stock` : "Rien à commander"} className={low ? "border-[#ffb35c]/45 from-[#3d2c1c] to-[#221a17]" : undefined} {...tile("low")} />
        <Tile label="Épuisés" value={String(empty)} icon={empty ? PackageX : CircleCheck} tint={empty ? "bg-[#ff6b6b] text-[#2a0f15]" : STATUS_TINT.active} note={empty ? "Vos clients ne peuvent plus les acheter" : "Aucune rupture"} className={empty ? "border-[#ff6b6b]/70 from-[#4a1f2a] to-[#2a141d]" : undefined} {...tile("empty")} />
      </div>

      <section aria-label="Recherche et filtres" className={cn("mt-2.5 space-y-3 p-3.5 @6xl:mt-3.5", SURFACE)}>
        <div className="grid grid-cols-2 gap-2 @2xl:flex @2xl:flex-wrap">
          <SearchBox label="Rechercher un produit" placeholder="Nom, marque ou référence" value={search} onChange={apply(setSearch)} className="col-span-2 @2xl:basis-full @4xl:flex-1 @4xl:basis-0" />
          <Picker label="Catégorie" value={category} onChange={apply(setCategory)} options={[["", "Toutes catégories"], [NONE, "Sans catégorie"], ...categories.map((c): [string, string] => [c.id, c.name])]} className="@2xl:flex-1 @4xl:w-42 @4xl:flex-none" />
          <Picker label="Marque" value={brand} onChange={apply(setBrand)} options={[["", "Toutes marques"], [NONE, "Sans marque"], ...brands.map((b): [string, string] => [b.id, b.name])]} className="@2xl:flex-1 @4xl:w-36 @4xl:flex-none" />
          <Picker label="Trier par" value={sort} onChange={apply(setSort)} options={Object.entries(SORTS).map(([key, s]) => [key, s.label])} className="@2xl:flex-1 @4xl:w-38 @4xl:flex-none" />
          <div role="group" aria-label="Affichage" className="flex justify-self-end rounded-lg border border-white/10 bg-[#0b1326] p-px">
            <button type="button" aria-label="En photos" title="En photos" aria-pressed={!asList} onClick={() => setAsList(false)} className={toggle(!asList)}><LayoutGrid size={15} aria-hidden /></button>
            <button type="button" aria-label="En liste" title="En liste" aria-pressed={asList} onClick={() => setAsList(true)} className={toggle(asList)}><List size={15} aria-hidden /></button>
          </div>
        </div>
        <div role="group" aria-label="Afficher" className="-mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 py-0.5 [scrollbar-width:none] @2xl:flex-wrap">
          {tabs.map((key) => (
            <button key={key} type="button" aria-pressed={key === view} onClick={() => apply(setView)(key)} className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors", key === view ? "bg-[#dfe6f2] text-ink" : "bg-white/6 text-[#c3cee0] hover:bg-white/12 hover:text-white")}>
              {VIEWS[key].label}<span className={cn("rounded-full px-1.5 text-[10px] font-bold tabular-nums", key === view ? "bg-ink/12" : VIEWS[key].tint ?? "bg-white/10")}>{count(key)}</span>
            </button>
          ))}
        </div>
        {isFiltered && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p role="status" className={MUTED}><strong className="text-white">{plural(shown.length, "produit")}</strong>{search.trim() && ` pour « ${search.trim()} »`}</p>
            <button type="button" onClick={() => showOnly("all")} className="inline-flex items-center gap-1 font-semibold text-[#8ab8f5] hover:underline"><X size={13} aria-hidden />Tout afficher</button>
          </div>
        )}
      </section>

      <div aria-live="polite">
        {notice && (
          <div className={cn("mt-2.5 flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white", notice.error ? "bg-[#3b1d25]" : "bg-[#12402b]")}>
            {notice.error ? <CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" /> : <CircleCheck size={16} aria-hidden className="shrink-0 text-[#5ff0a0]" />}
            <p className="min-w-0 flex-1">{notice.text}</p>
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/10"><X size={14} aria-hidden /></button>
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <div className={cn("mt-2.5 grid justify-items-center gap-1.5 px-4 py-14 text-center", SURFACE)}>
          <span className={cn("mb-1 grid size-11 place-items-center rounded-xl bg-white/7", MUTED)}><Package size={20} aria-hidden /></span>
          <p className="text-sm font-semibold text-white">{products.length ? "Aucun produit ne correspond" : "Votre boutique est vide"}</p>
          <p className={cn("text-xs", MUTED)}>{products.length ? "Essayez un autre mot, une autre catégorie ou « Tout afficher »." : "Une photo, un nom et un prix suffisent pour commencer."}</p>
          {products.length === 0 && <Link href="/admin/produits/nouveau" className={cn(BUTTON, QUIET, "mt-2")}><Plus size={14} aria-hidden />Ajouter un produit</Link>}
        </div>
      ) : asList ? (
        <ul aria-label="Produits" className={cn("mt-2.5 divide-y divide-white/[.06] overflow-hidden @6xl:mt-3.5", SURFACE)}>{paged.map((p) => <ProductRow key={p.id} {...rowProps(p)} />)}</ul>
      ) : (
        <ul aria-label="Produits" className="mt-2.5 grid grid-cols-2 gap-2.5 @2xl:grid-cols-3 @3xl:grid-cols-4 @6xl:mt-3.5 @6xl:grid-cols-5 @6xl:gap-3.5">{paged.map((p) => <ProductTile key={p.id} {...rowProps(p)} />)}</ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-3 flex items-center justify-between text-xs">
          <p className={MUTED}>{(current - 1) * PAGE_SIZE + 1} à {Math.min(current * PAGE_SIZE, shown.length)} sur {shown.length}</p>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Page précédente" className={arrow} disabled={current === 1} onClick={() => goTo(current - 1)}><ChevronLeft size={16} aria-hidden /></button>
            <span className="px-1.5 font-semibold tabular-nums text-white">{current} / {pages}</span>
            <button type="button" aria-label="Page suivante" className={arrow} disabled={current === pages} onClick={() => goTo(current + 1)}><ChevronRight size={16} aria-hidden /></button>
          </div>
        </nav>
      )}
    </div>
  );
}
