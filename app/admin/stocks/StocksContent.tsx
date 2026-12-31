"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boxes, Check, CircleCheck, ImageOff, Loader2, Minus, PackageX, Plus, SlidersHorizontal, TriangleAlert, Wallet } from "lucide-react";
import { missing, STATUS_LABELS, STATUS_TINT, stockOf, stockTone, isLow, variantName } from "@/app/admin/produits/shared";
import { amount, BUTTON, Glow, GREEN, MUTED, QUIET, SearchBox, SURFACE, Tile } from "@/components/admin/dashboard/ui";
import { normalize } from "@/lib/catalog/filter";
import { adminUpdateStock } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

const VIEWS: Record<string, (p: Product) => boolean> = { all: () => true, low: isLow, out: (p) => stockOf(p) === 0 };

function StockRow({ product }: { product: Product }) {
  const router = useRouter();
  const saved = stockOf(product);
  const [value, setValue] = useState(String(saved));
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, startSaving] = useTransition();
  const next = Math.max(0, Math.floor(Number(value) || 0)), dirty = next !== saved, tone = stockTone(next);
  const change = (text: string) => { setValue(text); setDone(false); setError(""); };

  const save = () => startSaving(async () => {
    const result: { error?: string } = await adminUpdateStock(product.id, next).catch(() => ({ error: "connexion impossible" }));
    if (result.error) return setError(`Non enregistré : ${result.error}`);
    setDone(true);
    router.refresh();
  });

  const step = "grid size-9 place-items-center text-[#dfe6f2] transition-colors hover:bg-white/10 disabled:opacity-35";
  return (
    <li className="grid items-center gap-x-4 gap-y-2.5 px-3.5 py-3 transition-colors hover:bg-white/[.03] @2xl:grid-cols-[minmax(0,1fr)_7rem_16.5rem]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-[#eef1f6]">{product.main_image_url ? <Image src={product.main_image_url} alt="" fill sizes="48px" className="object-cover" /> : <span className="grid size-full place-items-center text-[#64748b]"><ImageOff size={16} aria-hidden /></span>}</span>
        <div className="min-w-0">
          <Link href={`/admin/produits/${product.id}/modifier`} className="block truncate text-[13px] font-semibold text-white hover:underline">{product.name}</Link>
          <p className={cn("truncate text-[11px]", MUTED)}>{formatPrice(product.current_price)}, {product.category?.name ?? "sans catégorie"}</p>
          {product.status !== "active" && !(product.status === "out_of_stock" && saved === 0) && <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", STATUS_TINT[product.status])}>{STATUS_LABELS[product.status]}</span>}
        </div>
      </div>
      <p className={cn("text-xs font-semibold", tone.text)}>{tone.label}</p>
      {product.variants?.length ? (
        <div className="flex items-center gap-2">
          <ul className="flex min-w-0 flex-1 flex-wrap gap-1">
            {product.variants.slice(0, 6).map((v) => <li key={v.id} className={cn("rounded-md bg-white/8 px-1.5 py-0.5 text-[11px]", v.stock_quantity === 0 ? "text-[#ff9d9d]" : "text-[#dfe6f2]")}>{variantName(v)} : <strong>{v.stock_quantity}</strong></li>)}
            {product.variants.length > 6 && <li className={cn("px-1 py-0.5 text-[11px]", MUTED)}>et {product.variants.length - 6} autres</li>}
          </ul>
          <Link href={`/admin/produits/${product.id}/modifier`} aria-label={`Régler les variantes de ${product.name}`} className={cn(BUTTON, QUIET)}><SlidersHorizontal size={14} aria-hidden />Régler</Link>
        </div>
      ) : (
        <div>
          <form onSubmit={(e) => { e.preventDefault(); if (dirty) save(); }} className="flex items-center gap-2">
            <div className="flex overflow-hidden rounded-lg border border-white/12 bg-[#0b1326] focus-within:ring-2 focus-within:ring-green-light">
              <button type="button" disabled={busy || next === 0} onClick={() => change(String(next - 1))} aria-label={`Retirer 1 à ${product.name}`} className={step}><Minus size={14} aria-hidden /></button>
              <input type="number" inputMode="numeric" min={0} value={value} disabled={busy} onChange={(e) => change(e.target.value)} aria-label={`Stock de ${product.name}`} className="h-9 w-14 border-x border-white/12 bg-transparent text-center text-sm font-bold tabular-nums text-white outline-none scheme-dark [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
              <button type="button" disabled={busy} onClick={() => change(String(next + 1))} aria-label={`Ajouter 1 à ${product.name}`} className={step}><Plus size={14} aria-hidden /></button>
            </div>
            {dirty ? <button type="submit" disabled={busy} className={cn(BUTTON, GREEN)}>{busy ? <Loader2 size={14} aria-hidden className="animate-spin" /> : <Check size={14} aria-hidden />}Enregistrer</button>
              : done && <span role="status" className="flex items-center gap-1 text-xs font-semibold text-[#5ff0a0]"><CircleCheck size={14} aria-hidden />Enregistré</span>}
          </form>
          {error && <p role="alert" className="mt-1 text-[11px] text-[#ff9d9d]">{error}</p>}
        </div>
      )}
    </li>
  );
}

export default function StocksContent({ products }: { products: Product[] }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("all");
  // L'ordre est fixé à l'ouverture : une ligne ne bouge pas pendant qu'on la règle.
  const [order] = useState(() => new Map([...products].sort((a, b) => stockOf(a) - stockOf(b)).map((p, i) => [p.id, i])));

  const shown = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return products.filter((p) => VIEWS[view](p) && words.every((w) => normalize(`${p.name} ${p.sku ?? ""} ${p.category?.name ?? ""}`).includes(w)))
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }, [products, query, view, order]);

  const low = products.filter(isLow).length, out = products.filter(VIEWS.out).length;
  const units = products.reduce((t, p) => t + stockOf(p), 0), value = products.reduce((t, p) => t + stockOf(p) * p.current_price, 0);
  const unpriced = products.filter((p) => missing(p).includes("prix")).length;
  const tile = (key: string) => ({ active: view === key, onClick: () => { setView(key); setQuery(""); } });

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5">
        <h1 className="text-xl font-extrabold tracking-tight text-white">Stocks</h1>
        <p className={cn("mt-0.5 text-xs", MUTED)}>{out + low ? `${out + low} produit${out + low > 1 ? "s" : ""} à réapprovisionner, affichés en premier.` : "Tous vos stocks sont bons."}</p>
      </header>

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5">
        <Tile label="Valeur du stock" value={amount(value)} unit="FCFA" icon={Wallet} tint="bg-white/18 text-white" className="border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" note={unpriced ? `${unpriced} sans prix` : "Au prix de vente"} active={false} onClick={tile("all").onClick} />
        <Tile label="Articles en stock" value={units.toLocaleString("fr-FR")} icon={Boxes} tint="bg-[#3987e5]/22 text-[#9cc6fb]" note={`${products.length} produit${products.length > 1 ? "s" : ""}`} {...tile("all")} />
        <Tile label="Stock faible" value={String(low)} icon={low ? TriangleAlert : CircleCheck} tint={low ? STATUS_TINT.hidden : STATUS_TINT.active} note={low ? "Moins de 5 en stock" : "Rien à commander"} className={low ? "border-[#ffb35c]/45 from-[#3d2c1c] to-[#221a17]" : undefined} {...tile("low")} />
        <Tile label="Épuisés" value={String(out)} icon={out ? PackageX : CircleCheck} tint={out ? "bg-[#ff6b6b] text-[#2a0f15]" : STATUS_TINT.active} note={out ? "Vos clients ne peuvent plus les acheter" : "Aucune rupture"} className={out ? "border-[#ff6b6b]/70 from-[#4a1f2a] to-[#2a141d]" : undefined} {...tile("out")} />
      </div>

      <section aria-label="Liste des stocks" className={cn("mt-2.5 overflow-hidden @6xl:mt-3.5", SURFACE)}>
        <div className="border-b border-white/[.07] p-3.5"><SearchBox label="Rechercher un produit" placeholder="Nom, référence ou catégorie" value={query} onChange={setQuery} /></div>
        {shown.length === 0 ? <p className={cn("px-4 py-14 text-center text-xs", MUTED)}>Aucun produit ici.</p> : <ul className="divide-y divide-white/[.06]">{shown.map((p) => <StockRow key={p.id} product={p} />)}</ul>}
      </section>
    </div>
  );
}
