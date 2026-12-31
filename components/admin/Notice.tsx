"use client";

import { CircleAlert, CircleCheck, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NoticeData { text: string; error?: boolean; undo?: () => void }

/** Message de résultat, toujours visible en bas de la page. */
export default function Notice({ notice, onClose }: { notice: NoticeData | null; onClose: () => void }) {
  return (
    <div aria-live="polite" className="sticky bottom-2 z-20 mt-3">
      {notice && (
        <div className={cn("mx-auto flex max-w-xl items-center gap-2.5 rounded-xl border border-white/12 px-3.5 py-2.5 text-xs font-medium text-white shadow-2xl shadow-black/60", notice.error ? "bg-[#4a1f2a]" : "bg-[#14502f]")}>
          {notice.error ? <CircleAlert size={16} aria-hidden className="shrink-0 text-[#ff9d9d]" /> : <CircleCheck size={16} aria-hidden className="shrink-0 text-[#5ff0a0]" />}
          <p className="min-w-0 flex-1">{notice.text}</p>
          {notice.undo && <button type="button" onClick={notice.undo} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-white/14 px-2.5 font-semibold hover:bg-white/24"><RotateCcw size={13} aria-hidden />Annuler</button>}
          <button type="button" onClick={onClose} aria-label="Fermer le message" className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/10"><X size={14} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
