"use client";

import { useCallback, useState, useTransition, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Camera, Check, ChevronDown, CircleAlert, ExternalLink, FolderTree, Globe, ImageOff, Loader2, Palette, Sparkles, SquarePen, Star, Tag, Wallet,
} from "lucide-react";
import MultiImageUpload from "@/components/admin/MultiImageUpload";
import VariantsField from "@/components/admin/VariantsField";
import VideoUploadField from "@/components/admin/VideoUploadField";
import { BUTTON, FIELD, Glow, GREEN, MUTED, Panel, QUIET, SURFACE } from "@/components/admin/dashboard/ui";
import { adminCreateProduct, adminUpdateProduct, generateProductInfo } from "@/lib/supabase/actions";
import { cn, formatPrice } from "@/lib/utils";
import type { Brand, Category, Product, ProductStatus } from "@/types";
import { STATUS_LABELS, stockTone } from "./shared";

const STATUS_HELP: Record<ProductStatus, string> = {
  active: "Visible et achetable dans la boutique.",
  draft: "Visible par vous seul, à terminer plus tard.",
  out_of_stock: "Marqué comme épuisé, retiré de la vente.",
  hidden: "Retiré de la boutique, sans le supprimer.",
};

function Label({ text, required, hint, children }: { text: string; required?: boolean; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-[#dfe6f2]">{text}{required && <span className="text-[#ff9d9d]"> *</span>}</span>
      {children}
      {hint && <span className={cn("mt-1 block text-[11px]", MUTED)}>{hint}</span>}
    </label>
  );
}

function Switch({ name, label, hint, checked, onChange }: { name: string; label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/5">
      <span><span className="block text-xs font-semibold text-white">{label}</span><span className={cn("block text-[11px]", MUTED)}>{hint}</span></span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" name={name} value="true" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer h-6 w-10 cursor-pointer appearance-none rounded-full bg-white/15 outline-none transition-colors checked:bg-green focus-visible:ring-2 focus-visible:ring-green-light" />
        <span aria-hidden className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

export default function ProductForm({ product, categories, brands }: { product?: Product | null; categories: Category[]; brands: Brand[] }) {
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(product?.name ?? "");
  const [shortDesc, setShortDesc] = useState(product?.short_description ?? "");
  const [desc, setDesc] = useState(product?.description ?? "");
  const [seoTitle, setSeoTitle] = useState(product?.seo_title ?? "");
  const [seoDesc, setSeoDesc] = useState(product?.seo_description ?? "");
  const [price, setPrice] = useState(product ? String(product.current_price) : "");
  const [oldPrice, setOldPrice] = useState(product?.old_price ? String(product.old_price) : "");
  const [stock, setStock] = useState(String(product?.stock_quantity ?? 0));
  const [variantStock, setVariantStock] = useState<number | null>(product?.variants?.length ? product.variants.reduce((t, v) => t + v.stock_quantity, 0) : null);
  const [category, setCategory] = useState(product?.category_id ?? "");
  const [brand, setBrand] = useState(product?.brand_id ?? "");
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "active");
  const [featured, setFeatured] = useState(product?.is_featured ?? false);
  const [isNew, setIsNew] = useState(product?.is_new ?? false);
  const [promo, setPromo] = useState(product?.is_promo ?? false);

  const [firstImages] = useState(() => {
    const urls = [...(product?.images ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((image) => image.image_url);
    return urls.length || !product?.main_image_url ? urls : [product.main_image_url];
  });
  const [photo, setPhoto] = useState(firstImages[0] ?? "");
  const [sendingPhotos, setSendingPhotos] = useState(false);
  const [sendingVideo, setSendingVideo] = useState(false);
  const sending = sendingPhotos || sendingVideo;

  const [analysing, startAnalysis] = useTransition();
  const [ai, setAi] = useState<{ error?: string; done?: boolean }>({});
  const analyse = (url: string) => {
    setAi({});
    startAnalysis(async () => {
      const { data, error } = await generateProductInfo(url).catch(() => ({ data: undefined, error: "Connexion impossible, réessayez." }));
      if (!data) return setAi({ error: error ?? "Analyse impossible." });
      setName(data.name); setShortDesc(data.short_description); setDesc(data.description); setSeoTitle(data.seo_title); setSeoDesc(data.seo_description);
      setAi({ done: true });
    });
  };
  const written = Boolean(name.trim() || shortDesc.trim() || desc.trim());
  const onPhotos = (urls: string[]) => {
    const first = urls[0] ?? "";
    // L'IA remplit une fiche vide ; elle n'écrase jamais d'elle-même un texte déjà écrit.
    if (first && first !== photo && !written) analyse(first);
    setPhoto(first);
  };
  const onTotal = useCallback((total: number | null) => setVariantStock(total), []);

  const now = Number(price) || 0, before = Number(oldPrice) || 0, discount = before > now && now > 0 ? Math.round((1 - now / before) * 100) : 0;
  const quantity = variantStock ?? Math.max(0, Math.floor(Number(stock) || 0)), tone = stockTone(quantity);
  const steps: [string, boolean][] = [["Une photo", Boolean(photo)], ["Un nom", Boolean(name.trim())], ["Un prix", now > 0], ["Une description", Boolean(desc.trim())], ["Une catégorie", Boolean(category)], ["Du stock", quantity > 0]];
  const done = steps.filter(([, ok]) => ok).length;
  const placed = { category: categories.find((c) => c.id === category)?.name, brand: brands.find((b) => b.id === brand)?.name };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    startSaving(async () => {
      const result: { error?: string } = await (product ? adminUpdateProduct(product.id, form) : adminCreateProduct(form)).catch(() => ({ error: "connexion impossible, réessayez." }));
      if (result.error) return setError(result.error);
      router.push("/admin/produits");
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5 flex items-center gap-3">
        <Link href="/admin/produits" aria-label="Retour aux produits" title="Retour aux produits" className={cn("grid size-9 shrink-0 place-items-center rounded-lg", QUIET)}><ArrowLeft size={16} aria-hidden /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold tracking-tight text-white">{product ? product.name : "Nouveau produit"}</h1>
          <p className={cn("text-xs", MUTED)}>{product ? "Modifiez la fiche, puis enregistrez." : "Commencez par une photo : le reste peut se remplir tout seul."}</p>
        </div>
        {product?.status === "active" && <Link href={`/produit/${product.slug}`} target="_blank" className={cn(BUTTON, QUIET)}><ExternalLink size={14} aria-hidden />Boutique</Link>}
      </header>

      <div className="grid items-start gap-2.5 @2xl:grid-cols-[minmax(0,1fr)_17.5rem] @6xl:grid-cols-[minmax(0,1fr)_22rem] @6xl:gap-3.5">
        <div className="grid min-w-0 gap-2.5 @6xl:gap-3.5">
          <Panel title="Photos et vidéo" icon={Camera}>
            <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <MultiImageUpload name="images" bucket="products" label="Photos, 5 au maximum" defaultValues={firstImages} max={5} onChange={onPhotos} onBusy={setSendingPhotos} />
              <div className="flex flex-col gap-4">
                <div className="rounded-xl bg-linear-to-br from-[#4c3a8f]/55 to-[#1d3a6b]/55 p-3.5">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-white"><Sparkles size={15} aria-hidden className="text-[#cdbdff]" />Rédaction par l&apos;IA</p>
                  <p role="status" className={cn("mt-1 text-xs leading-relaxed", ai.error ? "text-[#ffb3b3]" : "text-[#d5dcf0]")}>
                    {analysing ? "Analyse de la photo en cours…" : ai.error ?? (ai.done ? "Textes proposés. Relisez-les avant d'enregistrer." : "À partir de la photo principale : nom, descriptions et textes pour Google.")}
                  </p>
                  <button type="button" disabled={analysing || !photo}
                    onClick={() => { if (!written || window.confirm("Remplacer le nom et les descriptions actuels par ceux de l'IA ?")) analyse(photo); }}
                    className={cn(BUTTON, "mt-3 bg-white text-ink hover:bg-[#dfe6f2]")}>
                    {analysing ? <Loader2 size={14} aria-hidden className="animate-spin" /> : <Sparkles size={14} aria-hidden />}{written ? "Réécrire les textes" : "Écrire les textes"}
                  </button>
                </div>
                <VideoUploadField name="video_url" bucket="products" label="Vidéo, facultative" defaultValue={product?.video_url ?? undefined} onBusy={setSendingVideo} />
              </div>
            </div>
          </Panel>

          <Panel title="Présentation" icon={SquarePen}>
            <div className="space-y-3.5">
              <Label text="Nom du produit" required><input name="name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Nike Air Max 270" className={cn(FIELD, "h-10 text-sm font-semibold")} /></Label>
              <Label text="Accroche" hint="Une phrase, affichée près du nom."><input name="short_description" value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} placeholder="Légère et confortable, pour tous les jours" className={cn(FIELD, "h-10")} /></Label>
              <Label text="Description"><textarea name="description" value={desc} onChange={(e) => setDesc(e.target.value)} rows={5} placeholder="Matière, confort, entretien, à qui il convient…" className={cn(FIELD, "resize-y py-2.5 leading-relaxed")} /></Label>
            </div>
          </Panel>

          <Panel title="Prix et stock" icon={Wallet} action={discount > 0 && <span className="rounded-md bg-[#dc2626] px-2 py-0.5 text-xs font-bold text-white">-{discount} %</span>}>
            <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
              <Label text="Prix, en FCFA" required hint={now > 0 ? formatPrice(now) : undefined}><input name="current_price" type="number" inputMode="numeric" min={1} step="any" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="65000" className={cn(FIELD, "h-10 font-semibold tabular-nums")} /></Label>
              <Label text="Ancien prix" hint={before > 0 ? formatPrice(before) : "Affiché barré"}><input name="old_price" type="number" inputMode="numeric" min={0} step="any" value={oldPrice} onChange={(e) => setOldPrice(e.target.value)} placeholder="80000" className={cn(FIELD, "h-10 tabular-nums")} /></Label>
              <Label text="Stock" hint={variantStock !== null ? "Total des variantes" : undefined}><input name="stock_quantity" type="number" inputMode="numeric" min={0} step={1} readOnly={variantStock !== null} value={variantStock ?? stock} onChange={(e) => setStock(e.target.value)} className={cn(FIELD, "h-10 tabular-nums read-only:opacity-60")} /></Label>
              <Label text="Référence" hint="Facultative"><input name="sku" defaultValue={product?.sku ?? ""} placeholder="NK-AM270" className={cn(FIELD, "h-10")} /></Label>
            </div>
            {before > 0 && now > 0 && before <= now && <p className="mt-3 flex items-center gap-2 rounded-lg bg-[#ffb35c]/14 px-3 py-2 text-xs text-white"><CircleAlert size={14} aria-hidden className="shrink-0 text-[#ffc98a]" />L&apos;ancien prix doit être plus élevé que le prix actuel pour afficher une réduction.</p>}
            {discount > 0 && !promo && <p className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#3987e5]/16 px-3 py-2 text-xs text-white">Ce produit est réduit, mais absent de la page Promotions.<button type="button" onClick={() => setPromo(true)} className="font-semibold text-[#9cc6fb] hover:underline">L&apos;y ajouter</button></p>}
          </Panel>

          <Panel title="Couleurs et tailles" icon={Palette}>
            <p className={cn("-mt-1.5 mb-3 text-[11px]", MUTED)}>Facultatif. Chaque variante a son propre stock, et un prix en plus ou en moins si besoin.</p>
            <VariantsField name="variants" defaultValue={product?.variants} onTotal={onTotal} />
          </Panel>

          <details className={cn("group/seo", SURFACE)}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl p-3.5 text-[13px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-green-light [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-2"><Globe size={15} aria-hidden className="text-[#5ff0a0]" />Sur Google</span><ChevronDown size={16} aria-hidden className={cn("transition-transform group-open/seo:rotate-180", MUTED)} /></summary>
            <div className="space-y-3.5 px-3.5 pb-3.5">
              <div className="rounded-lg bg-white px-3.5 py-3">
                <p className="truncate text-[11px] text-[#4d5156]">odms-shopping.com</p>
                <p className="truncate text-[15px] text-[#1a0dab]">{seoTitle || (name ? `${name} au Gabon | Odm's Shopping` : "Titre du produit")}</p>
                <p className="line-clamp-2 text-xs text-[#4d5156]">{seoDesc || shortDesc || "La description affichée sous le titre dans les résultats."}</p>
              </div>
              <Label text="Titre" hint={`${seoTitle.length} caractères, 60 conseillés au maximum`}><input name="seo_title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className={cn(FIELD, "h-10")} /></Label>
              <Label text="Description" hint={`${seoDesc.length} caractères, 155 conseillés au maximum`}><textarea name="seo_description" value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} rows={2} className={cn(FIELD, "resize-y py-2.5")} /></Label>
            </div>
          </details>
        </div>

        <div className="grid min-w-0 gap-2.5 @6xl:gap-3.5">
          <section aria-label="Aperçu" className={cn("overflow-hidden", SURFACE)}>
            <p className={cn("px-3.5 py-2.5 text-[11px] font-medium", MUTED)}>Aperçu dans la boutique</p>
            <div className="mx-3.5 overflow-hidden rounded-xl bg-white text-ink">
              <div className="relative aspect-[4/3] bg-[#eef1f6]">
                {photo ? <Image src={photo} alt="" fill sizes="350px" className="object-cover" /> : <span className="grid size-full place-items-center text-[#94a3b8]"><ImageOff size={26} aria-hidden /></span>}
                <span className="absolute left-2.5 top-2.5 flex gap-1 text-[11px] font-bold text-white">{discount > 0 && <span className="rounded-md bg-[#dc2626] px-1.5 py-0.5">-{discount} %</span>}{isNew && <span className="rounded-md bg-green-deep px-1.5 py-0.5">Nouveau</span>}</span>
              </div>
              <div className="p-3">
                <p className="truncate text-[11px] text-text-secondary">{[placed.brand, placed.category].filter(Boolean).join(", ") || "Sans catégorie"}</p>
                <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">{name || "Nom du produit"}</p>
                <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2"><span className="text-base font-extrabold">{formatPrice(now)}</span>{discount > 0 && <s className="text-xs text-text-secondary">{formatPrice(before)}</s>}</p>
              </div>
            </div>
            <div className="p-3.5">
              <div className="flex items-center justify-between text-xs"><span className="font-semibold text-white">{done === steps.length ? "Fiche complète" : `Fiche complète à ${Math.round((done / steps.length) * 100)} %`}</span><span className={cn("font-semibold", tone.text)}>{tone.label}</span></div>
              <div aria-hidden className="mt-2 flex gap-1">{steps.map(([label, ok]) => <span key={label} className={cn("h-1.5 flex-1 rounded-full transition-colors", ok ? "bg-[#3ddc84]" : "bg-white/12")} />)}</div>
              {done < steps.length && <ul className="mt-2.5 flex flex-wrap gap-1.5">{steps.filter(([, ok]) => !ok).map(([label]) => <li key={label} className="rounded-md bg-white/8 px-1.5 py-0.5 text-[11px] text-[#dfe6f2]">{label}</li>)}</ul>}
            </div>
          </section>

          <Panel title="Classement" icon={FolderTree}>
            <div className="space-y-3.5">
              <Label text="Catégorie"><select name="category_id" value={category} onChange={(e) => setCategory(e.target.value)} className={cn(FIELD, "h-10")}><option value="">Aucune</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Label>
              <Label text="Marque"><select name="brand_id" value={brand} onChange={(e) => setBrand(e.target.value)} className={cn(FIELD, "h-10")}><option value="">Aucune</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Label>
            </div>
          </Panel>

          <Panel title="Mise en vente" icon={Tag}>
            <Label text="Statut" hint={STATUS_HELP[status]}><select name="status" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} className={cn(FIELD, "h-10")}>{Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Label>
          </Panel>

          <Panel title="Mise en avant" icon={Star}>
            <div className="-mx-2 -my-1">
              <Switch name="is_new" label="Nouveauté" hint="Page Nouveautés" checked={isNew} onChange={setIsNew} />
              <Switch name="is_promo" label="Promotion" hint={promo && !discount ? "Ajoutez un ancien prix plus élevé" : "Page Promotions"} checked={promo} onChange={setPromo} />
              <Switch name="is_featured" label="Produit vedette" hint="Une étoile dans votre liste de produits" checked={featured} onChange={setFeatured} />
            </div>
          </Panel>
        </div>
      </div>

      <div className="sticky bottom-0 z-20 mt-3 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-white/12 bg-[#111b31]/95 p-2.5 shadow-2xl shadow-black/50 backdrop-blur">
        <p role="alert" className={cn("min-w-0 flex-1 px-1 text-xs", error ? "font-semibold text-[#ff9d9d]" : MUTED)}>{error ? `La fiche n'a pas été enregistrée : ${error}` : sending ? "Envoi du fichier en cours…" : null}</p>
        <Link href="/admin/produits" className={cn(BUTTON, QUIET, "h-10 px-4")}>Annuler</Link>
        <button type="submit" disabled={saving || sending} className={cn(BUTTON, GREEN, "h-10 px-4 text-[13px]")}>{saving ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Check size={15} aria-hidden />}{saving ? "Enregistrement…" : product ? "Enregistrer" : "Créer le produit"}</button>
      </div>
    </form>
  );
}
