"use client";

import { useRef, useState, useTransition } from "react";
import { Film, Loader2, X } from "lucide-react";
import { uploadMedia, type MediaBucket } from "@/lib/upload";

/**
 * Upload d'une seule vidéo. L'URL est soumise via un input caché `name`.
 * Le fichier part directement au stockage Supabase.
 */
export default function VideoUploadField({
  name,
  bucket,
  label,
  defaultValue,
  onBusy,
}: {
  name: string;
  bucket: MediaBucket;
  label: string;
  defaultValue?: string;
  onBusy?: (busy: boolean) => void;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const MAX_SIZE = 50 * 1024 * 1024; // 50 Mo (aligné sur file_size_limit du bucket)

  const handleFile = (file: File) => {
    setError(null);
    if (file.size > MAX_SIZE) {
      setError(`Vidéo trop lourde (${(file.size / 1024 / 1024).toFixed(0)} Mo). Maximum 50 Mo.`);
      return;
    }
    onBusy?.(true);
    startTransition(async () => {
      const res = await uploadMedia(bucket, file);
      if (res.error || !res.url) setError(res.error ?? "Échec de l'upload");
      else setUrl(res.url);
      onBusy?.(false);
    });
  };

  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-[#dfe6f2]">{label}</p>
      <input type="hidden" name={name} value={url} />

      {url ? (
        <div className="relative rounded-lg border border-white/10 overflow-hidden">
          <video src={url} controls className="w-full max-h-48 bg-black" />
          <button
            type="button"
            onClick={() => setUrl("")}
            className="absolute right-1 top-1 grid size-7 place-items-center rounded-md bg-black/65 text-white transition-colors hover:bg-red"
            aria-label="Retirer la vidéo"
            title="Retirer la vidéo"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={pending}
          className="flex h-20 w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-white/20 bg-white/[.03] text-[#a9b6cc] transition-colors hover:border-[#3ddc84] hover:text-[#5ff0a0] disabled:opacity-60"
        >
          {pending ? <Loader2 size={20} className="animate-spin" /> : <Film size={20} />}
          <span className="text-[11px] font-medium">{pending ? "Envoi…" : "Choisir une vidéo"}</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
      {error && <p className="mt-1.5 text-xs text-[#ff9d9d]" role="alert">{error}</p>}
    </div>
  );
}
