import { Bike, Car, Footprints, Motorbike, type LucideIcon } from "lucide-react";
import type { Order } from "@/types";

export const VEHICLES: Record<string, { label: string; icon: LucideIcon }> = {
  moto: { label: "Moto", icon: Motorbike }, voiture: { label: "Voiture", icon: Car }, velo: { label: "Vélo", icon: Bike }, pied: { label: "À pied", icon: Footprints },
};
export const vehicleOf = (vehicle?: string | null) => VEHICLES[vehicle ?? ""] ?? VEHICLES.moto;

/** Une couleur par livreur, la même sur la carte et dans les listes. */
export const COLORS = ["#3ddc84", "#60a5fa", "#fbbf24", "#f472b6", "#a78bfa", "#22d3ee", "#fb923c", "#a3e635"];

export interface DeliveryAgent {
  id: string; name: string; phone: string; vehicle: string; is_active: boolean; token: string;
  online: boolean; latitude: number | null; longitude: number | null; accuracy: number | null; heading: number | null; speed: number | null; seen_at: string | null; created_at: string;
}
export type AgentPosition = Pick<DeliveryAgent, "online" | "latitude" | "longitude" | "accuracy" | "heading" | "speed" | "seen_at">;

/** Sans nouvelles depuis 3 minutes, on ne le dit plus « en ligne ». */
export const presence = (a: DeliveryAgent, now: number): "online" | "lost" | "offline" =>
  !a.online || !a.seen_at ? "offline" : now - Date.parse(a.seen_at) < 180_000 ? "online" : "lost";

/** Ce que le livreur doit recevoir du client. */
export const toCollect = (o: Pick<Order, "payment_status" | "total_amount">) => (o.payment_status === "paid" || o.payment_status === "refunded" ? 0 : o.total_amount);
export const ACTIVE = ["confirmed", "preparing", "shipped", "out_for_delivery"];
export const ISSUES = ["Client absent", "Client injoignable", "Adresse introuvable", "Client a refusé le colis"];
