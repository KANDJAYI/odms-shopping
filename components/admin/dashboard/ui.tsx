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
