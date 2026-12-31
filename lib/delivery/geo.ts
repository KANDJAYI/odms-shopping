import { cityLatLng, mapCity } from "@/lib/admin/gabon";
import { normalize } from "@/lib/catalog/filter";
import { SHOP_GEO } from "@/lib/constants";
import type { Order } from "@/types";
import { QUARTERS } from "./quarters";

/** [longitude, latitude], comme sur la carte. */
export type LngLat = [number, number];
export type Located = Pick<Order, "id" | "delivery_city" | "delivery_district" | "delivery_latitude" | "delivery_longitude">;
/** exact : position donnée par le client ou placée à la main. quarter : centre du quartier. city : centre de la ville. */
export interface Place { at: LngLat; precision: "exact" | "quarter" | "city" }

export const SHOP: LngLat = [SHOP_GEO.longitude, SHOP_GEO.latitude];

const key = (text: string) => normalize(text).replace(/[^a-z0-9]+/g, " ").replace(/\bpk\s*(\d+)/g, "pk$1").trim();
// Les noms longs d'abord : « Akébé Kinguélé » avant « Akébé ».
const KNOWN = Object.entries(QUARTERS).map(([name, [lat, lng]]) => ({ key: key(name), at: [lng, lat] as LngLat })).sort((a, b) => b.key.length - a.key.length);
const TOWNS: Record<string, LngLat> = { akanda: [9.3882, 0.5164], owendo: [9.4953, 0.3208] };

/** Décalage stable, pour que deux clients du même quartier ne se cachent pas. */
function spread([lng, lat]: LngLat, id: string, radius: number): LngLat {
  let hash = 7;
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const angle = ((hash % 360) * Math.PI) / 180, r = radius * (0.35 + ((hash >>> 9) % 100) / 154);
  return [lng + Math.cos(angle) * r, lat + Math.sin(angle) * r];
}

export function locate(order: Located): Place | null {
  if (order.delivery_latitude != null && order.delivery_longitude != null)
    return { at: [Number(order.delivery_longitude), Number(order.delivery_latitude)], precision: "exact" };
  const city = key(order.delivery_city), known = mapCity(order.delivery_city);
  if (known === "Libreville") {
    const district = ` ${key(order.delivery_district)} `;
    const quarter = KNOWN.find((q) => district.includes(` ${q.key} `));
    if (quarter) return { at: spread(quarter.at, order.id, 0.0022), precision: "quarter" };
    return { at: spread(TOWNS[city] ?? [9.4537, 0.4037], order.id, 0.007), precision: "city" };
  }
  if (!known) return null;
  const [lat, lng] = cityLatLng(known);
  return { at: spread([lng, lat], order.id, 0.006), precision: "city" };
}

/** Distance à vol d'oiseau, en km. */
export function distance([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const rad = Math.PI / 180, a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}
/** Une rue n'est jamais droite : on compte 35 % de plus que la ligne directe. */
export const roadKm = (a: LngLat, b: LngLat) => distance(a, b) * 1.35;
const KMH = 22, STOP_MINUTES = 6;
export const travelMinutes = (km: number) => (km / KMH) * 60;
export const isLocal = (at: LngLat) => distance(SHOP, at) < 45;

const length = (start: LngLat, path: LngLat[]) => path.reduce((total, at, i) => total + roadKm(i ? path[i - 1] : start, at), 0);

/** Ordre de passage le plus court : au plus proche d'abord, puis on défait les croisements (2-opt). */
export function optimise<T extends { at: LngLat }>(start: LngLat, stops: T[]): T[] {
  const left = [...stops], path: T[] = [];
  let from = start;
  while (left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i++) if (distance(from, left[i].at) < distance(from, left[best].at)) best = i;
    const [next] = left.splice(best, 1);
    path.push(next);
    from = next.at;
  }
  const total = (list: T[]) => length(start, list.map((s) => s.at));
  let current = path, cost = total(path);
  for (let round = 0, better = true; better && round < 30; round++) {
    better = false;
    for (let i = 0; i < current.length - 1; i++) for (let j = i + 1; j < current.length; j++) {
      const candidate = [...current.slice(0, i), ...current.slice(i, j + 1).reverse(), ...current.slice(j + 1)], price = total(candidate);
      if (price < cost - 1e-9) { current = candidate; cost = price; better = true; }
    }
  }
  return current;
}

export function tour(start: LngLat, stops: { at: LngLat }[]) {
  const km = length(start, stops.map((s) => s.at));
  return { km, minutes: travelMinutes(km) + stops.length * STOP_MINUTES };
}

/** Répartit les courses : chacune va à celui qui finira sa tournée le plus tôt en la prenant. */
export function distribute<T extends { id: string; at: LngLat }>(orders: T[], couriers: { id: string; start: LngLat; stops: { at: LngLat }[] }[]): Map<string, T[]> {
  const loads = couriers.map((c) => ({ ...c, stops: [...c.stops], added: [] as T[] }));
  if (!loads.length) return new Map();
  for (const order of [...orders].sort((a, b) => distance(SHOP, b.at) - distance(SHOP, a.at))) {
    let best = loads[0], fastest = Infinity;
    for (const load of loads) {
      const { minutes } = tour(load.start, optimise(load.start, [...load.stops, order]));
      if (minutes < fastest) { fastest = minutes; best = load; }
    }
    best.stops.push(order);
    best.added.push(order);
  }
  return new Map(loads.filter((l) => l.added.length).map((l) => [l.id, l.added]));
}

export const showKm = (km: number) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`);
export const showMinutes = (minutes: number) => {
  const m = Math.max(1, Math.round(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
};

/** Itinéraire guidé dans Google Maps. */
export function directions(order: Located): string {
  const place = locate(order);
  const target = place?.precision === "exact" ? `${place.at[1]},${place.at[0]}` : `${order.delivery_district}, ${order.delivery_city}, Gabon`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}`;
}
