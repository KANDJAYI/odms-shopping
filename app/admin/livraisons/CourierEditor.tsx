"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Check, Copy, KeyRound, Loader2, MessageCircle, Power, Trash2, X } from "lucide-react";
import { BUTTON, FIELD, GREEN, MUTED, QUIET } from "@/components/admin/dashboard/ui";
import { VEHICLES, type DeliveryAgent } from "@/lib/delivery/couriers";
import { adminDeleteCourier, adminRenewCourierLink, adminSaveCourier, adminSetCourierActive } from "@/lib/supabase/actions";
import { cn, getClientWhatsAppUrl } from "@/lib/utils";

export const courierLink = (a: DeliveryAgent) => `${window.location.origin}/livreur/${a.token}`;
export const sendLink = (a: DeliveryAgent) => window.open(getClientWhatsAppUrl(a.phone,
  `Bonjour ${a.name}, voici votre page de livraison Odm's Shopping :\n${courierLink(a)}\n\nOuvrez-la, appuyez sur « Commencer ma tournée » et acceptez la localisation. Ce lien est personnel : ne le partagez pas.`), "_blank", "noopener,noreferrer");

export default function CourierEditor({ agent, busyStops, onClose, onDone }: { agent: DeliveryAgent | null; busyStops: number; onClose: () => void; onDone: (text: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  useEffect(() => { dialog.current?.showModal(); }, []);

  const run = (action: () => Promise<{ error?: string }>, done: string) => {
    setError("");
    start(async () => {
      const result = await action().catch(() => ({ error: "connexion impossible, réessayez." }));
      if (result.error) setError(result.error);
      else onDone(done);
    });
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), name = String(f.get("name")).trim();
    run(() => adminSaveCourier({ id: agent?.id, name, phone: String(f.get("phone")), vehicle: String(f.get("vehicle")) }), agent ? `${name} : modifications enregistrées` : `${name} est dans l'équipe. Envoyez-lui son lien`);
  };
  const copy = () => navigator.clipboard.writeText(courierLink(agent!)).then(() => setCopied(true), () => setError("la copie est bloquée par le navigateur."));
  const action = cn(BUTTON, QUIET, "h-10 w-full justify-start px-3 text-[13px]");

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="courier-title" className="m-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-white/10 bg-[#0e172a] text-[#dfe6f2] shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[.07] bg-[#111b31] px-4 py-3">
        <h2 id="courier-title" className="truncate text-base font-bold text-white">{agent?.name ?? "Nouveau livreur"}</h2>
        <button type="button" onClick={onClose} aria-label="Fermer" className="grid size-9 place-items-center rounded-lg text-[#c3cee0] hover:bg-white/10 hover:text-white"><X size={18} aria-hidden /></button>
      </header>
      <form onSubmit={submit} className="space-y-5 p-4">
        <label className="block"><span className="mb-1.5 block text-xs font-semibold">Nom<span className="text-[#ff9d9d]"> *</span></span><input name="name" required minLength={2} maxLength={80} autoFocus={!agent} defaultValue={agent?.name} autoComplete="off" className={cn(FIELD, "h-10")} /></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold">Numéro WhatsApp<span className="text-[#ff9d9d]"> *</span></span><input name="phone" type="tel" required defaultValue={agent?.phone} placeholder="062 57 37 48" autoComplete="off" className={cn(FIELD, "h-10")} /></label>
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold">Il se déplace</legend>
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(VEHICLES).map(([id, { label, icon: Icon }]) => (
              <label key={id} className="grid cursor-pointer justify-items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-3 text-[11px] font-semibold transition-colors hover:border-white/30 has-checked:border-[#3ddc84] has-checked:bg-[#3ddc84]/14 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-green-light">
                <input type="radio" name="vehicle" value={id} defaultChecked={(agent?.vehicle ?? "moto") === id} className="sr-only" /><Icon size={22} aria-hidden />{label}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-xs font-semibold text-[#ff9d9d]">Non enregistré : {error}</p>}
        <button type="submit" disabled={busy} className={cn(BUTTON, GREEN, "h-11 w-full text-[13px]")}>{busy ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Check size={15} aria-hidden />}{agent ? "Enregistrer" : "Ajouter à l'équipe"}</button>
      </form>
      {agent && (
        <section aria-labelledby="courier-link" className="space-y-2 border-t border-white/[.07] p-4">
          <h3 id="courier-link" className="text-[13px] font-semibold text-white">Sa page de livraison</h3>
          <p className={cn("pb-1 text-xs leading-relaxed", MUTED)}>Un lien personnel, sans mot de passe. Il y voit ses courses et partage sa position pendant sa tournée.</p>
          {agent.is_active && <>
            <button type="button" onClick={() => sendLink(agent)} className={cn(action, "bg-[#25D366]/16 text-[#6ff0a8]")}><MessageCircle size={16} aria-hidden />Envoyer son lien sur WhatsApp</button>
            <button type="button" onClick={copy} className={action}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? "Lien copié" : "Copier le lien"}</button>
            <button type="button" disabled={busy} onClick={() => window.confirm(`Créer un nouveau lien pour ${agent.name} ?\n\nL'ancien ne marchera plus. Il faudra lui envoyer le nouveau.`) && run(() => adminRenewCourierLink(agent.id), `${agent.name} a un nouveau lien. Envoyez-le-lui`)} className={action}><KeyRound size={16} aria-hidden />Changer le lien, s&apos;il est perdu ou partagé</button>
          </>}
          <button type="button" disabled={busy} onClick={() => run(() => adminSetCourierActive(agent.id, !agent.is_active), `${agent.name} est ${agent.is_active ? "en pause" : "de retour"}`)} className={action}><Power size={16} aria-hidden />{agent.is_active ? "Mettre en pause" : "Remettre en service"}</button>
          <button type="button" disabled={busy || busyStops > 0} title={busyStops ? "Confiez d'abord ses courses à quelqu'un d'autre" : undefined} onClick={() => window.confirm(`Supprimer définitivement ${agent.name} ?`) && run(() => adminDeleteCourier(agent.id), `${agent.name} est supprimé`)} className={cn(action, "text-[#ff9d9d]")}><Trash2 size={16} aria-hidden />{busyStops ? "Suppression impossible : il a des courses" : "Supprimer"}</button>
        </section>
      )}
    </dialog>
  );
}
