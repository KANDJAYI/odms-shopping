"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Star, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { uploadMedia, type MediaBucket } from "@/lib/upload";

/**
 * Upload de plusieurs photos (max `max`, 5 par défaut).
 * Chaque URL est soumise au formulaire via des inputs cachés `name` (getAll côté action).
 * La première photo est utilisée comme image principale.
 */
export default function MultiImageUpload({
  name,
  bucket,
  label,
  defaultValues,
  max = 5,
  onChange,
  onBusy,
}: {
  name: string;
  bucket: MediaBucket;
  label: string;
  defaultValues?: string[];
  max?: number;
  onChange?: (urls: string[]) => void;
  /** Un envoi est en cours : la fiche ne doit pas être enregistrée sans ses photos. */
  onBusy?: (busy: boolean) => void;
}) {
  const [urls, setUrls] = useState<string[]>(defaultValues ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (next: string[]) => {
    setUrls(next);
    onChange?.(next);
  };

  const handleFiles = (files: FileList) => {
    setError(null);
    const room = max - urls.length;
    if (room <= 0) return;
    const toUpload = Array.from(files).slice(0, room);

    onBusy?.(true);
    startTransition(async () => {
      const uploaded: string[] = [];
      for (const file of toUpload) {
        const res = await uploadMedia(bucket, file);
        if (res.error || !res.url) { setError(res.error ?? "Échec de l'upload"); continue; }
        uploaded.push(res.url);
      }
      if (uploaded.length) update([...urls, ...uploaded].slice(0, max));
      onBusy?.(false);
    });
  };

  const makeMain = (url: string) => update([url, ...urls.filter((u) => u !== url)]);
  const remove = (url: string) => update(urls.filter((u) => u !== url));

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-xs font-semibold text-[#dfe6f2]">{label}</p>
        <span className="text-[11px] tabular-nums text-[#a9b6cc]">{urls.length}/{max}</span>
      </div>

      {/* Inputs cachés soumis au formulaire */}
      {urls.map((url, i) => <input key={i} type="hidden" name={name} value={url} />)}

      <div className="grid grid-cols-4 gap-2">
        {urls.map((url, i) => (
          <div key={url} className={cn("group relative aspect-square overflow-hidden rounded-lg bg-[#eef1f6]", i === 0 && "col-span-4 aspect-[4/3] ring-2 ring-[#3ddc84]")}>
            <Image src={url} alt={`Photo ${i + 1}`} fill sizes={i === 0 ? "360px" : "120px"} className="object-cover" />
            {i === 0 && (
              <span className="absolute bottom-2 left-2 rounded-md bg-green-deep px-2 py-1 text-[11px] font-semibold text-white">Photo principale</span>
            )}
            {i > 0 && (
              <button type="button" onClick={() => makeMain(url)} aria-label={`Mettre la photo ${i + 1} en principale`} title="Mettre en photo principale" className="absolute bottom-1 left-1 grid size-7 place-items-center rounded-md bg-black/65 text-white transition-colors hover:bg-green-deep"><Star size={13} aria-hidden /></button>
            )}
            <button
              type="button"
              onClick={() => remove(url)}
              aria-label={`Retirer la photo ${i + 1}`}
              className="absolute right-1 top-1 grid size-7 place-items-center rounded-md bg-black/65 text-white transition-colors hover:bg-red"
              title="Retirer"
            >
              <X size={13} />
            </button>
          </div>
        ))}

        {urls.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={pending}
            className={cn("flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-white/20 bg-white/[.03] text-[#a9b6cc] transition-colors hover:border-[#3ddc84] hover:text-[#5ff0a0] disabled:opacity-60", urls.length === 0 ? "col-span-4 aspect-[4/3]" : "aspect-square")}
          >
            {pending ? <Loader2 size={20} className="animate-spin" /> : <ImagePlus size={urls.length ? 18 : 28} />}
            <span className="text-[11px] font-semibold">{pending ? "Envoi…" : urls.length ? "Ajouter" : "Ajouter des photos"}</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {error && <p className="mt-1.5 text-xs text-[#ff9d9d]" role="alert">{error}</p>}
    </div>
  );
}
