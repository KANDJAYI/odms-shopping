"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, RefreshCw, X } from "lucide-react";
import { uploadMedia, type MediaBucket } from "@/lib/upload";
import { cn } from "@/lib/utils";

/** Une image, envoyée au stockage ; son adresse part avec le formulaire via un champ caché. */
export default function ImageUploadField({ name, bucket, label, hint, defaultValue, contain, onBusy }: {
  name: string; bucket: MediaBucket; label: string; hint?: string; defaultValue?: string;
  /** Logo : l'image entière sur fond blanc, sans la recadrer. */
  contain?: boolean;
  /** Un envoi est en cours : ne pas enregistrer sans l'image. */
  onBusy?: (busy: boolean) => void;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const send = (file: File) => {
    setError(null);
    onBusy?.(true);
    startTransition(async () => {
      const result = await uploadMedia(bucket, file);
      if (result.url) setUrl(result.url);
      else setError(result.error ?? "L'envoi a échoué.");
      onBusy?.(false);
    });
  };
  const over = "inline-flex h-8 items-center gap-1.5 rounded-md bg-black/70 px-2.5 text-xs font-semibold text-white transition-colors";

  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-[#dfe6f2]">{label}</p>
      <input type="hidden" name={name} value={url} />
      {url ? (
        <div className={cn("relative aspect-[16/9] overflow-hidden rounded-xl", contain ? "bg-white" : "bg-[#eef1f6]")}>
          <Image src={url} alt="Aperçu" fill sizes="416px" className={contain ? "object-contain p-6" : "object-cover"} />
          <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5">
            <button type="button" disabled={pending} onClick={() => input.current?.click()} className={cn(over, "hover:bg-black")}>{pending ? <Loader2 size={13} aria-hidden className="animate-spin" /> : <RefreshCw size={13} aria-hidden />}{pending ? "Envoi…" : "Changer"}</button>
            <button type="button" disabled={pending} onClick={() => setUrl("")} className={cn(over, "hover:bg-red")}><X size={13} aria-hidden />Retirer</button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={pending} onClick={() => input.current?.click()} className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-white/20 bg-white/[.03] text-[#a9b6cc] transition-colors hover:border-[#3ddc84] hover:text-[#5ff0a0] disabled:opacity-60">
          {pending ? <Loader2 size={24} aria-hidden className="animate-spin" /> : <ImagePlus size={26} aria-hidden />}
          <span className="text-xs font-semibold">{pending ? "Envoi…" : "Choisir une image"}</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" aria-label={label} className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) send(file); e.target.value = ""; }} />
      {error ? <p role="alert" className="mt-1.5 text-xs text-[#ff9d9d]">{error}</p> : hint && <p className="mt-1.5 text-[11px] text-[#a9b6cc]">{hint}</p>}
    </div>
  );
}
