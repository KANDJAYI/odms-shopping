"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { cityPosition, GABON_PATH, GABON_VIEWBOX } from "@/lib/admin/gabon";
import type { HourSlot, PeriodData, SeriesPoint } from "@/lib/admin/dashboard";
import type { DaySlot } from "@/lib/admin/payments";
import { cn } from "@/lib/utils";
import { amount } from "./ui";

/** Séries validées sur la carte #101A2E, daltonisme compris. */
export const BLUE = "#3987e5", ORANGE = "#d95926", GREEN = "#199e70";
const CARD = "#101A2E";

/** Échelle ronde et entière au-dessus du maximum. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((n) => n * unit).find((n) => n >= max && n % 2 === 0) ?? max;
}

/** Courbe lissée qui ne dépasse jamais les valeurs (cubique monotone), en pour cent du cadre. */
function smooth(points: [number, number][]): string {
  if (points.length < 2) return "";
  const slope = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangent = points.map((_, i) => {
    const a = slope[i - 1], b = slope[i];
    if (a === undefined) return b;
    if (b === undefined) return a;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return points.reduce((d, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = points[i - 1], third = (x - px) / 3;
    return `${d}C${px + third} ${py + tangent[i - 1] * third} ${x - third} ${y - tangent[i] * third} ${x} ${y}`;
  }, "");
}

/** Relief de tendance en fond de carte : sans trait, pour ne pas barrer le texte posé dessus. */
export function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const line = smooth(values.map((v, i) => [(i / Math.max(1, values.length - 1)) * 100, 96 - (v / max) * 88]));
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="block h-full w-full" fill="none">
      {line && <path d={`${line}L100 100L0 100Z`} fill="#fff" opacity=".16" />}
    </svg>
  );
}

/** Un seul arrêt au clavier par graphique ; les flèches parcourent les points. */
function usePicker(count: number) {
  const [active, setActive] = useState<number | null>(null);
  const pick = (e: PointerEvent<HTMLElement>, mode: "point" | "band") => {
    const box = e.currentTarget.getBoundingClientRect(), ratio = (e.clientX - box.left) / box.width;
    const index = mode === "point" ? Math.round(ratio * (count - 1)) : Math.floor(ratio * count);
    setActive(Math.min(count - 1, Math.max(0, index)));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const move = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    setActive((i) => Math.min(count - 1, Math.max(0, (i ?? (move > 0 ? -1 : count)) + move)));
  };
  return {
    active: active !== null && active < count ? active : null, pick,
    keyboard: { tabIndex: 0, onKeyDown, onFocus: () => setActive((i) => i ?? count - 1), onBlur: () => setActive(null), onPointerLeave: () => setActive(null) },
  };
}

export function Tooltip({ at, title, rows }: { at: number; title: string; rows: { color?: string; value: string; label: string }[] }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute -top-2 z-10 min-w-32 rounded-xl bg-[#22304d] px-3 py-2 text-xs text-white shadow-xl shadow-black/40"
      style={at > 50 ? { right: `calc(${100 - at}% + 12px)` } : { left: `calc(${at}% + 12px)` }}
    >
      <p className="mb-1 whitespace-nowrap text-[#a9b6cc]">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 whitespace-nowrap">
          {row.color && <span className="h-0.5 w-3 rounded" style={{ background: row.color }} />}
          <strong className="font-semibold">{row.value}</strong> <span className="text-[#a9b6cc]">{row.label}</span>
        </p>
      ))}
    </div>
  );
}

export function Legend({ items, line }: { items: [string, string][]; line?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#a9b6cc]">
      {items.map(([color, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={line ? "h-0.5 w-3.5 rounded" : "size-2.5 rounded-xs"} style={{ background: color }} />{label}
        </li>
      ))}
    </ul>
  );
}

function Scale({ max, format = String }: { max: number; format?: (value: number) => string }) {
  return (
    <>
      {[1, 0.5, 0].map((part) => (
        <div key={part} className="pointer-events-none absolute inset-x-0 border-t border-white/8" style={{ top: `${(1 - part) * 100}%` }}>
          <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-2 text-[11px] tabular-nums text-[#8b9ab3]">{format(max * part)}</span>
        </div>
      ))}
    </>
  );
}

/** Deux courbes comparées : des commandes, ou de l'argent avec « money ». */
export function OrdersLine({ series, current, previous, money, className = "min-h-36" }: { series: SeriesPoint[]; current: string; previous: string; money?: boolean; className?: string }) {
  const show = (value: number) => (money ? `${Math.round(value).toLocaleString("fr-FR")} FCFA` : String(value));
  const { active, pick, keyboard } = usePicker(series.length);
  const max = niceMax(Math.max(...series.map((p) => Math.max(p.orders ?? 0, p.previous))));
  const x = (i: number) => (i / (series.length - 1)) * 100;
  const y = (value: number) => 100 - (value / max) * 100;
  const path = (values: (number | null)[]) => smooth(values.flatMap((v, i): [number, number][] => (v === null ? [] : [[x(i), y(v)]])));
  const now = series.map((p) => p.orders), last = now.filter((v) => v !== null).length - 1;
  const point = active === null ? null : series[active];
  const every = Math.ceil(series.length / 4);

  return (
    <div className={cn("flex flex-1 flex-col", money ? "pl-12" : "pl-6", className)}>
      <div
        {...keyboard} role="img" onPointerMove={(e) => pick(e, "point")} onPointerDown={(e) => pick(e, "point")}
        aria-label={`${money ? "Ventes" : "Nombre de commandes"}, ${current.toLowerCase()} comparé à ${previous.toLowerCase()}. Flèches gauche et droite pour lire chaque point.`}
        className="relative min-h-24 flex-1 touch-pan-y rounded-sm"
      >
        <Scale max={max} format={money ? amount : undefined} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round" strokeLinecap="round">
          <defs><linearGradient id="orders-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={BLUE} stopOpacity=".38" /><stop offset="1" stopColor={BLUE} stopOpacity="0" /></linearGradient></defs>
          {last > 0 && <path d={`${path(now)}L${x(last)} 100L0 100Z`} fill="url(#orders-fill)" />}
          <path d={path(series.map((p) => p.previous))} stroke={ORANGE} strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path d={path(now)} stroke={BLUE} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        {point && <span className="absolute inset-y-0 w-px bg-white/30" style={{ left: `${x(active!)}%` }} />}
        {(() => {
          const i = active ?? last, value = now[i];
          return value === null || value === undefined ? null
            : <span className="absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-[#101A2E]" style={{ left: `${x(i)}%`, top: `${y(value)}%`, background: BLUE }} />;
        })()}
        {point && (
          <Tooltip at={x(active!)} title={point.full} rows={[
            ...(point.orders === null ? [] : [{ color: BLUE, value: show(point.orders), label: current }]),
            { color: ORANGE, value: show(point.previous), label: previous },
          ]} />
        )}
      </div>
      <div className="relative mt-2 h-4 text-[11px] text-[#8b9ab3]">
        {series.map((p, i) => i % every === 0 && (
          <span key={i} className={cn("absolute whitespace-nowrap", i > 0 && "-translate-x-1/2")} style={{ left: `${x(i)}%` }}>{p.label}</span>
        ))}
      </div>
    </div>
  );
}

const METHODS = [["cash", BLUE, "Espèces"], ["airtel", ORANGE, "Airtel Money"], ["moov", GREEN, "Moov Money"]] as const;
export const METHOD_LEGEND = METHODS.map(([, color, label]): [string, string] => [color, label]);

type Stack = { full: string; cash: number; airtel: number; moov: number };
/** Barres empilées par moyen de paiement. */
function MethodBars({ slots, label, unit, wide, ticks }: { slots: Stack[]; label: string; unit?: string; wide?: boolean; ticks: (i: number) => string }) {
  const { active, pick, keyboard } = usePicker(slots.length);
  const sum = (s: Stack) => s.cash + s.airtel + s.moov, max = niceMax(Math.max(...slots.map(sum)));
  const show = (value: number) => (unit ? `${value.toLocaleString("fr-FR")} ${unit}` : String(value));
  return (
    <div className={cn("flex min-h-36 flex-1 flex-col", wide ? "pl-12" : "pl-6")}>
      <div {...keyboard} role="img" onPointerMove={(e) => pick(e, "band")} onPointerDown={(e) => pick(e, "band")} aria-label={label} className="relative min-h-24 flex-1 touch-pan-y rounded-sm">
        <Scale max={max} format={unit ? amount : undefined} />
        <div className="absolute inset-0 flex">
          {slots.map((slot, i) => (
            <div key={slot.full} className={cn("flex h-full flex-1 flex-col-reverse items-center gap-0.5 transition-opacity", active !== null && active !== i && "opacity-45")}>
              {METHODS.filter(([key]) => slot[key] > 0).map(([key, color], n, shown) => (
                <span key={key} className={cn("w-[62%] max-w-4 transition-[height] duration-500", n === shown.length - 1 && "rounded-t-sm")} style={{ height: `${(slot[key] / max) * 100}%`, background: color }} />
              ))}
            </div>
          ))}
        </div>
        {active !== null && (
          <Tooltip at={((active + 0.5) / slots.length) * 100} title={slots[active].full}
            rows={[...METHODS.map(([key, color, name]) => ({ color, value: show(slots[active][key]), label: name })), ...(unit ? [{ value: show(sum(slots[active])), label: "en tout" }] : [])]} />
        )}
      </div>
      <div className="mt-2 flex text-[11px] text-[#8b9ab3]">
        {slots.map((slot, i) => <span key={slot.full} className={cn("flex w-0 flex-1 whitespace-nowrap", i === slots.length - 1 && "justify-end")}>{ticks(i)}</span>)}
      </div>
    </div>
  );
}

export const HourBars = ({ hours }: { hours: HourSlot[] }) => (
  <MethodBars slots={hours.map((h) => ({ ...h, full: h.label }))} ticks={(i) => (i % 3 === 0 ? `${i * 2} h` : "")}
    label="Commandes par tranche de deux heures et par moyen de paiement. Flèches gauche et droite pour lire chaque tranche." />
);
export const MoneyBars = ({ days }: { days: DaySlot[] }) => (
  <MethodBars wide unit="FCFA" slots={days} ticks={(i) => ((days.length - 1 - i) % 7 === 0 ? days[i].label : "")}
    label="Argent encaissé par jour et par moyen de paiement. Flèches gauche et droite pour lire chaque jour." />
);

export function GabonMap({ cities }: { cities: PeriodData["cities"] }) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...cities.map((c) => c.orders));
  const points = cities.map((c) => ({ ...c, ...cityPosition(c.name), r: 7 + 19 * Math.sqrt(c.orders / max) }));
  // Un nom n'apparaît que s'il ne recouvre pas celui d'une ville plus active.
  const labelled = points.reduce<typeof points>((kept, p) => (kept.length < 4 && kept.every((k) => Math.abs(k.y - p.y) > 44 || Math.abs(k.x - p.x) > 230) ? [...kept, p] : kept), []);
  const shown = points.find((p) => p.name === active);
  const label = (p: (typeof points)[number]) => `${p.orders} commande${p.orders > 1 ? "s" : ""}`;
  return (
    <div className="relative mx-auto w-full max-w-44 @6xl:max-w-52">
      <svg viewBox={`-14 -6 ${GABON_VIEWBOX.width + 24} ${GABON_VIEWBOX.height + 12}`} className="w-full overflow-visible" role="group" aria-label="Carte du Gabon : commandes par ville">
        <defs>
          <pattern id="map-dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2.6" fill="#4b6796" /></pattern>
          <radialGradient id="map-glow"><stop offset="0" stopColor={BLUE} stopOpacity=".55" /><stop offset="1" stopColor={BLUE} stopOpacity="0" /></radialGradient>
        </defs>
        <path d={GABON_PATH} fill="#1a2744" /><path d={GABON_PATH} fill="url(#map-dots)" />
        {points.map((p) => <circle key={p.name} cx={p.x} cy={p.y} r={p.r * 2.4} fill="url(#map-glow)" />)}
        {points.map((p) => (
          <g key={p.name} tabIndex={0} role="img" aria-label={`${p.name} : ${label(p)}`} className="outline-none"
            onPointerEnter={() => setActive(p.name)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(p.name)} onBlur={() => setActive(null)}>
            <circle cx={p.x} cy={p.y} r={Math.max(p.r, 20)} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={p.r} fill={BLUE} fillOpacity={active === p.name ? 1 : 0.9} stroke={active === p.name ? "#fff" : CARD} strokeWidth="3" />
          </g>
        ))}
        {labelled.map((p) => {
          const left = p.x > 230, reach = p.r + 18 + p.name.length * 14;
          // À côté du point, ou au-dessus si une autre ville se trouve sur le passage.
          const crossed = points.some((o) => o !== p && Math.abs(o.y - p.y) < o.r + 12 && (left ? o.x < p.x && o.x + o.r > p.x - reach : o.x > p.x && o.x - o.r < p.x + reach));
          const x = crossed ? Math.max(-12, p.x - p.name.length * 7) : left ? p.x - p.r - 7 : p.x + p.r + 7;
          return <text key={p.name} x={x} y={crossed ? p.y - p.r - 8 : p.y + 9} textAnchor={left && !crossed ? "end" : "start"} className="pointer-events-none fill-white text-[29px] font-semibold" stroke={CARD} strokeWidth="7" paintOrder="stroke">{p.name}</text>;
        })}
      </svg>
      {shown && <div className="absolute inset-x-0 top-3"><Tooltip at={(shown.x / GABON_VIEWBOX.width) * 100} title={shown.name} rows={[{ value: String(shown.orders), label: shown.orders > 1 ? "commandes" : "commande" }]} /></div>}
    </div>
  );
}

/** Le même contenu en chiffres, pour qui ne lit pas le graphique. */
export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="max-h-52 flex-1 overflow-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-[#131E36] text-[#a9b6cc]"><tr>{head.map((h, i) => <th key={h} scope="col" className={cn("py-1.5 font-medium", i > 0 && "pl-2 text-right")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row[0]} className="border-t border-white/8">{row.map((cell, i) => <td key={i} className={cn("py-1.5", i > 0 && "pl-2 text-right tabular-nums")}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
