"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { cityPosition, GABON_PATH, GABON_VIEWBOX } from "@/lib/admin/gabon";
import type { HourSlot, PeriodData, SeriesPoint } from "@/lib/admin/dashboard";
import { cn } from "@/lib/utils";

/** Séries validées sur la carte #101A2E, daltonisme compris. */
export const BLUE = "#3987e5", ORANGE = "#d95926", GREEN = "#199e70";
const CARD = "#101A2E";

/** Échelle ronde et entière au-dessus du maximum. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((n) => n * unit).find((n) => n >= max && n % 2 === 0) ?? max;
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

function Tooltip({ at, title, rows }: { at: number; title: string; rows: { color?: string; value: string; label: string }[] }) {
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

function Scale({ max }: { max: number }) {
  return (
    <>
      {[1, 0.5, 0].map((part) => (
        <div key={part} className="pointer-events-none absolute inset-x-0 border-t border-white/8" style={{ top: `${(1 - part) * 100}%` }}>
          <span className="absolute right-full -translate-y-1/2 pr-2 text-[11px] tabular-nums text-[#8b9ab3]">{max * part}</span>
        </div>
      ))}
    </>
  );
}

export function OrdersLine({ series, current, previous }: { series: SeriesPoint[]; current: string; previous: string }) {
  const { active, pick, keyboard } = usePicker(series.length);
  const max = niceMax(Math.max(...series.map((p) => Math.max(p.orders ?? 0, p.previous))));
  const x = (i: number) => (i / (series.length - 1)) * 100;
  const y = (value: number) => 100 - (value / max) * 100;
  const path = (values: (number | null)[]) => values.flatMap((v, i) => (v === null ? [] : [`${i ? "L" : "M"}${x(i).toFixed(2)} ${y(v).toFixed(2)}`])).join("");
  const now = series.map((p) => p.orders), last = now.filter((v) => v !== null).length - 1;
  const point = active === null ? null : series[active];
  const every = Math.ceil(series.length / 4);

  return (
    <div className="flex min-h-48 flex-1 flex-col pl-6">
      <div
        {...keyboard} role="img" onPointerMove={(e) => pick(e, "point")} onPointerDown={(e) => pick(e, "point")}
        aria-label={`Nombre de commandes, ${current.toLowerCase()} comparé à ${previous.toLowerCase()}. Flèches gauche et droite pour lire chaque point.`}
        className="relative min-h-36 flex-1 touch-pan-y rounded-sm"
      >
        <Scale max={max} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round" strokeLinecap="round">
          {last > 0 && <path d={`${path(now)}L${x(last)} 100L0 100Z`} fill={BLUE} opacity=".12" />}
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
            ...(point.orders === null ? [] : [{ color: BLUE, value: String(point.orders), label: current }]),
            { color: ORANGE, value: String(point.previous), label: previous },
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

export function HourBars({ hours }: { hours: HourSlot[] }) {
  const { active, pick, keyboard } = usePicker(hours.length);
  const total = (h: HourSlot) => h.cash + h.airtel + h.moov;
  const max = niceMax(Math.max(...hours.map(total)));
  return (
    <div className="flex min-h-44 flex-1 flex-col pl-6">
      <div
        {...keyboard} role="img" onPointerMove={(e) => pick(e, "band")} onPointerDown={(e) => pick(e, "band")}
        aria-label="Commandes par tranche de deux heures et par moyen de paiement. Flèches gauche et droite pour lire chaque tranche."
        className="relative min-h-32 flex-1 touch-pan-y rounded-sm"
      >
        <Scale max={max} />
        <div className="absolute inset-0 flex">
          {hours.map((slot, i) => (
            <div key={slot.label} className={cn("flex h-full flex-1 flex-col-reverse items-center gap-0.5 transition-opacity", active !== null && active !== i && "opacity-45")}>
              {METHODS.filter(([key]) => slot[key] > 0).map(([key, color], n, shown) => (
                <span key={key} className={cn("w-[62%] max-w-6 transition-[height] duration-500", n === shown.length - 1 && "rounded-t-sm")} style={{ height: `${(slot[key] / max) * 100}%`, background: color }} />
              ))}
            </div>
          ))}
        </div>
        {active !== null && (
          <Tooltip at={((active + 0.5) / hours.length) * 100} title={hours[active].label}
            rows={METHODS.map(([key, color, label]) => ({ color, value: String(hours[active][key]), label }))} />
        )}
      </div>
      <div className="mt-2 flex text-[11px] text-[#8b9ab3]">
        {hours.map((slot, i) => <span key={slot.label} className="flex-1 whitespace-nowrap">{i % 3 === 0 ? `${i * 2} h` : ""}</span>)}
      </div>
    </div>
  );
}

export function GabonMap({ cities }: { cities: PeriodData["cities"] }) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...cities.map((c) => c.orders));
  const points = cities.map((c) => ({ ...c, ...cityPosition(c.name), r: 7 + 19 * Math.sqrt(c.orders / max) }));
  // Un nom n'apparaît que s'il ne recouvre pas celui d'une ville plus active.
  const labelled = points.reduce<typeof points>((kept, p) => (kept.length < 4 && kept.every((k) => Math.abs(k.y - p.y) > 34 || Math.abs(k.x - p.x) > 190) ? [...kept, p] : kept), []);
  const shown = points.find((p) => p.name === active);
  const label = (p: (typeof points)[number]) => `${p.orders} commande${p.orders > 1 ? "s" : ""}`;
  return (
    <div className="relative mx-auto w-full max-w-80">
      <svg viewBox={`-14 -6 ${GABON_VIEWBOX.width + 24} ${GABON_VIEWBOX.height + 12}`} className="w-full overflow-visible" role="group" aria-label="Carte du Gabon : commandes par ville">
        <path d={GABON_PATH} fill="#233252" />
        {points.map((p) => (
          <g key={p.name} tabIndex={0} role="img" aria-label={`${p.name} : ${label(p)}`} className="outline-none"
            onPointerEnter={() => setActive(p.name)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(p.name)} onBlur={() => setActive(null)}>
            <circle cx={p.x} cy={p.y} r={Math.max(p.r, 20)} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={p.r} fill={BLUE} fillOpacity={active === p.name ? 0.95 : 0.7} stroke={active === p.name ? "#fff" : CARD} strokeWidth="3" />
          </g>
        ))}
        {labelled.map((p) => {
          const left = p.x > 230, reach = p.r + 18 + p.name.length * 11;
          // À côté du point, ou au-dessus si une autre ville se trouve sur le passage.
          const crossed = points.some((o) => o !== p && Math.abs(o.y - p.y) < o.r + 12 && (left ? o.x < p.x && o.x + o.r > p.x - reach : o.x > p.x && o.x - o.r < p.x + reach));
          const x = crossed ? Math.max(-12, p.x - p.name.length * 5.5) : left ? p.x - p.r - 7 : p.x + p.r + 7;
          return <text key={p.name} x={x} y={crossed ? p.y - p.r - 8 : p.y + 7} textAnchor={left && !crossed ? "end" : "start"} className="pointer-events-none fill-white text-[20px] font-semibold" stroke={CARD} strokeWidth="5" paintOrder="stroke">{p.name}</text>;
        })}
      </svg>
      {shown && <div className="absolute inset-x-0 top-3"><Tooltip at={(shown.x / GABON_VIEWBOX.width) * 100} title={shown.name} rows={[{ value: String(shown.orders), label: shown.orders > 1 ? "commandes" : "commande" }]} /></div>}
    </div>
  );
}

/** Le même contenu en chiffres, pour qui ne lit pas le graphique. */
export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="max-h-72 flex-1 overflow-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-[#101A2E] text-[#a9b6cc]"><tr>{head.map((h, i) => <th key={h} scope="col" className={cn("py-1.5 font-medium", i > 0 && "pl-2 text-right")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row[0]} className="border-t border-white/8">{row.map((cell, i) => <td key={i} className={cn("py-1.5", i > 0 && "pl-2 text-right tabular-nums")}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
