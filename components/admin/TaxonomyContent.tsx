"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowDownAZ, ArrowUp, ArrowUpDown, Award, Boxes, Check, CircleAlert, CircleCheck, CornerDownRight, EyeOff, FolderOpen, GripVertical, Layers, Loader2, Package, Pencil, Plus, Trash2, X,
} from "lucide-react";
import ImageUploadField from "@/components/admin/ImageUploadField";
import { BUTTON, FIELD, Glow, GREEN, MUTED, QUIET, SearchBox, SURFACE, Tile } from "@/components/admin/dashboard/ui";
import { normalize } from "@/lib/catalog/filter";
import {
  adminCreateBrand, adminCreateCategory, adminDeleteBrand, adminDeleteCategory, adminReorderCategories, adminToggleBrandActive, adminToggleCategoryActive, adminUpdateBrand, adminUpdateCategory,
} from "@/lib/supabase/actions";
import type { TaxonomyProduct } from "@/lib/supabase/queries";
import { cn } from "@/lib/utils";

export type Kind = "category" | "brand";
export interface Item { id: string; name: string; description?: string | null; image?: string | null; is_active: boolean; parent_id?: string | null; sort_order: number }
type Result = { error?: string };

const TEXT = {
  category: {
    title: "Catégories", one: "catégorie", add: "Ajouter une catégorie", create: "Créer la catégorie", fresh: "Nouvelle catégorie", param: "categorie", sample: "Chaussures Homme",
    visible: "Elle apparaît dans les filtres de la boutique, dès qu'elle contient un produit en vente.", hidden: "Retirée des filtres. Ses produits, eux, restent en vente.", without: "Sans catégorie",
  },
  brand: {
    title: "Marques", one: "marque", add: "Ajouter une marque", create: "Créer la marque", fresh: "Nouvelle marque", param: "marque", sample: "Nike",
    visible: "Elle apparaît dans les filtres de la boutique, dès qu'elle contient un produit en vente.", hidden: "Retirée des filtres. Ses produits, eux, restent en vente.", without: "Sans marque",
  },
} as const;
const API = {
  category: { create: adminCreateCategory, update: adminUpdateCategory, remove: adminDeleteCategory, toggle: adminToggleCategoryActive },
  brand: { create: adminCreateBrand, update: adminUpdateBrand, remove: adminDeleteBrand, toggle: adminToggleBrandActive },
} as const;

/** Une couleur stable par nom, quand il n'y a pas encore d'image. */
const COLORS = ["from-[#15803d] to-[#0b3340]", "from-[#1d4ed8] to-[#172554]", "from-[#7c3aed] to-[#2e1065]", "from-[#be185d] to-[#4a0d2b]", "from-[#c2410c] to-[#431407]", "from-[#0e7490] to-[#083344]"];
const colorOf = (name: string) => COLORS[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length];
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const offline = (): Result => ({ error: "connexion impossible, réessayez." });

function Visible({ on, label, disabled, onChange, name }: { on: boolean; label: string; disabled?: boolean; onChange: (on: boolean) => void; name?: string }) {
  return (
    <span className="relative z-10 inline-flex shrink-0">
      <input type="checkbox" role="switch" name={name} aria-label={label} title={on ? "Visible, cliquez pour masquer" : "Masquée, cliquez pour afficher"} checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer h-6 w-10 cursor-pointer appearance-none rounded-full bg-white/18 outline-none transition-colors checked:bg-green focus-visible:ring-2 focus-visible:ring-green-light disabled:cursor-wait" />
      <span aria-hidden className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
    </span>
  );
}

/** Image choisie, sinon une photo de ses produits, sinon son initiale sur un fond de couleur. */
function Cover({ item, kind, photo, sizes, className }: { item: Item; kind: Kind; photo?: string; sizes: string; className?: string }) {
  const src = item.image || (kind === "category" ? photo : undefined);
  return (
    <span className={cn("relative block overflow-hidden", src ? (kind === "brand" ? "bg-white" : "bg-[#eef1f6]") : cn("bg-linear-to-br", colorOf(item.name)), className)}>
      {src ? <Image src={src} alt="" fill sizes={sizes} className={cn("transition-transform duration-500 group-hover:scale-105", kind === "brand" ? "object-contain p-[12%]" : "object-cover")} />
        : <span aria-hidden className="grid size-full place-items-center text-[length:min(4rem,38cqw)] font-black uppercase leading-none text-white/28">{item.name.trim().slice(0, 1)}</span>}
    </span>
  );
}

function Editor({ kind, item, items, onClose, onSaved }: { kind: Kind; item: Item | null; items: Item[]; onClose: () => void; onSaved: (text: string) => void }) {
  const t = TEXT[kind];
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(item?.name ?? "");
  const [active, setActive] = useState(item?.is_active ?? true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  useEffect(() => { dialog.current?.showModal(); }, []);

  // Une catégorie ne peut pas être rangée dans elle-même, ni dans une de ses sous-catégories.
  const inside = (id: string | null | undefined, depth = 0): boolean => Boolean(id && item && depth < 20 && (id === item.id || inside(items.find((i) => i.id === id)?.parent_id, depth + 1)));
  const twin = items.find((i) => i.id !== item?.id && normalize(i.name.trim()) === normalize(name.trim()));

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.set("name", name.trim());
    form.set("is_active", String(active));
    setError("");
    startSaving(async () => {
      const result: Result = await (item ? API[kind].update(item.id, form) : API[kind].create(form)).catch(offline);
      if (result.error) return setError(result.error);
      onSaved(item ? `${name.trim()} est enregistrée` : `${name.trim()} est créée`);
    });
  };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="editor-title" className="m-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-white/10 bg-[#0e172a] text-[#dfe6f2] shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      <form onSubmit={submit} className="flex min-h-full flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/[.07] bg-[#111b31] px-4 py-3">
          <h2 id="editor-title" className="truncate text-base font-bold text-white">{item ? item.name : t.fresh}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="grid size-9 place-items-center rounded-lg text-[#c3cee0] hover:bg-white/10 hover:text-white"><X size={18} aria-hidden /></button>
        </header>

        <div className="flex-1 space-y-5 p-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Nom<span className="text-[#ff9d9d]"> *</span></span>
            <input name="name" value={name} onChange={(e) => setName(e.target.value)} required pattern=".*\S.*" autoFocus placeholder={t.sample} className={cn(FIELD, "h-10 text-sm font-semibold")} />
            {name.trim() && twin && <span className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#ffc98a]"><CircleAlert size={13} aria-hidden />« {twin.name} » existe déjà.</span>}
          </label>
          {kind === "category"
            ? <ImageUploadField name="image_url" bucket="categories" label="Image" hint="Sans image, une photo de ses produits est utilisée ici." defaultValue={item?.image ?? undefined} onBusy={setSending} />
            : <ImageUploadField name="logo_url" bucket="brands" label="Logo" hint="De préférence sur fond blanc ou transparent." contain defaultValue={item?.image ?? undefined} onBusy={setSending} />}
          {kind === "category" && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold">Rangée dans</span>
                <select name="parent_id" defaultValue={item?.parent_id ?? ""} className={cn(FIELD, "h-10")}>
                  <option value="">Aucune, c&apos;est une catégorie principale</option>
                  {items.filter((i) => !inside(i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </label>
              <input type="hidden" name="sort_order" value={item?.sort_order ?? Math.max(0, ...items.map((i) => i.sort_order)) + 1} />
            </>
          )}
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold">Description, facultative</span>
            <textarea name="description" defaultValue={item?.description ?? ""} rows={3} className={cn(FIELD, "resize-y py-2.5")} />
          </label>
          <div className="flex items-center justify-between gap-4 rounded-xl bg-white/5 p-3">
            <p><span className="block text-xs font-semibold text-white">{active ? "Visible" : "Masquée"}</span><span className={cn("mt-0.5 block text-[11px] leading-snug", MUTED)}>{active ? t.visible : t.hidden}</span></p>
            <Visible on={active} label="Visible dans la boutique" onChange={setActive} />
          </div>
        </div>

        <footer className="sticky bottom-0 z-20 border-t border-white/[.07] bg-[#111b31] p-4">
          {error && <p role="alert" className="mb-2.5 text-xs font-semibold text-[#ff9d9d]">Non enregistré : {error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={cn(BUTTON, QUIET, "h-10 px-4")}>Annuler</button>
            <button type="submit" disabled={saving || sending} className={cn(BUTTON, GREEN, "h-10 flex-1 text-[13px]")}>{saving || sending ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Check size={15} aria-hidden />}{sending ? "Envoi de l'image…" : saving ? "Enregistrement…" : item ? "Enregistrer" : t.create}</button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}

/** Mode « Ranger » : on déplace, puis on enregistre une seule fois. */
function Sorter({ items, countOf, photoOf, onClose, onSaved }: { items: Item[]; countOf: (id: string) => number; photoOf: (id: string) => string | undefined; onClose: () => void; onSaved: (text: string) => void }) {
  const [list, setList] = useState(items);
  const [dragged, setDragged] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const move = (id: string, to: number) => setList((all) => {
    const from = all.findIndex((i) => i.id === id);
    if (from < 0 || to < 0 || to >= all.length || from === to) return all;
    const next = [...all];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });
  const save = () => startSaving(async () => {
    const result: Result = await adminReorderCategories(list.map((i) => i.id)).catch(offline);
    if (result.error) return setError(result.error);
    onSaved("Le nouvel ordre est enregistré");
  });
  const arrow = "grid size-9 place-items-center rounded-lg text-[#c3cee0] hover:bg-white/10 hover:text-white disabled:opacity-25 disabled:hover:bg-transparent";

  return (
    <section aria-label="Ranger les catégories" className={cn("mt-2.5 overflow-hidden @6xl:mt-3.5", SURFACE)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] p-3.5">
        <div><h2 className="text-[13px] font-semibold text-white">Ranger les catégories</h2><p className={cn("mt-0.5 text-[11px]", MUTED)}>Vos clients les voient dans cet ordre dans les filtres de la boutique.</p></div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setList([...list].sort((a, b) => a.name.localeCompare(b.name, "fr")))} className={cn(BUTTON, QUIET)}><ArrowDownAZ size={14} aria-hidden />De A à Z</button>
          <button type="button" onClick={() => setList([...list].sort((a, b) => countOf(b.id) - countOf(a.id)))} className={cn(BUTTON, QUIET)}><Boxes size={14} aria-hidden />Les plus remplies d&apos;abord</button>
        </div>
      </div>
      <ol className="divide-y divide-white/[.06]">
        {list.map((item, i) => (
          <li key={item.id} draggable={!saving} onDragStart={(e) => { setDragged(item.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", item.id); }} onDragEnd={() => setDragged(null)}
            onDragOver={(e) => { e.preventDefault(); if (dragged && dragged !== item.id) move(dragged, i); }} onDrop={(e) => e.preventDefault()}
            className={cn("flex items-center gap-3 px-3.5 py-2 transition-colors", dragged === item.id ? "bg-[#3987e5]/20" : "hover:bg-white/[.04]")}>
            <GripVertical size={16} aria-hidden className={cn("hidden shrink-0 cursor-grab @2xl:block", MUTED)} />
            <span className="w-5 shrink-0 text-right text-xs font-bold tabular-nums text-white">{i + 1}</span>
            <Cover item={item} kind="category" photo={photoOf(item.id)} sizes="40px" className="@container size-10 shrink-0 rounded-lg" />
            <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-white">{item.name}</span><span className={cn("block text-[11px]", MUTED)}>{plural(countOf(item.id), "produit")}</span></span>
            <button type="button" disabled={saving || i === 0} onClick={() => move(item.id, i - 1)} aria-label={`Monter ${item.name}`} title="Monter" className={arrow}><ArrowUp size={16} aria-hidden /></button>
            <button type="button" disabled={saving || i === list.length - 1} onClick={() => move(item.id, i + 1)} aria-label={`Descendre ${item.name}`} title="Descendre" className={arrow}><ArrowDown size={16} aria-hidden /></button>
          </li>
        ))}
      </ol>
      <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t border-white/12 bg-[#111b31] p-3">
        <p role="alert" className="min-w-0 flex-1 text-xs font-semibold text-[#ff9d9d]">{error && `Ordre non enregistré : ${error}`}</p>
        <button type="button" onClick={onClose} className={cn(BUTTON, QUIET, "h-10 px-4")}>Annuler</button>
        <button type="button" onClick={save} disabled={saving} className={cn(BUTTON, GREEN, "h-10 px-4")}>{saving ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Check size={15} aria-hidden />}Enregistrer l&apos;ordre</button>
      </div>
    </section>
  );
}

export default function TaxonomyContent({ kind, items: given, products }: { kind: Kind; items: Item[]; products: TaxonomyProduct[] }) {
  const t = TEXT[kind];
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"all" | "empty" | "hidden">("all");
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [sorting, setSorting] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startSaving] = useTransition();

  const items = useMemo(() => [...given].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "fr")), [given]);
  const { counts, photos, orphans } = useMemo(() => {
    const counts = new Map<string, number>(), photos = new Map<string, string>();
    let orphans = 0;
    for (const p of products) {
      const id = kind === "category" ? p.category_id : p.brand_id;
      if (!id) { orphans++; continue; }
      counts.set(id, (counts.get(id) ?? 0) + 1);
      if (p.main_image_url && !photos.has(id)) photos.set(id, p.main_image_url);
    }
    return { counts, photos, orphans };
  }, [products, kind]);
  const countOf = (id: string) => counts.get(id) ?? 0;
  const childrenOf = (id: string) => items.filter((i) => i.parent_id === id).length;
  const nameOf = (id?: string | null) => items.find((i) => i.id === id)?.name;

  const is = { all: () => true, empty: (i: Item) => countOf(i.id) === 0 && childrenOf(i.id) === 0, hidden: (i: Item) => !i.is_active };
  const words = normalize(search).split(/\s+/).filter(Boolean);
  const shown = items.filter((i) => is[view](i) && words.every((w) => normalize(`${i.name} ${nameOf(i.parent_id) ?? ""}`).includes(w)));
  const empty = items.filter(is.empty).length, hidden = items.filter(is.hidden).length;
  const biggest = Math.max(1, ...counts.values());

  const run = (item: Item, action: () => Promise<Result>, done: string) => {
    setTarget(item.id);
    setNotice(null);
    startSaving(async () => {
      const { error } = await action().catch(offline);
      setNotice(error ? { text: `${item.name} n'a pas été modifiée : ${error}`, error: true } : { text: done });
      if (!error) router.refresh();
    });
  };
  const remove = (item: Item) => {
    const n = countOf(item.id), kids = childrenOf(item.id);
    if (n || kids) return setNotice({ error: true, text: `${item.name} ne peut pas être supprimée : elle contient ${n ? plural(n, "produit") : plural(kids, "sous-catégorie")}. ${n ? "Changez-les" : "Déplacez-les"} d'abord, ou masquez-la.` });
    if (window.confirm(`Supprimer définitivement « ${item.name} » ?`)) run(item, () => API[kind].remove(item.id), `${item.name} est supprimée`);
  };
  const saved = (text: string) => { setEditing(null); setSorting(false); setNotice({ text }); router.refresh(); };
  const tile = (key: typeof view) => ({ active: view === key && !search.trim() && !sorting, onClick: () => { setView(key); setSearch(""); setSorting(false); } });
  const icon = "grid size-8 place-items-center rounded-lg text-[#c3cee0] transition-colors hover:bg-white/12 hover:text-white disabled:opacity-50";

  return (
    <div className="@container relative isolate text-[#dfe6f2]">
      <Glow />
      <header className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-white">{t.title}</h1>
          <p className={cn("mt-0.5 text-xs", MUTED)}>{items.length ? `${plural(products.length - orphans, "produit")} ${products.length - orphans > 1 ? "répartis" : "rangé"} dans ${plural(items.length - empty, t.one)}.` : `Ajoutez votre première ${t.one}.`}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {kind === "category" && items.length > 1 && !sorting && <button type="button" onClick={() => { setNotice(null); setSorting(true); }} className={cn(BUTTON, QUIET, "h-10 px-3.5 text-[13px]")}><ArrowUpDown size={15} aria-hidden />Ranger</button>}
          <button type="button" onClick={() => setEditing("new")} className={cn(BUTTON, GREEN, "h-10 px-4 text-[13px] shadow-lg shadow-green-deep/30")}><Plus size={16} aria-hidden />{t.add}</button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4 @6xl:gap-3.5">
        <Tile label={t.title} value={String(items.length)} icon={kind === "brand" ? Award : Layers} tint="bg-white/18 text-white" className="border-white/12 bg-linear-to-br from-[#157a3c] via-[#0f5a38] to-[#0b3340]" note={`${items.length - hidden} visible${items.length - hidden > 1 ? "s" : ""}`} {...tile("all")} />
        <Tile label="Vides" value={String(empty)} icon={empty ? FolderOpen : CircleCheck} tint={empty ? "bg-[#ffb35c]/20 text-[#ffc98a]" : "bg-[#3ddc84]/18 text-[#6ff0a8]"} className={empty ? "border-[#ffb35c]/45 from-[#3d2c1c] to-[#221a17]" : undefined} note={empty ? "Vos clients ne les voient pas" : "Toutes ont des produits"} {...tile("empty")} />
        <Tile label="Masquées" value={String(hidden)} icon={EyeOff} tint="bg-white/10 text-[#dfe6f2]" note={hidden ? "Absentes des filtres" : "Aucune"} {...tile("hidden")} />
        <Tile label={t.without} value={String(orphans)} icon={orphans ? Package : CircleCheck} tint={orphans ? "bg-[#a78bfa]/20 text-[#cdbdff]" : "bg-[#3ddc84]/18 text-[#6ff0a8]"} note={orphans ? "Voir ces produits" : "Tous vos produits sont rangés"} active={false} onClick={() => router.push(`/admin/produits?${t.param}=aucune`)} />
      </div>

      <div aria-live="polite">
        {notice && (
          <div className={cn("mt-2.5 flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white", notice.error ? "bg-[#3b1d25]" : "bg-[#12402b]")}>
            {notice.error ? <CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b7b]" /> : <CircleCheck size={16} aria-hidden className="shrink-0 text-[#5ff0a0]" />}
            <p className="min-w-0 flex-1">{notice.text}</p>
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer le message" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/10"><X size={14} aria-hidden /></button>
          </div>
        )}
      </div>

      {sorting ? <Sorter items={items} countOf={countOf} photoOf={(id) => photos.get(id)} onClose={() => setSorting(false)} onSaved={saved} /> : (
        <>
          <div className={cn("mt-2.5 p-3 @6xl:mt-3.5", SURFACE)}><SearchBox label={`Rechercher une ${t.one}`} placeholder={`Rechercher une ${t.one}`} value={search} onChange={setSearch} /></div>
          {shown.length === 0 ? (
            <div className={cn("mt-2.5 grid justify-items-center gap-1.5 px-4 py-14 text-center", SURFACE)}>
              <p className="text-sm font-semibold text-white">Aucune {t.one} ici</p>
              {items.length > 0 && <button type="button" onClick={tile("all").onClick} className="text-xs font-semibold text-[#8ab8f5] hover:underline">Tout afficher</button>}
            </div>
          ) : (
            <ul aria-label={t.title} className={cn("mt-2.5 grid grid-cols-2 gap-2.5 @2xl:grid-cols-3 @3xl:grid-cols-4 @6xl:mt-3.5 @6xl:gap-3.5", kind === "brand" ? "@6xl:grid-cols-6" : "@6xl:grid-cols-5")}>
              {shown.map((item) => {
                const n = countOf(item.id), parent = nameOf(item.parent_id), working = busy && target === item.id;
                return (
                  <li key={item.id} className={cn("group relative flex min-w-0 flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-white/25", SURFACE)}>
                    <div className={cn("relative transition-opacity", !item.is_active && "opacity-45")}>
                      <Cover item={item} kind={kind} photo={photos.get(item.id)} sizes="(max-width: 640px) 50vw, 260px" className="@container aspect-[4/3]" />
                      {kind === "category" && <span aria-hidden className="absolute inset-0 bg-linear-to-t from-[#0b1326] via-[#0b1326]/25 to-transparent" />}
                      {n > 0 && <span className="absolute right-2 top-2 rounded-md bg-[#0b1326]/85 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">{plural(n, "produit")}</span>}
                    </div>
                    <div className={cn("relative flex flex-1 flex-col gap-2 px-3 pb-2.5", kind === "category" ? "-mt-7" : "pt-2.5")}>
                      <div className="min-w-0">
                        <button type="button" onClick={() => setEditing(item)} className="line-clamp-2 text-left text-sm font-bold leading-snug text-white after:absolute after:inset-0 after:-top-40 focus-visible:underline focus-visible:outline-none">{item.name}</button>
                        {parent && <p className={cn("mt-0.5 flex items-center gap-1 text-[11px]", MUTED)}><CornerDownRight size={11} aria-hidden /><span className="truncate">{parent}</span></p>}
                      </div>
                      <div className="mt-auto">
                        {n > 0 ? <div aria-hidden className="h-1 overflow-hidden rounded-full bg-white/9"><div className="h-full rounded-full bg-[#3ddc84]" style={{ width: `${Math.max(6, (n / biggest) * 100)}%` }} /></div> : <p className="text-[11px] font-medium text-[#ffc98a]">Aucun produit</p>}
                        <div className="mt-2 flex items-center justify-between gap-1 border-t border-white/[.07] pt-2">
                          <Visible on={item.is_active} label={`${item.name} visible dans la boutique`} disabled={busy} onChange={(on) => run(item, () => API[kind].toggle(item.id, on), `${item.name} est ${on ? "visible" : "masquée"}`)} />
                          <div className="relative z-10 -mr-1.5 flex">
                            {working ? <span className={icon}><Loader2 size={15} aria-label="En cours" className="animate-spin" /></span> : n > 0
                              ? <Link href={`/admin/produits?${t.param}=${item.id}`} aria-label={`Voir les produits de ${item.name}`} title="Voir ses produits" className={icon}><Package size={15} aria-hidden /></Link>
                              : <button type="button" disabled={busy} onClick={() => remove(item)} aria-label={`Supprimer ${item.name}`} title="Supprimer" className={cn(icon, "hover:bg-[#ff6b6b]/18 hover:text-[#ff9d9d]")}><Trash2 size={15} aria-hidden /></button>}
                            <button type="button" onClick={() => setEditing(item)} aria-label={`Modifier ${item.name}`} title="Modifier" className={icon}><Pencil size={15} aria-hidden /></button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {editing && <Editor kind={kind} item={editing === "new" ? null : editing} items={items} onClose={() => setEditing(null)} onSaved={saved} />}
    </div>
  );
}
