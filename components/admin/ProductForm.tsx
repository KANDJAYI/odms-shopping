"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import Field from "@/components/ui/Field";
import { adminSaveProduct } from "@/lib/supabase/admin-actions";
import type { Brand, Category, Product, ProductStatus } from "@/types";
import ImageUploader from "./ImageUploader";

type VariantRow = { key: string; id: string | null; color: string; size: string; stock: string; adjustment: string };
const newRow = (): VariantRow => ({ key: crypto.randomUUID(), id: null, color: "", size: "", stock: "0", adjustment: "0" });

export default function ProductForm({ product, categories, brands }: { product?: Product; categories: Category[]; brands: Brand[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>(() =>
    product?.images?.length ? [...product.images].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.image_url)
    : product?.main_image_url ? [product.main_image_url] : []);
  const [variants, setVariants] = useState<VariantRow[]>(() =>
    product?.variants?.map((v) => ({ key: v.id, id: v.id, color: v.color ?? "", size: v.size ?? "", stock: String(v.stock_quantity), adjustment: String(v.price_adjustment) })) ?? []);
  const setVariant = (key: string, change: Partial<VariantRow>) => setVariants((rows) => rows.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const text = (k: string) => String(d.get(k) ?? "");
    start(async () => {
      const result = await adminSaveProduct(product?.id ?? null, {
        name: text("name"), category_id: text("category_id"), brand_id: text("brand_id"),
        short_description: text("short_description"), description: text("description"), sku: text("sku"),
        current_price: Number(text("current_price")), old_price: text("old_price") ? Number(text("old_price")) : null,
        stock_quantity: Number(text("stock_quantity") || 0), status: text("status") as ProductStatus,
        is_new: d.has("is_new"), is_promo: d.has("is_promo"), is_featured: d.has("is_featured"),
        seo_title: text("seo_title"), seo_description: text("seo_description"), images,
        variants: variants.map((v) => ({ id: v.id, color: v.color, size: v.size, stock_quantity: Number(v.stock || 0), price_adjustment: Number(v.adjustment || 0) })),
      }).catch(() => ({ error: "Connexion interrompue. Réessayez." }));
      if (result.error) { setError(result.error); return; }
      router.push("/admin/produits");
      router.refresh();
    });
  };

  const card = "card p-5 md:p-6";
  const h2 = "font-bold text-lg tracking-tight mb-4";
  return (
    <form onSubmit={submit} className="max-w-4xl space-y-5">
      <section className={card}><h2 className={h2}>Photos</h2><ImageUploader bucket="products" value={images} onChange={setImages} /></section>

      <section className={card}>
        <h2 className={h2}>Description</h2>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="Nom" required className="sm:col-span-2"><input name="name" required defaultValue={product?.name} className="field" /></Field>
          <Field label="Catégorie" required><select name="category_id" required defaultValue={product?.category_id ?? ""} className="field"><option value="" disabled>Choisir…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Marque"><select name="brand_id" defaultValue={product?.brand_id ?? ""} className="field"><option value="">Sans marque</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label="Phrase courte" className="sm:col-span-2"><input name="short_description" maxLength={200} defaultValue={product?.short_description ?? ""} className="field" /></Field>
          <Field label="Description complète" className="sm:col-span-2"><textarea name="description" rows={6} defaultValue={product?.description ?? ""} className="field" /></Field>
        </div>
      </section>

      <section className={card}>
        <h2 className={h2}>Prix et stock</h2>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="Prix (FCFA)" required><input name="current_price" type="number" min={0} step={1} required defaultValue={product?.current_price} className="field" /></Field>
          <Field label="Ancien prix barré (FCFA)"><input name="old_price" type="number" min={0} step={1} defaultValue={product?.old_price ?? ""} className="field" /></Field>
          {variants.length === 0 && <Field label="Stock" required><input name="stock_quantity" type="number" min={0} step={1} required defaultValue={product?.stock_quantity ?? 0} className="field" /></Field>}
          <Field label="Référence"><input name="sku" defaultValue={product?.sku ?? ""} className="field" /></Field>
        </div>
      </section>

      <section className={card}>
        <h2 className={h2}>Tailles et couleurs</h2>
        <p className="text-text-secondary mb-4">Une ligne par combinaison. Le stock du produit devient la somme des lignes.</p>
        <div className="space-y-3">
          {variants.map((v, i) => (
            <div key={v.key} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_6rem_8rem_2.75rem] gap-2 items-end">
              {([["color", "Couleur"], ["size", "Taille"], ["stock", "Stock"], ["adjustment", "Écart de prix"]] as const).map(([key, label]) => (
                <label key={key} className="text-sm font-medium">{label}
                  <input aria-label={`${label}, ligne ${i + 1}`} value={v[key]} type={key === "stock" || key === "adjustment" ? "number" : "text"} min={key === "stock" ? 0 : undefined} onChange={(e) => setVariant(v.key, { [key]: e.target.value })} className="field mt-1" />
                </label>
              ))}
              <button type="button" onClick={() => setVariants((rows) => rows.filter((r) => r.key !== v.key))} aria-label={`Retirer la ligne ${i + 1}`} className="grid place-items-center h-12 rounded-xl text-slate-500 hover:bg-red-50 hover:text-red"><X size={18} /></button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setVariants((rows) => [...rows, { ...newRow(), color: rows.at(-1)?.color ?? "" }])} className="btn btn-ghost mt-4"><Plus size={17} /> Ajouter une ligne</button>
      </section>

      <section className={card}>
        <h2 className={h2}>Publication</h2>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="Statut" required><select name="status" defaultValue={product?.status ?? "active"} className="field"><option value="active">Actif, visible en boutique</option><option value="draft">Brouillon</option><option value="hidden">Masqué</option><option value="out_of_stock">Rupture, retiré de la boutique</option></select></Field>
          <div className="flex flex-wrap gap-x-6 gap-y-2 items-end pb-2">
            {([["is_new", "Nouveauté"], ["is_promo", "Promotion"], ["is_featured", "Vedette"]] as const).map(([name, label]) => (
              <label key={name} className="flex items-center gap-2.5 py-1.5 cursor-pointer"><input type="checkbox" name={name} defaultChecked={product?.[name] ?? name === "is_new"} className="w-5 h-5 accent-green-deep" />{label}</label>
            ))}
          </div>
          <Field label="Titre Google"><input name="seo_title" maxLength={70} defaultValue={product?.seo_title ?? ""} className="field" /></Field>
          <Field label="Description Google"><input name="seo_description" maxLength={170} defaultValue={product?.seo_description ?? ""} className="field" /></Field>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl bg-red-50 text-red-800 px-4 py-3">{error}</p>}
      <div className="flex gap-3 pb-8">
        <button disabled={pending} className="btn btn-primary">{pending ? "Enregistrement…" : product ? "Enregistrer" : "Créer le produit"}</button>
        <Link href="/admin/produits" className="btn btn-ghost">Annuler</Link>
      </div>
    </form>
  );
}
