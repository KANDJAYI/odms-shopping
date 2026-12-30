"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ImagePlus, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Réduit la photo dans le navigateur (1600 px, WebP) : envoi rapide et boutique légère. */
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("conversion"))), "image/webp", 0.84));
}

export default function ImageUploader({
  bucket, value, onChange, max = 8,
}: { bucket: "products" | "categories" | "brands"; value: string[]; onChange: (urls: string[]) => void; max?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const storage = createClient().storage.from(bucket);
    const urls: string[] = [];
    for (const file of Array.from(files).slice(0, max - (max === 1 ? 0 : value.length))) {
      try {
        const blob = await compress(file);
        // Safari ne sait pas produire du WebP et renvoie du PNG.
        const ext = blob.type === "image/webp" ? "webp" : "png";
        const { data, error: failed } = await storage.upload(`${crypto.randomUUID()}.${ext}`, blob, { contentType: blob.type, cacheControl: "31536000" });
        if (failed) throw failed;
        urls.push(storage.getPublicUrl(data.path).data.publicUrl);
      } catch (e) {
        console.error("upload", e);
        setError(`« ${file.name} » n'a pas pu être envoyée. Vérifiez que c'est une photo JPG, PNG ou WebP et que le script SQL a été exécuté.`);
      }
    }
    if (urls.length) onChange(max === 1 ? urls : [...value, ...urls]);
    if (input.current) input.current.value = "";
    setBusy(false);
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-3">
        {value.map((url, i) => (
          <li key={url} className="relative w-28 aspect-[4/5] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
            <Image src={url} alt={`Photo ${i + 1}`} fill sizes="112px" className="object-cover" />
            {i === 0 && max > 1 && <span className="absolute left-1.5 bottom-1.5 rounded bg-night text-white text-[11px] font-semibold px-1.5 py-0.5">Principale</span>}
            <button type="button" onClick={() => onChange(value.filter((u) => u !== url))} aria-label={`Retirer la photo ${i + 1}`} className="absolute top-1 right-1 grid place-items-center w-8 h-8 rounded-lg bg-white/95 text-red"><X size={15} /></button>
            {i > 0 && <button type="button" onClick={() => onChange(value.with(i - 1, url).with(i, value[i - 1]))} aria-label={`Avancer la photo ${i + 1}`} className="absolute top-1 left-1 grid place-items-center w-8 h-8 rounded-lg bg-white/95"><ChevronLeft size={15} /></button>}
          </li>
        ))}
        {(value.length < max || max === 1) && (
          <li>
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="grid place-content-center justify-items-center gap-2 w-28 aspect-[4/5] rounded-xl border-2 border-dashed border-slate-300 text-sm font-medium text-text-secondary hover:border-green hover:text-green-deep">
              {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}{busy ? "Envoi…" : max === 1 && value.length ? "Remplacer" : "Ajouter"}
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} hidden onChange={(e) => upload(e.target.files)} />
      {error && <p role="alert" className="mt-2 text-sm text-red">{error}</p>}
    </div>
  );
}
