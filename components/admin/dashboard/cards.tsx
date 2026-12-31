"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChartNoAxesColumn, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { MUTED, SURFACE } from "./ui";

export const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

export function Card({ title, action, className, children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("col-span-2 flex min-w-0 flex-col p-3.5", SURFACE, className)}>
      <div className="mb-2.5 flex min-h-6 items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-[#dfe6f2]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Change({ now, before, versus }: { now: number; before: number; versus: string }) {
  const value = change(now, before);
  if (value === null) return <>{now > 0 ? "Rien à comparer avant" : "Pas encore de vente"}</>;
  const Icon = value < 0 ? ArrowDown : ArrowUp;
  if (value === 0) return <>Stable {versus}</>;
  return <><span className="whitespace-nowrap font-bold text-white"><Icon size={13} aria-hidden className={cn("-mt-0.5 mr-0.5 inline", value < 0 ? "text-[#ff8f8f]" : "text-[#5ff0a0]")} /><span className="sr-only">{value < 0 ? "Baisse de " : "Hausse de "}</span>{Math.abs(value)} %</span> {versus}</>;
}

/** Carte à deux vues : le graphique, ou les mêmes chiffres en tableau. */
export function ChartCard({ title, header, chart, table, className }: { title: string; header?: ReactNode; chart: ReactNode; table: ReactNode; className?: string }) {
  const [asTable, setAsTable] = useState(false);
  const Icon = asTable ? ChartNoAxesColumn : Table2;
  const label = asTable ? "Voir le graphique" : "Voir les chiffres";
  return (
    <Card title={title} className={className} action={
      <button type="button" onClick={() => setAsTable(!asTable)} aria-label={`${title} : ${label.toLowerCase()}`} title={label} className={cn("-m-1.5 grid size-8 place-items-center rounded-lg hover:bg-white/8 hover:text-white", MUTED)}>
        <Icon size={16} aria-hidden />
      </button>
    }>
      {header}
      {asTable ? table : chart}
    </Card>
  );
}
