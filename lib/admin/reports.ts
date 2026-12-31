import type { PaymentMethod } from "@/types";
import { phoneKey } from "./customers";
import { shortDate, startOfDay, type RawOrder, type RawProduct, type SeriesPoint } from "./dashboard";
import { mapCity } from "./gabon";

export type ReportKey = "month" | "quarter" | "year";
export type ReportOrder = RawOrder & { user_id: string | null; customer_phone: string | null };
export interface RawReport { orders: ReportOrder[]; products: Pick<RawProduct, "id" | "name" | "main_image_url" | "category">[]; now: number; complete: boolean }

export interface ProductRank { id: string | null; name: string; image: string | null; sales: number; quantity: number; before: number }
export interface Advice { icon: "clock" | "product" | "city" | "up" | "down" | "cancel" | "loyal"; title: string; detail: string }
export interface Report {
  range: string; sales: number; previousSales: number; orders: number; previousOrders: number; basket: number; previousBasket: number;
  series: SeriesPoint[]; best: { label: string; sales: number } | null;
  /** Lignes : lundi à dimanche. Colonnes : tranches de deux heures. */
  heat: number[][];
  products: ProductRank[]; categories: { name: string; sales: number; before: number }[];
  cities: { name: string; orders: number; sales: number }[]; elsewhere: number;
  customers: number; returning: number; previousCustomers: number;
  outcome: { delivered: number; running: number; cancelled: number; returned: number }; deliveryHours: number | null;
  methods: { id: PaymentMethod; sales: number }[];
  advice: Advice[];
}
export interface MonthPace { name: string; sales: number; estimate: number | null; last: number; lastName: string; day: number; days: number }
export interface Reports { now: number; complete: boolean; pace: MonthPace; periods: Record<ReportKey, Report> }

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** Heure du Gabon : UTC+1 toute l'année. */
const OFFSET = HOUR;
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
export const WEEK = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const slotName = (i: number) => `${i * 2} h – ${i * 2 + 2} h`;

const local = (time: number) => new Date(time + OFFSET);
const at = (o: { created_at: string }) => Date.parse(o.created_at);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const isSale = (o: RawOrder) => o.order_status !== "cancelled" && o.order_status !== "returned";
const revenue = (orders: RawOrder[]) => sum(orders.map((o) => o.total_amount));
/** Premier instant du mois, décalé de n mois. */
const monthStart = (time: number, shift = 0) => { const d = local(time); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + shift, 1) - OFFSET; };
const day = (time: number) => { const d = local(time); return `${d.getUTCDate()} ${SHORT[d.getUTCMonth()]}`; };
const who = (o: ReportOrder) => phoneKey(o.customer_phone) || o.user_id || o.id;
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** Découpe une période et la précédente en tranches de même rang. */
function calendar(key: ReportKey, now: number) {
  if (key === "year") {
    const edge = (i: number) => monthStart(now, i - 11);
    return { count: 12, from: edge, before: (i: number) => monthStart(now, i - 23), name: (i: number) => { const d = local(edge(i)); return [SHORT[d.getUTCMonth()], `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`]; } };
  }
  const days = key === "month" ? 30 : 91, step = (key === "month" ? 1 : 7) * DAY, start = startOfDay(now) - (days - 1) * DAY;
  const from = (i: number) => start + i * step;
  return { count: days * DAY / step, from, before: (i: number) => from(i) - days * DAY, name: (i: number) => (key === "month" ? [day(from(i)), shortDate(from(i))] : [day(from(i)), `Du ${day(from(i))} au ${day(from(i) + 6 * DAY)}`]) };
}

function buildReport(key: ReportKey, raw: RawReport, firstSale: Map<string, number>): Report {
  const { count, from, before, name } = calendar(key, raw.now), start = from(0), past = before(0);
  // Même avancement : le 10 du mois se compare au 10 du même mois un an plus tôt.
  const cut = Math.min(before(count - 1) + (raw.now - from(count - 1)), start - 1);
  const inside = (a: number, b: number) => raw.orders.filter((o) => at(o) >= a && at(o) <= b);
  // Une boutique ouverte en cours de route ne se compare pas : la hausse serait fausse.
  const comparable = Math.min(...firstSale.values()) < past + (start - past) / 4;
  const all = inside(start, raw.now), sold = all.filter(isSale), old = comparable ? inside(past, cut).filter(isSale) : [], wholeOld = inside(past, start - 1).filter(isSale);

  const slotOf = (time: number, edge: (i: number) => number) => { let i = count - 1; while (i > 0 && time < edge(i)) i--; return i; };
  const series = Array.from({ length: count }, (_, i): SeriesPoint => { const [label, full] = name(i); return { label, full, orders: 0, previous: 0, sales: 0 }; });
  for (const o of sold) { const s = series[slotOf(at(o), from)]; s.sales += o.total_amount; s.orders = s.sales; }
  for (const o of wholeOld) series[slotOf(at(o), before)].previous += o.total_amount;
  const top = series.reduce((a, b) => (b.sales > a.sales ? b : a));

  const heat = WEEK.map(() => new Array<number>(12).fill(0));
  for (const o of sold) { const d = local(at(o)); heat[(d.getUTCDay() + 6) % 7][d.getUTCHours() >> 1]++; }

  const info = new Map(raw.products.map((p) => [p.id, p]));
  const rank = <T extends { sales: number; before: number }>(keyOf: (item: RawOrder["items"][number]) => string, make: (item: RawOrder["items"][number]) => T, add?: (row: T, quantity: number) => void) => {
    const rows = new Map<string, T>();
    for (const [list, field] of [[sold, "sales"], [old, "before"]] as const) for (const item of list.flatMap((o) => o.items)) {
      const id = keyOf(item), row = rows.get(id) ?? make(item);
      row[field] += item.total_price;
      if (field === "sales") add?.(row, item.quantity);
      rows.set(id, row);
    }
    return [...rows.values()].filter((r) => r.sales > 0).sort((a, b) => b.sales - a.sales);
  };
  const products = rank((i) => i.product_id ?? i.product_name, (i): ProductRank => { const p = i.product_id ? info.get(i.product_id) : undefined; return { id: p?.id ?? null, name: p?.name ?? i.product_name, image: p?.main_image_url ?? null, sales: 0, quantity: 0, before: 0 }; }, (row, quantity) => { row.quantity += quantity; });
  const categoryOf = (i: RawOrder["items"][number]) => (i.product_id && info.get(i.product_id)?.category?.name) || "Sans catégorie";
  const categories = rank(categoryOf, (i) => ({ name: categoryOf(i), sales: 0, before: 0 }));

  const towns = new Map<string, { name: string; orders: number; sales: number }>();
  let elsewhere = 0;
  for (const o of sold) {
    const city = mapCity(o.delivery_city);
    if (!city) { elsewhere++; continue; }
    const row = towns.get(city) ?? { name: city, orders: 0, sales: 0 };
    row.orders++; row.sales += o.total_amount; towns.set(city, row);
  }
  const cities = [...towns.values()].sort((a, b) => b.orders - a.orders);

  const buyers = new Set(sold.map(who)), returning = new Set(sold.filter((o) => firstSale.get(who(o))! < at(o)).map(who)).size;
  const has = (status: string) => all.filter((o) => o.order_status === status).length;
  const outcome = { delivered: has("delivered"), cancelled: has("cancelled"), returned: has("returned"), running: 0 };
  outcome.running = all.length - outcome.delivered - outcome.cancelled - outcome.returned;
  const delays = all.flatMap((o) => { const t = o.order_status === "delivered" && o.tracking.find((x) => x.status === "delivered"); return t ? [(at(t) - at(o)) / HOUR] : []; }).sort((a, b) => a - b);

  const sales = revenue(sold), report = {
    range: key === "year" ? `De ${name(0)[1]} à ${name(11)[1]}` : `Du ${day(start)} au ${day(raw.now)}`,
    sales, previousSales: revenue(old), orders: sold.length, previousOrders: old.length,
    basket: sold.length ? sales / sold.length : 0, previousBasket: old.length ? revenue(old) / old.length : 0,
    series, best: top.sales ? { label: top.full, sales: top.sales } : null, heat, products: products.slice(0, 8), categories,
    cities, elsewhere, customers: buyers.size, returning, previousCustomers: new Set(old.map(who)).size,
    outcome, deliveryHours: delays.length ? delays[delays.length >> 1] : null,
    methods: (["cash_on_delivery", "airtel_money", "moov_money"] as const).map((id) => ({ id, sales: revenue(sold.filter((o) => o.payment_method === id)) })),
  };
  return { ...report, advice: advise(report) };
}

/** Quelques phrases utiles, seulement quand il y a assez de ventes pour les affirmer. */
function advise(r: Omit<Report, "advice">): Advice[] {
  if (r.orders < 8) return [];
  const list: Advice[] = [], items = sum(r.categories.map((c) => c.sales)), closed = r.outcome.delivered + r.outcome.cancelled + r.outcome.returned;
  const lost = percent(r.outcome.cancelled + r.outcome.returned, closed);
  if (closed >= 8 && lost >= 15) list.push({ icon: "cancel", title: `${lost} % des commandes sont perdues`, detail: "Annulées ou retournées. Appelez chaque client avant d'envoyer le colis." });

  const cells = r.heat.flat(), peak = cells.indexOf(Math.max(...cells)), slot = peak % 12;
  list.push({ icon: "clock", title: `Le ${WEEK[Math.floor(peak / 12)]}, de ${slot * 2} h à ${slot * 2 + 2} h`, detail: "Votre moment le plus chargé. Publiez vos offres TikTok et Facebook juste avant." });

  const moves = r.categories.filter((c) => c.before > 0 && Math.max(c.sales, c.before) >= items * 0.08).map((c) => ({ ...c, move: Math.round((c.sales / c.before - 1) * 100) })).sort((a, b) => Math.abs(b.move) - Math.abs(a.move));
  if (moves[0] && Math.abs(moves[0].move) >= 20) list.push(moves[0].move > 0
    ? { icon: "up", title: `${moves[0].name} : + ${moves[0].move} %`, detail: "Ce rayon monte. Ajoutez des modèles et mettez-le en avant." }
    : { icon: "down", title: `${moves[0].name} : − ${-moves[0].move} %`, detail: "Ce rayon baisse. Une promotion ou de nouvelles photos peuvent aider." });

  const [first] = r.products;
  if (first) list.push({ icon: "product", title: `${first.name} : ${percent(first.sales, items)} % des ventes`, detail: "Votre meilleur article. Gardez toujours du stock." });
  if (r.customers >= 8) list.push({ icon: "loyal", title: `${percent(r.returning, r.customers)} % des clients étaient déjà venus`, detail: "Un message WhatsApp après la livraison les fait revenir." });
  const [town] = r.cities;
  if (town && r.cities.length > 1) list.push({ icon: "city", title: `${town.name} : ${percent(town.orders, r.orders)} % des commandes`, detail: `${r.cities[1].name} suit avec ${percent(r.cities[1].orders, r.orders)} %.` });
  return list.slice(0, 4);
}

function monthPace({ orders, now }: RawReport): MonthPace {
  const start = monthStart(now), end = monthStart(now, 1), last = monthStart(now, -1);
  const sold = orders.filter(isSale), sales = revenue(sold.filter((o) => at(o) >= start && at(o) <= now)), spent = now - start;
  return {
    name: MONTHS[local(start).getUTCMonth()], lastName: MONTHS[local(last).getUTCMonth()], sales, last: revenue(sold.filter((o) => at(o) >= last && at(o) < start)),
    // Trop tôt dans le mois, une estimation ne veut rien dire.
    estimate: spent >= 5 * DAY && sales > 0 ? (sales / spent) * (end - start) : null,
    day: local(now).getUTCDate(), days: Math.round((end - start) / DAY),
  };
}

export function buildReports(raw: RawReport): Reports {
  const firstSale = new Map<string, number>();
  for (const o of raw.orders) if (isSale(o)) firstSale.set(who(o), Math.min(firstSale.get(who(o)) ?? Infinity, at(o)));
  return { now: raw.now, complete: raw.complete, pace: monthPace(raw), periods: { month: buildReport("month", raw, firstSale), quarter: buildReport("quarter", raw, firstSale), year: buildReport("year", raw, firstSale) } };
}

export interface Box { x: number; y: number; w: number; h: number }
/** Surface partagée selon les valeurs (triées), en pour cent, dans un cadre de proportions données. */
export function treemap(values: number[], ratio = 1.8, box: Box = { x: 0, y: 0, w: 100, h: 100 }): Box[] {
  if (values.length < 2) return values.map(() => box);
  const whole = sum(values);
  let cut = 1, head = values[0];
  while (cut < values.length - 1 && head + values[cut] / 2 < whole / 2) head += values[cut++];
  const part = head / whole, wide = box.w * ratio >= box.h;
  const a = wide ? { ...box, w: box.w * part } : { ...box, h: box.h * part };
  const b = wide ? { ...box, x: box.x + a.w, w: box.w - a.w } : { ...box, y: box.y + a.h, h: box.h - a.h };
  return [...treemap(values.slice(0, cut), ratio, a), ...treemap(values.slice(cut), ratio, b)];
}
