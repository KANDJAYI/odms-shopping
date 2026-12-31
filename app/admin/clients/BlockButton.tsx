"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CircleCheck, Loader2 } from "lucide-react";
import { BUTTON, QUIET } from "@/components/admin/dashboard/ui";
import { adminToggleUserActive } from "@/lib/supabase/actions";
import { cn } from "@/lib/utils";

export default function BlockButton({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const toggle = () => {
    if (active && !window.confirm(`Bloquer ${name} ?\n\nSon compte ne pourra plus s'ouvrir ni servir à commander. Vous pourrez le débloquer à tout moment.`)) return;
    setError("");
    start(async () => {
      const result: { error?: string } = await adminToggleUserActive(id, !active).catch(() => ({ error: "connexion impossible, réessayez." }));
      if (result.error) setError(result.error);
      else router.refresh();
    });
  };
  return (
    <>
      <button type="button" onClick={toggle} disabled={busy} className={cn(BUTTON, QUIET, "h-10 px-3.5", active && "text-[#ff9d9d] hover:bg-[#ff6b6b]/18")}>
        {busy ? <Loader2 size={15} aria-hidden className="animate-spin" /> : active ? <Ban size={15} aria-hidden /> : <CircleCheck size={15} aria-hidden />}{active ? "Bloquer" : "Débloquer"}
      </button>
      {error && <p role="alert" className="w-full text-xs font-semibold text-[#ff9d9d]">Non modifié : {error}</p>}
    </>
  );
}
