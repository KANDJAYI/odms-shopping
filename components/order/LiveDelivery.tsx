"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { LocateFixed, Loader2, Check } from "lucide-react";
import { vehicleOf } from "@/lib/delivery/couriers";
import { distance, locate, roadKm, showKm, type LngLat } from "@/lib/delivery/geo";
import { createClient } from "@/lib/supabase/client";
import type { Order } from "@/types";

const LiveMap = dynamic(() => import("@/components/map/LiveMap"), { ssr: false });

/** Le livreur sur la carte, uniquement quand il est vraiment en route et que sa position est récente. */
function CourierMap({ order }: { order: Order }) {
  const { latitude, longitude, name, vehicle, heading } = order.courier!;
  const { icon: Icon } = vehicleOf(vehicle);
  const place = useMemo(() => locate(order), [order]);
  const at = useMemo<LngLat | null>(() => (latitude != null && longitude != null ? [longitude, latitude] : null), [latitude, longitude]);
  const stops = useMemo(() => (place ? [{ id: "vous", at: place.at, color: "#3ddc84", label: "", title: "Votre adresse", exact: place.precision === "exact" }] : []), [place]);
  const couriers = useMemo(() => (at ? [{ id: "livreur", at, color: "#60a5fa", name, vehicle, heading }] : []), [at, name, vehicle, heading]);
  const near = at && place && place.precision !== "city" ? distance(at, place.at) : null;
  return (
    <section className="card overflow-hidden" aria-label="Votre livreur">
      <div className="flex items-center gap-4 p-5 md:px-8">
        <span className="grid size-13 shrink-0 place-items-center rounded-full bg-night text-green-light"><Icon size={25} aria-hidden /></span>
        <div role="status"><p className="text-lg font-bold leading-snug">{near != null && near < 0.4 && place?.precision === "exact" ? `${name} arrive chez vous` : `${name} est en route`}</p>
          <p className="text-[15px] text-text-secondary">{at ? `${near != null ? `À environ ${showKm(roadKm(at, place!.at))}. ` : ""}D'autres livraisons peuvent passer avant la vôtre.` : "Sa position s'affichera ici dès qu'elle sera disponible."}</p></div>
      </div>
      {at && <LiveMap showShop={false} stops={stops} couriers={couriers} fitKey="client" className="h-80 md:h-96" />}
    </section>
  );
}

/** Beaucoup d'adresses n'ont pas de numéro : la position du téléphone guide le livreur. */
function SharePosition({ order, contact }: { order: Order; contact: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "denied" | "failed">(order.delivery_latitude != null ? "done" : "idle");
  const share = () => {
    if (!navigator.geolocation) return setState("denied");
    setState("busy");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const { data, error } = await createClient().rpc("share_position", { p_number: order.order_number, p_contact: contact, p_lat: coords.latitude, p_lng: coords.longitude });
      setState(error || !data ? "failed" : "done");
    }, () => setState("denied"), { enableHighAccuracy: true, timeout: 20_000 });
  };
  return (
    <section className="card flex flex-wrap items-center gap-x-6 gap-y-4 p-5 md:px-8" aria-label="Votre position">
      <div className="min-w-0 flex-1 basis-60"><p className="font-bold">{state === "done" ? "Le livreur a votre position exacte" : "Aidez le livreur à vous trouver"}</p>
        <p role="status" className="text-[15px] text-text-secondary">{state === "denied" ? "La localisation est bloquée sur votre téléphone." : state === "failed" ? "L'envoi n'a pas marché. Réessayez, en étant au Gabon." : state === "done" ? "Vous avez changé d'endroit ? Envoyez-la de nouveau." : "Appuyez depuis l'endroit où vous voulez être livré."}</p></div>
      <button type="button" onClick={share} disabled={state === "busy"} className={state === "done" ? "btn btn-ghost" : "btn btn-dark"}>{state === "busy" ? <Loader2 size={18} aria-hidden className="animate-spin" /> : state === "done" ? <Check size={18} aria-hidden /> : <LocateFixed size={18} aria-hidden />}{state === "done" ? "Mettre à jour" : "Envoyer ma position"}</button>
    </section>
  );
}

export default function LiveDelivery({ order, contact }: { order: Order; contact: string }) {
  const over = ["delivered", "cancelled", "returned"].includes(order.order_status);
  // « courier » n'existe qu'avec la migration 004 : sans elle, rien ne s'affiche.
  if (over || !("courier" in order)) return null;
  return <>{order.courier && <CourierMap order={order} />}<SharePosition key={order.order_number} order={order} contact={contact} /></>;
}
