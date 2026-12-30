import { cn, formatPrice } from "@/lib/utils";

export default function ProductPrice({ price, oldPrice, className }: { price: number; oldPrice: number | null; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums", className)}>
      <span className={cn("text-3xl font-bold tracking-tight", oldPrice && "text-green-deep")}>{formatPrice(price)}</span>
      {oldPrice && <><s className="text-lg text-text-secondary">{formatPrice(oldPrice)}</s><span className="rounded-md bg-red text-white text-sm font-bold px-2 py-1">-{Math.round((1 - price / oldPrice) * 100)} %</span></>}
    </p>
  );
}
