import type { ReactNode } from "react";
import { ChevronDown, Search, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Styles communs aux pages sombres de l'administration. */
export const MUTED = "text-[#a9b6cc]";
export const SURFACE = "rounded-xl border border-white/[.07] bg-linear-to-b from-[#141f38] to-[#0e172a] shadow-lg shadow-black/25";
export const CLICKABLE = "transition hover:-translate-y-0.5 hover:border-white/25 hover:brightness-110";

export const amount = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: value >= 10_000_000 ? 1 : 2 })} M` : Math.round(value).toLocaleString("fr-FR");

export function Figure({ value, unit }: { value: string; unit?: string }) {
  return (
    <span className="block whitespace-nowrap text-[26px] font-extrabold leading-none tracking-tight text-white @6xl:text-[32px]">
      {value}{unit && <span className="ml-1 text-[.45em] font-semibold tracking-normal opacity-75">{unit}</span>}
    </span>
  );
}

/** Reflets vert et bleu derrière le haut de la page. */
export function Glow() {
  return <div aria-hidden className="pointer-events-none absolute -inset-x-4 -top-4 -z-10 h-80 bg-[radial-gradient(60%_100%_at_15%_0%,rgb(22_163_74/.16),transparent),radial-gradient(55%_100%_at_90%_0%,rgb(57_135_229/.16),transparent)]" />;
}

export const BUTTON = "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60";
export const QUIET = "border border-white/12 bg-white/6 text-white hover:bg-white/14";
export const GREEN = "bg-green-deep text-white hover:bg-green";
export const FIELD = "w-full rounded-lg border border-white/10 bg-[#0b1326] px-3 text-[13px] text-white outline-none scheme-dark placeholder:text-[#8d9bb3] hover:border-white/25 focus-visible:ring-2 focus-visible:ring-green-light";

/** Carte à cliquer : un intitulé, un chiffre, une ligne d'explication. */
export function Tile({ label, value, unit, note, icon: Icon, tint, active, onClick, className }: {
  label: string; value: string; unit?: string; note: ReactNode; icon: LucideIcon; tint: string; active: boolean; onClick: () => void; className?: string;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn("flex min-h-28 min-w-0 flex-col gap-1.5 p-3.5 text-left", SURFACE, CLICKABLE, className, active && "ring-2 ring-white/45")}>
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#dfe6f2]">{label}</span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", tint)}><Icon size={15} aria-hidden /></span>
      </span>
      <Figure value={value} unit={unit} />
      <span className="mt-auto block text-[11px] leading-snug text-[#c3cee0]">{note}</span>
    </button>
  );
}

export function Picker({ label, value, onChange, options, className }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][]; className?: string }) {
  return (
    <span className={cn("relative", className)}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-white/10 bg-[#0b1326] pl-3 pr-8 text-xs font-medium text-[#dfe6f2] scheme-dark outline-none hover:border-white/25 focus-visible:ring-2 focus-visible:ring-green-light">
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden className={cn("pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2", MUTED)} />
    </span>
  );
}

/** Liste déroulante en forme de pastille de couleur. */
export function PillSelect({ label, value, options, tint, disabled, onChange }: { label: string; value: string; options: Record<string, string>; tint: string; disabled: boolean; onChange: (value: string) => void }) {
  return (
    <span className={cn("relative z-10 inline-flex max-w-full items-center rounded-full", tint)}>
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
        className="h-7 max-w-full cursor-pointer appearance-none truncate rounded-full bg-transparent pl-2.5 pr-7 text-[11px] font-semibold scheme-dark outline-none focus-visible:ring-2 focus-visible:ring-green-light disabled:cursor-wait [&>option]:bg-[#141f38] [&>option]:text-white">
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <ChevronDown size={13} aria-hidden className="pointer-events-none absolute right-2" />
    </span>
  );
}

export function SearchBox({ label, placeholder, value, onChange, className }: { label: string; placeholder: string; value: string; onChange: (value: string) => void; className?: string }) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{label}</span>
      <Search size={15} aria-hidden className={cn("absolute left-3 top-1/2 -translate-y-1/2", MUTED)} />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(FIELD, "h-9 pl-9 text-xs")} />
    </label>
  );
}

/** Bloc titré avec son icône. */
export function Panel({ title, icon: Icon, action, className, children }: { title: string; icon: LucideIcon; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("min-w-0 p-3.5", SURFACE, className)}>
      <div className="mb-3 flex min-h-7 items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold text-white"><Icon size={15} aria-hidden className="text-[#5ff0a0]" />{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
