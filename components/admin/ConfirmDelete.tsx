"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";

export default function ConfirmDelete({ name, action }: { name: string; action: () => Promise<{ error?: string }> }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button" disabled={pending} title="Supprimer" aria-label={`Supprimer ${name}`}
      onClick={() => {
        if (!confirm(`Supprimer « ${name} » ? Cette action est définitive.`)) return;
        start(async () => {
          const { error } = await action();
          if (error) alert(`Suppression impossible : ${error}`);
          else router.refresh();
        });
      }}
      className="grid place-items-center w-9 h-9 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red transition-colors"
    >
      {pending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
    </button>
  );
}
