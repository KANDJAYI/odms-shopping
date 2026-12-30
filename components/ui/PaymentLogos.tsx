import { Banknote } from "lucide-react";
import { AirtelIcon } from "@/components/icons/brands";
import { cn } from "@/lib/utils";

export function PaymentLogo({ method, className }: { method: string; className?: string }) {
  const base = cn("inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg font-bold text-[13px] leading-none tracking-tight whitespace-nowrap", className);
  if (method === "airtel_money")
    return <span role="img" aria-label="Airtel Money" className={cn(base, "bg-[#E40000] text-white")}><AirtelIcon size={18} /> money</span>;
  if (method === "moov_money")
    return <span role="img" aria-label="Moov Money" className={cn(base, "bg-[#0066B3] text-white")}>Moov <span className="text-[#FFB27A]">Money</span></span>;
  return <span role="img" aria-label="Espèces à la livraison" className={cn(base, "bg-green-deep text-white")}><Banknote size={18} aria-hidden="true" /> Espèces</span>;
}

export default function PaymentLogos({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {["cash_on_delivery", "airtel_money", "moov_money"].map((m) => <PaymentLogo key={m} method={m} />)}
    </div>
  );
}
