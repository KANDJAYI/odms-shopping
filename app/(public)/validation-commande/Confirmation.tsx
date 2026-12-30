"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/brands";
import OrderView from "@/components/order/OrderView";
import { recallContact } from "@/lib/order-memory";
import { trackOrder } from "@/lib/supabase/actions";
import { getWhatsAppUrl } from "@/lib/utils";
import type { Order } from "@/types";

export default function Confirmation() {
  const number = useSearchParams().get("order") ?? "";
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (number) trackOrder(number, recallContact(number)).then((r) => setOrder(r.order)).catch(() => {});
  }, [number]);

  if (!number)
    return (
      <div className="wrap py-24 text-center min-h-[60vh]">
        <h1 className="title">Aucune commande à afficher</h1>
        <Link href="/suivi-commande" className="btn btn-primary mt-7">Suivre une commande</Link>
      </div>
    );

  return (
    <>
      <div className="bg-night text-white">
        <div className="wrap max-w-5xl! pt-12 md:pt-16 pb-24 md:pb-28">
          <span className="hero-in grid place-items-center w-16 h-16 rounded-2xl bg-green-light text-night"><Check size={34} strokeWidth={3} /></span>
          <h1 className="hero-in display text-[clamp(2.3rem,5.5vw,4rem)] mt-6">{order ? `Merci ${order.customer_name.split(" ")[0]}` : "Merci"},<br />commande enregistrée</h1>
          <p className="mt-5 text-white/80 md:text-lg max-w-lg">Nous vous écrivons sur WhatsApp pour confirmer la livraison. Votre numéro de commande :</p>
          <p className="mt-2 text-2xl md:text-3xl font-bold tracking-tight text-green-light tabular-nums">{number}</p>
        </div>
      </div>
      <div className="wrap max-w-5xl! -mt-14 pb-16">
        {order && <OrderView order={order} />}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!order && <div className="w-full h-14" aria-hidden="true" />}
          <Link href={`/suivi-commande?numero=${number}`} className="btn btn-dark">Suivre ma commande</Link>
          <Link href="/boutique" className="btn btn-ghost">Retour à la boutique</Link>
          <a href={getWhatsAppUrl(`Bonjour Odm's Shopping, j'ai une question concernant ma commande ${number}.`)} target="_blank" rel="noopener noreferrer" aria-label="Écrire sur WhatsApp à propos de cette commande" title="WhatsApp" className="grid place-items-center w-[3.1rem] h-[3.1rem] rounded-[.9rem] bg-[#25D366] text-white"><WhatsAppIcon size={25} /></a>
        </div>
      </div>
    </>
  );
}
