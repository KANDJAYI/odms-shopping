"use client";

import { Download } from "lucide-react";

export default function DashboardToolbar({ rows }: { rows: [string, number][] }) {
  const handleExport = () => {
    const csv = [["Indicateur", "Valeur"], ...rows].map((r) => r.map((c) => `"${c}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapport-odms-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight">Tableau de bord</h1>
      <button onClick={handleExport} className="btn btn-ghost"><Download size={16} /> Exporter</button>
    </div>
  );
}
