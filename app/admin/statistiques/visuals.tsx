"use client";

import { useState, type KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Crown, Package } from "lucide-react";
import { change } from "@/components/admin/dashboard/cards";
import { BLUE } from "@/components/admin/dashboard/charts";
import { amount, MUTED } from "@/components/admin/dashboard/ui";
import { slotName, treemap, WEEK, type MonthPace, type ProductRank } from "@/lib/admin/reports";
import { cn, formatPrice } from "@/lib/utils";

/** Variation par rapport à la période précédente. */
export function Trend({ now, before, className }: { now: number; before: number; className?: string }) {
  const value = change(now, before);
  if (value === null) return null;
  return <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums", value > 0 ? "bg-[#3ddc84]/16 text-[#6ff0a8]" : value < 0 ? "bg-[#ff6b6b]/16 text-[#ff9d9d]" : "bg-white/10 text-[#dfe6f2]", className)}>{value > 0 ? "+ " : value < 0 ? "− " : ""}{value > 999 ? "de 999" : Math.abs(value)} %</span>;
}

/** Le mois en cours : un anneau qui se remplit jusqu'au total du mois dernier. */
export function MonthRing({ pace }: { pace: MonthPace }) {
  const share = pace.last ? Math.round((pace.sales / pace.last) * 100) : 0, time = (pace.day / pace.days) * 100;
  const ring = { cx: 60, cy: 60, r: 50, fill: "none", pathLength: 100 };
  return (
    <div className="flex flex-1 flex-col items-center justify-around gap-4">
      <div className="relative grid size-48 place-items-center" role="meter" aria-label="Ventes du mois face au mois dernier" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, share)} aria-valuetext={pace.last ? `${share} % du total de ${pace.lastName}` : "Rien à comparer"}>
        <span aria-hidden className="absolute inset-6 rounded-full bg-[#3ddc84]/25 blur-2xl" />
        <svg viewBox="0 0 120 120" aria-hidden className="absolute inset-0 -rotate-90 overflow-visible">
          <defs><linearGradient id="month-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5ff0a0" /><stop offset="1" stopColor="#16a34a" /></linearGradient></defs>
          <circle {...ring} stroke="#fff" strokeOpacity=".09" strokeWidth="10" />
          {share > 0 && <circle {...ring} stroke="url(#month-ring)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${Math.min(100, share)} 100`} className="motion-safe:animate-[ring-in_1s_ease-out]" />}
          {/* Où en est le mois : devant le trait, vous êtes en avance. */}
          {pace.last > 0 && <line x1="103" x2="117" y1="60" y2="60" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${time * 3.6} 60 60)`} />}
        </svg>
        <div className="relative text-center"><p className="text-[26px] font-extrabold leading-none tracking-tight text-white">{amount(pace.sales)}</p><p className="mt-1 text-[11px] text-[#c3cee0]">FCFA en {pace.name}</p>{pace.last > 0 && <p className="mt-2 text-[11px] font-bold text-[#6ff0a8]">{share} % de {pace.lastName}</p>}</div>
      </div>
      <dl className="w-full space-y-2 text-xs">
        {pace.last > 0 && <div className="flex justify-between gap-3"><dt className={MUTED}>Total de {pace.lastName}</dt><dd className="font-bold tabular-nums text-white">{amount(pace.last)}</dd></div>}
        <div className="flex justify-between gap-3"><dt className={MUTED}>Jour du mois</dt><dd className="font-bold tabular-nums text-white">{pace.day} sur {pace.days}</dd></div>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-white/7 px-3 py-2.5"><dt className="text-[#dfe6f2]">{pace.estimate ? "À ce rythme, fin du mois" : "Estimation de fin de mois"}</dt><dd className="font-extrabold tabular-nums text-white">{pace.estimate ? `≈ ${amount(pace.estimate)}` : "dès le 6"}</dd></div>
      </dl>
    </div>
  );
}

function Photo({ product, size, className }: { product: ProductRank; size: number; className?: string }) {
  return <span className={cn("grid shrink-0 place-items-center overflow-hidden bg-white text-ink", className)}>{product.image ? <Image src={product.image} alt="" width={size} height={size} className="size-full object-cover" /> : <Package size={size / 3} aria-hidden />}</span>;
}
function Name({ product, className }: { product: ProductRank; className?: string }) {
  return product.id ? <Link href={`/admin/produits/${product.id}/modifier`} prefetch={false} className={cn("hover:underline", className)}>{product.name}</Link> : <span className={className}>{product.name}</span>;
}

const STEPS = [
  { place: 2, order: "order-1", height: "h-16 @2xl:h-20", photo: "size-18 @2xl:size-22", metal: "from-[#dfe6f2] to-[#8d9bb3]", light: "from-[#c3cee0]/28", ring: "ring-[#c3cee0]" },
  { place: 1, order: "order-2", height: "h-24 @2xl:h-30", photo: "size-22 @2xl:size-28", metal: "from-[#ffe08a] to-[#d99a1c]", light: "from-[#ffc94d]/32", ring: "ring-[#ffc94d]" },
  { place: 3, order: "order-3", height: "h-12 @2xl:h-14", photo: "size-18 @2xl:size-22", metal: "from-[#f0b48a] to-[#a4632f]", light: "from-[#e0905a]/28", ring: "ring-[#e0905a]" },
];
/** Les trois meilleurs articles sur un podium, les suivants en liste. */
export function Podium({ products }: { products: ProductRank[] }) {
  const rest = products.slice(3), max = products[0]?.sales ?? 1;
  return (
    <div className="grid flex-1 items-end gap-5 @4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <ol className="flex items-end justify-center gap-2 pt-7 @2xl:gap-3">
        {products.slice(0, 3).map((p, i) => {
          const step = STEPS.find((s) => s.place === i + 1)!;
          return (
            <li key={p.id ?? p.name} className={cn("flex min-w-0 max-w-44 flex-1 flex-col items-center text-center", step.order)}>
              <span className="relative">
                {i === 0 && <Crown size={26} aria-hidden fill="#ffc94d" className="absolute -top-7 left-1/2 -translate-x-1/2 text-[#ffc94d]" />}
                <Photo product={p} size={112} className={cn("rounded-2xl shadow-xl shadow-black/50 ring-2", step.photo, step.ring)} />
              </span>
              <Name product={p} className="mt-2.5 line-clamp-2 min-h-8 text-xs font-semibold leading-4 text-white" />
              <p className="mt-1 text-[13px] font-extrabold tabular-nums text-white">{amount(p.sales)}</p>
              <p className={cn("mb-2 text-[11px]", MUTED)}>{p.quantity} vendu{p.quantity > 1 ? "s" : ""}</p>
              <span className={cn("relative grid w-full place-items-center overflow-hidden rounded-t-xl bg-linear-to-b to-transparent", step.height, step.light)}>
                <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1 bg-linear-to-r", step.metal)} />
                <span className={cn("bg-linear-to-b bg-clip-text text-3xl font-black text-transparent @2xl:text-4xl", step.metal)}><span className="sr-only">Place </span>{i + 1}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {rest.length > 0 && (
        <ol start={4} className="space-y-3 self-center">
          {rest.map((p, i) => (
            <li key={p.id ?? p.name} className="flex items-center gap-3">
              <span className={cn("w-3 shrink-0 text-xs font-bold tabular-nums", MUTED)}>{i + 4}</span>
              <Photo product={p} size={40} className="size-10 rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-xs"><Name product={p} className="min-w-0 truncate font-medium text-white" /><span className="shrink-0 font-bold tabular-nums text-white">{amount(p.sales)}</span></div>
                <span aria-hidden className="mt-1.5 block h-1.5 rounded-full bg-white/8"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, (p.sales / max) * 100)}%`, background: BLUE }} /></span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Chaque rayon occupe une surface à la mesure de ses ventes. */
export function CategoryMap({ rows }: { rows: { name: string; sales: number; before: number }[] }) {
  const whole = rows.reduce((t, r) => t + r.sales, 0);
  // Trop petits pour être lus, les derniers rayons sont réunis ; le tableau les détaille.
  const small = rows.filter((r, i) => i > 5 || r.sales < whole * 0.06), others = small.length > 1 ? small : [], top = rows.slice(0, rows.length - others.length);
  const tiles = others.length ? [...top, { name: "Autres rayons", sales: others.reduce((t, r) => t + r.sales, 0), before: others.reduce((t, r) => t + r.before, 0) }].sort((a, b) => b.sales - a.sales) : top;
  const boxes = treemap(tiles.map((t) => t.sales));
  return (
    <ul className="relative min-h-72 flex-1">
      {tiles.map((t, i) => {
        const { x, y, w, h } = boxes[i], big = w * h > 1500, tiny = w < 17 || h < 17;
        return (
          <li key={t.name} title={`${t.name} : ${formatPrice(t.sales)}`} className="absolute p-0.5" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
            <div className="flex size-full flex-col justify-between overflow-hidden rounded-xl bg-linear-to-br from-[#2a6fc4] to-[#174a8f] p-2.5 transition hover:brightness-115">
              <span className={cn("min-w-0 font-semibold leading-tight text-white", tiny ? "truncate text-[10px]" : big ? "text-sm" : "line-clamp-2 text-[11px]")}>{t.name}</span>
              <span className={cn("flex flex-wrap items-end justify-between gap-1", tiny && "sr-only")}><span className={cn("font-extrabold leading-none tabular-nums text-white", big ? "text-2xl" : "text-sm")}>{Math.round((t.sales / whole) * 100)} %</span>{big && <Trend now={t.sales} before={t.before} className="bg-black/35 text-white" />}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Du presque vide au plus chargé : une seule teinte, de plus en plus claire. */
const HEAT = ["#0e3d7e", "#1757ac", "#2370cd", "#338ced", "#6aabf1", "#b6d5f8"];
const heatColor = (value: number, max: number) => (value ? HEAT[Math.min(HEAT.length - 1, Math.ceil((value / max) * HEAT.length) - 1)] : "rgb(255 255 255 / .05)");

/** Jours et heures des commandes. Les flèches du clavier parcourent les cases. */
export function HeatMap({ heat }: { heat: number[][] }) {
  const max = Math.max(1, ...heat.flat());
  let peak: [number, number] = [0, 0];
  heat.forEach((row, d) => row.forEach((v, h) => { if (v > heat[peak[0]][peak[1]]) peak = [d, h]; }));
  const [active, setActive] = useState<[number, number] | null>(null);
  const [d, h] = active ?? peak, value = heat[d][h];
  const onKeyDown = (e: KeyboardEvent) => {
    const move = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
    if (!move) return;
    e.preventDefault();
    setActive([(d + move[0] + 7) % 7, (h + move[1] + 12) % 12]);
  };
  return (
    <div className="flex flex-1 flex-col">
      <p role="status" className="mb-3 text-xs text-[#c3cee0]">{active ? "" : "Le plus fort : "}<strong className="text-white">{WEEK[d]}, {slotName(h)}</strong>, {value} commande{value > 1 ? "s" : ""}</p>
      <div className="grid flex-1 grid-cols-[2.2rem_minmax(0,1fr)] grid-rows-[1fr_auto] gap-x-1.5 text-[11px] text-[#8b9ab3]">
        <div className="grid grid-rows-7 gap-[3px]">{WEEK.map((name) => <span key={name} className="flex items-center capitalize">{name.slice(0, 3)}.</span>)}</div>
        <div role="img" tabIndex={0} aria-label="Commandes par jour de la semaine et par heure. Utilisez les flèches pour lire chaque case." onKeyDown={onKeyDown} onFocus={() => setActive((a) => a ?? peak)} onBlur={() => setActive(null)} onPointerLeave={() => setActive(null)} className="grid min-h-52 grid-cols-12 grid-rows-7 gap-[3px] rounded-md">
          {heat.map((row, y) => row.map((v, x) => <span key={`${y}-${x}`} onPointerEnter={() => setActive([y, x])} onPointerDown={() => setActive([y, x])} className={cn("rounded-[5px] transition-transform", d === y && h === x && "z-10 scale-110 ring-2 ring-white")} style={{ background: heatColor(v, max) }} />))}
        </div>
        <span /><div className="mt-2 grid grid-cols-4">{["0 h", "6 h", "12 h", "18 h"].map((t) => <span key={t}>{t}</span>)}</div>
      </div>
      <div aria-hidden className="mt-3 flex items-center justify-end gap-1 text-[11px] text-[#8b9ab3]"><span className="mr-1">Calme</span>{HEAT.map((c) => <span key={c} className="h-2.5 w-5 rounded-xs" style={{ background: c }} />)}<span className="ml-1">Chargé</span></div>
    </div>
  );
}
