import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export const GOLD = "#ffc94d";
export const showRating = (value: number) => value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Étoiles remplies au dixième près. */
export default function Stars({ value, size, light, className }: { value: number; size: number; light?: boolean; className?: string }) {
  const gold = light ? "#F5A300" : GOLD;
  const row = (filled: boolean) => [1, 2, 3, 4, 5].map((n) => (
    <Star key={n} size={size} aria-hidden fill={filled ? gold : light ? "#E2E8F0" : "rgb(255 255 255 / .1)"} stroke={filled ? gold : light ? "#CBD5E1" : "rgb(255 255 255 / .16)"} className="shrink-0" />
  ));
  return (
    <span role="img" aria-label={`${value.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} sur 5`} className={cn("relative inline-flex shrink-0", className)}>
      <span className="flex gap-0.5">{row(false)}</span>
      <span className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden" style={{ width: `${(value / 5) * 100}%` }}>{row(true)}</span>
    </span>
  );
}
