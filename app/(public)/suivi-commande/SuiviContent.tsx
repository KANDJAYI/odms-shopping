"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/brands";
import LiveDelivery from "@/components/order/LiveDelivery";
import OrderView from "@/components/order/OrderView";
import ReviewOrder from "@/components/order/ReviewOrder";
import Field from "@/components/ui/Field";
import { recallContact, rememberOrder } from "@/lib/order-memory";
import { trackOrder } from "@/lib/supabase/actions";
import { getWhatsAppUrl } from "@/lib/utils";
import type { Order } from "@/types";

export default function SuiviContent() {
  const initial = useSearchParams().get("numero") ?? "";
  const [number, setNumber] = useState(initial);
  const [contact, setContact] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Lien direct : client connecté, administrateur, ou commande passée pendant cette visite.
  useEffect(() => {
    if (initial) trackOrder(initial, recallContact(initial)).then((r) => setOrder(r.order)).catch(() => {});
  }, [initial]);

  // Relecture régulière : plus rapprochée quand le livreur est en route.
  const followed = order?.order_number, status = order?.order_status;
  const known = followed ? recallContact(followed) ?? "" : "";
  useEffect(() => {
    if (!followed || !status || ["delivered", "cancelled", "returned"].includes(status)) return;
    const id = setInterval(() => {
      if (!document.hidden) trackOrder(followed, known).then((r) => { if (r.order) setOrder(r.order); }).catch(() => {});
    }, status === "out_for_delivery" ? 12_000 : 60_000);
    return () => clearInterval(id);
  }, [followed, status, known]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const result = await trackOrder(number.trim(), contact.trim()).catch(() => ({ order: null, error: true }));
    setOrder(result.order);
    if (result.order) rememberOrder(result.order.order_number, contact.trim());
    else setMessage(result.error
      ? "Le suivi est momentanément indisponible. Réessayez dans un instant."
      : "Aucune commande ne correspond. Vérifiez le numéro, et le téléphone ou l'email donné à la commande.");
    setLoading(false);
  };

  return (
    <>
      <div className="bg-night text-white">
        <div className="wrap max-w-5xl! pt-12 md:pt-16 pb-28">
          <h1 className="display text-[clamp(2.3rem,5.5vw,4rem)]">Où est ma commande ?</h1>
          <p className="mt-4 text-white/80 md:text-lg max-w-lg">Entrez le numéro reçu à la commande, et votre téléphone ou votre email.</p>
        </div>
      </div>
      <div className="wrap max-w-5xl! -mt-16 pb-16 space-y-5">
        <form onSubmit={submit} className="card p-5 md:p-8 grid md:grid-cols-[1fr_1fr_auto] gap-5 items-end">
          <Field label="Numéro de commande" required><input required value={number} onChange={(e) => setNumber(e.target.value)} placeholder="ODMS-2026-123456" autoCapitalize="characters" className="field" /></Field>
          <Field label="Téléphone ou email" required><input required value={contact} onChange={(e) => setContact(e.target.value)} placeholder="62 57 37 48" className="field" /></Field>
          <button disabled={loading} className="btn btn-primary">{loading ? <Loader2 size={18} className="animate-spin" aria-label="Recherche" /> : "Suivre"}</button>
          {message && <p role="alert" className="md:col-span-3 rounded-xl bg-red-50 text-red-800 px-4 py-3">{message}</p>}
        </form>
        {order && <><h2 className="title pt-3">Commande {order.order_number}</h2><LiveDelivery order={order} contact={known} />{order.order_status === "delivered" && <ReviewOrder key={order.order_number} number={order.order_number} contact={known} />}<OrderView order={order} /></>}
        <div className="flex flex-wrap items-center justify-between gap-5 pt-3">
          <p className="text-text-secondary">Vous avez un compte ? <Link href="/compte/commandes" prefetch={false} className="font-medium text-green-deep underline underline-offset-4">Voir toutes mes commandes</Link></p>
          <div className="flex gap-2.5">
            <a href={getWhatsAppUrl(`Bonjour Odm's Shopping, j'ai une question concernant ma commande ${order?.order_number ?? number}.`)} target="_blank" rel="noopener noreferrer" aria-label="Demander de l'aide sur WhatsApp" title="WhatsApp" className="grid place-items-center w-12 h-12 rounded-xl bg-[#25D366] text-white"><WhatsAppIcon size={25} /></a>
            <a href="tel:+24162573748" aria-label="Appeler le +241 62 57 37 48" title="Appeler" className="grid place-items-center w-12 h-12 rounded-xl bg-[#2563EB] text-white"><Phone size={22} /></a>
          </div>
        </div>
      </div>
    </>
  );
}
