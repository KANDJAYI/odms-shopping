"use client";

import { Minus, Plus } from "lucide-react";

export default function QuantityStepper({
  value, max, onChange, label, min = 1,
}: { value: number; max: number; min?: number; onChange: (value: number) => void; label: string }) {
  const btn = "grid place-items-center w-11 h-11 text-ink hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent transition-colors";
  return (
    <div role="group" aria-label={`Quantité, ${label}`} className="inline-flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="Diminuer la quantité"><Minus size={15} /></button>
      <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Augmenter la quantité"><Plus size={15} /></button>
    </div>
  );
}
