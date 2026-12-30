"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImageOff, Pencil, Plus } from "lucide-react";
import Field from "@/components/ui/Field";
import { adminDeleteTaxonomy, adminSaveTaxonomy } from "@/lib/supabase/admin-actions";
import { cn } from "@/lib/utils";
import ConfirmDelete from "./ConfirmDelete";
import ImageUploader from "./ImageUploader";

export interface TaxonomyItem { id: string; name: string; slug: string; description?: string | null; image?: string | null; sort_order?: number; is_active: boolean }

const TEXT = {
  categories: { title: "Catégories", add: "Ajouter une catégorie", edit: "Modifier la catégorie" },
  brands: { title: "Marques", add: "Ajouter une marque", edit: "Modifier la marque" },
};

/** Même écran pour les catégories et les marques. */
export default function TaxonomyManager({ table, items }: { table: "categories" | "brands"; items: TaxonomyItem[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<TaxonomyItem | null>(null);
  const [session, setSession] = useState(0);
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const text = TEXT[table];

  const open = (item: TaxonomyItem | null) => {
    setEditing(item); setImages(item?.image ? [item.image] : []); setError(null); setSession((s) => s + 1);
    dialog.current?.showModal();
  };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    start(async () => {
      const result = await adminSaveTaxonomy(table, editing?.id ?? null, {
        name: String(d.get("name")), description: String(d.get("description") ?? ""), image: images[0] ?? "",
        sort_order: Number(d.get("sort_order") ?? 0), is_active: d.has("is_active"),
      }).catch(() => ({ error: "Connexion interrompue. Réessayez." }));
      if (result.error) { setError(result.error); return; }
      dialog.current?.close();
      router.refresh();
    });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold tracking-tight">{text.title} <span className="text-text-secondary font-medium">({items.length})</span></h1>
        <button onClick={() => open(null)} className="btn btn-primary"><Plus size={18} /> {text.add}</button>
      </div>
      <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map((item) => (
          <li key={item.id} className={cn("card flex items-center gap-4 p-3", !item.is_active && "opacity-60")}>
            <span className="relative grid place-items-center w-14 h-14 shrink-0 rounded-xl overflow-hidden bg-slate-100">
              {item.image ? <Image src={item.image} alt="" fill sizes="56px" className={table === "brands" ? "object-contain p-1.5" : "object-cover"} /> : <ImageOff size={18} className="text-slate-400" />}
            </span>
            <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{item.name}</span><span className="block text-sm text-text-secondary truncate">{item.is_active ? item.slug : "Masquée"}</span></span>
            <button onClick={() => open(item)} title="Modifier" aria-label={`Modifier ${item.name}`} className="grid place-items-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink"><Pencil size={15} /></button>
            <ConfirmDelete name={item.name} action={() => adminDeleteTaxonomy(table, item.id)} />
          </li>
        ))}
      </ul>

      <dialog ref={dialog} className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-3xl bg-white text-ink p-6 md:p-8 backdrop:bg-night/60">
        <form key={session} onSubmit={submit} className="space-y-5">
          <h2 className="text-xl font-bold tracking-tight">{editing ? text.edit : text.add}</h2>
          <ImageUploader bucket={table} value={images} onChange={setImages} max={1} />
          <Field label="Nom" required><input name="name" required defaultValue={editing?.name} className="field" /></Field>
          <Field label="Description"><textarea name="description" rows={2} defaultValue={editing?.description ?? ""} className="field" /></Field>
          {table === "categories" && <Field label="Position dans la liste" required><input name="sort_order" type="number" required defaultValue={editing?.sort_order ?? items.length + 1} className="field" /></Field>}
          <label className="flex items-center gap-3"><input type="checkbox" name="is_active" defaultChecked={editing?.is_active ?? true} className="w-5 h-5 accent-green-deep" /> Visible dans la boutique</label>
          {error && <p role="alert" className="rounded-xl bg-red-50 text-red-800 px-4 py-3">{error}</p>}
          <div className="flex gap-3"><button disabled={pending} className="btn btn-primary">{pending ? "Enregistrement…" : "Enregistrer"}</button><button type="button" onClick={() => dialog.current?.close()} className="btn btn-ghost">Annuler</button></div>
        </form>
      </dialog>
    </div>
  );
}
