"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, Wand2, X, Check } from "lucide-react";
import type { ProductVariant } from "@/types";
import { COLOR_PALETTE, colorToHex, normalizeColor, isLightColor } from "@/lib/colors";
import { cn } from "@/lib/utils";

interface VariantRow {
  key: string;
  color: string;
  size: string;
  stock_quantity: string;
  price_adjustment: string;
}

let keySeq = 0;
const newKey = () => `v${++keySeq}-${Date.now()}`;

// ─── Presets de tailles ───────────────────────────────────────────────────────
const SIZE_PRESETS: { label: string; sizes: string[] }[] = [
  { label: "Chaussures H (40-46)", sizes: ["40", "41", "42", "43", "44", "45", "46"] },
  { label: "Chaussures F (36-41)", sizes: ["36", "37", "38", "39", "40", "41"] },
  { label: "Vêtements (XS-XXL)", sizes: ["XS", "S", "M", "L", "XL", "XXL"] },
  { label: "Taille unique", sizes: ["Unique"] },
];

function toRow(v: ProductVariant): VariantRow {
  return {
    key: newKey(),
    color: v.color ?? "",
    size: v.size ?? "",
    stock_quantity: String(v.stock_quantity ?? 0),
    price_adjustment: String(v.price_adjustment ?? 0),
  };
}

/**
 * Gestionnaire de variantes « pro » :
 *  - Couleurs choisies dans une palette (vraies pastilles, plus de texte libre).
 *  - Tailles (chips + presets) → génération de la matrice.
 *  - Tableau stock / ajustement de prix par variante.
 *  - Sérialisé en JSON dans un input caché `name` (contrat inchangé côté serveur).
 */
export default function VariantsField({
  name,
  defaultValue,
  onTotal,
}: {
  name: string;
  defaultValue?: ProductVariant[];
  /** Stock total des variantes, ou null s'il n'y en a pas. */
  onTotal?: (total: number | null) => void;
}) {
  const initial = (defaultValue ?? []).map(toRow);
  const [rows, setRows] = useState<VariantRow[]>(initial);

  const [colors, setColors] = useState<string[]>(
    [...new Set(initial.map((r) => r.color).filter(Boolean))]
  );
  const [sizes, setSizes] = useState<string[]>(
    [...new Set(initial.map((r) => r.size).filter(Boolean))]
  );
  const [sizeInput, setSizeInput] = useState("");

  // ── Couleurs (palette) ────────────────────────────────────────────────────────
  const toggleColor = (colorName: string) => {
    setColors((prev) =>
      prev.some((x) => normalizeColor(x) === normalizeColor(colorName))
        ? prev.filter((x) => normalizeColor(x) !== normalizeColor(colorName))
        : [...prev, colorName]
    );
  };

  // ── Tailles (chips + presets) ─────────────────────────────────────────────────
  const addSizes = (raw: string) => {
    const values = raw.split(",").map((v) => v.trim()).filter(Boolean);
    if (!values.length) return;
    setSizes((prev) => {
      const next = [...prev];
      for (const v of values) if (!next.some((x) => normalizeColor(x) === normalizeColor(v))) next.push(v);
      return next;
    });
  };
  const removeSize = (val: string) => setSizes((prev) => prev.filter((x) => x !== val));
  const sizeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSizes(sizeInput);
      setSizeInput("");
    }
  };

  // ── Génération de la matrice (préserve stock/prix existants) ──────────────────
  const combos = useMemo(() => {
    const c = colors.length ? colors : [""];
    const s = sizes.length ? sizes : [""];
    const list: { color: string; size: string }[] = [];
    for (const col of c) for (const sz of s) list.push({ color: col, size: sz });
    return list.filter((x) => x.color || x.size);
  }, [colors, sizes]);

  const buildRows = (prev: VariantRow[]): VariantRow[] => {
    const prevByKey = new Map(prev.map((r) => [`${normalizeColor(r.color)}|${normalizeColor(r.size)}`, r]));
    return combos.map(({ color, size }) => {
      const existing = prevByKey.get(`${normalizeColor(color)}|${normalizeColor(size)}`);
      return existing
        ? { ...existing, color, size }
        : { key: newKey(), color, size, stock_quantity: "0", price_adjustment: "0" };
    });
  };

  const generate = () => {
    if (!combos.length) return;
    setRows((prev) => buildRows(prev));
  };

  // Synchronise automatiquement la matrice quand couleurs/tailles changent
  // (on ignore le montage initial pour ne pas altérer les variantes chargées).
  const didMount = useRef(false);
  useEffect(() => {
    if (!didMount.current) { didMount.current = true; return; }
    if (!combos.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- le tableau garde les stocks déjà saisis
    setRows((prev) => buildRows(prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors, sizes]);

  // ── Lignes ────────────────────────────────────────────────────────────────
  const update = (key: string, field: keyof VariantRow, value: string) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const remove = (key: string) => setRows((prev) => prev.filter((r) => r.key !== key));
  const addManual = () =>
    setRows((prev) => [...prev, { key: newKey(), color: "", size: "", stock_quantity: "0", price_adjustment: "0" }]);
  const clearAll = () => setRows([]);

  const named = rows.filter((r) => r.color.trim() || r.size.trim());
  const totalStock = named.reduce((s, r) => s + Math.max(0, Math.floor(Number(r.stock_quantity) || 0)), 0);
  const total = named.length ? totalStock : null;
  useEffect(() => { onTotal?.(total); }, [total, onTotal]);

  // Options du menu couleur des lignes = couleurs sélectionnées + éventuelles couleurs héritées.
  const colorOptions = useMemo(
    () => [...new Set([...colors, ...rows.map((r) => r.color).filter(Boolean)])],
    [colors, rows]
  );

  // ── Sérialisation ────────────────────────────────────────────────────────────
  const serialized = JSON.stringify(
    rows
      .filter((r) => r.color.trim() || r.size.trim())
      .map((r) => ({
        color: r.color.trim(),
        size: r.size.trim(),
        stock_quantity: Number(r.stock_quantity) || 0,
        price_adjustment: Number(r.price_adjustment) || 0,
      }))
  );

  return (
    <div className="space-y-4">
      <input type="hidden" name={name} value={serialized} />

      {/* Couleurs — palette */}
      <div>
        <label className="block text-xs font-semibold text-[#a9b6cc] mb-2">Couleurs (cliquez pour sélectionner)</label>
        <div className="flex flex-wrap gap-2">
          {COLOR_PALETTE.map((c) => {
            const selected = colors.some((x) => normalizeColor(x) === normalizeColor(c.name));
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => toggleColor(c.name)}
                title={c.name}
                aria-label={c.name}
                aria-pressed={selected}
                className={cn(
                  "relative size-7 rounded-full transition-transform hover:scale-110",
                  selected ? "ring-2 ring-[#3ddc84] ring-offset-2 ring-offset-[#111b31]" : "ring-1 ring-white/25"
                )}
                style={{ background: c.hex }}
              >
                {selected && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <Check size={14} className={isLightColor(c.hex) ? "text-black" : "text-white"} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {colors.length > 0 && (
          <p className="mt-2 text-[11px] text-[#a9b6cc]">
            Sélectionnées : <b className="text-white">{colors.join(", ")}</b>
          </p>
        )}
      </div>

      {/* Tailles */}
      <div>
        <label className="block text-xs font-semibold text-[#a9b6cc] mb-1.5">Tailles</label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {SIZE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => addSizes(p.sizes.join(","))}
              className="rounded-full border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] font-medium text-[#dfe6f2] hover:border-[#3ddc84] hover:text-[#5ff0a0] transition-colors"
            >
              + {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {sizes.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1 text-xs font-medium text-white">
              {s}
              <button type="button" onClick={() => removeSize(s)} aria-label={`Retirer la taille ${s}`} className="text-[#a9b6cc] hover:text-[#ff9d9d]">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <input
          value={sizeInput}
          onChange={(e) => setSizeInput(e.target.value)}
          onKeyDown={sizeKeyDown}
          onBlur={() => { if (sizeInput.trim()) { addSizes(sizeInput); setSizeInput(""); } }}
          placeholder="42, 43, M, L…  (Entrée pour ajouter)"
          aria-label="Ajouter des tailles"
          className="h-9 w-full rounded-lg border border-white/10 bg-[#0b1326] px-2.5 text-[13px] text-white outline-none scheme-dark focus-visible:ring-2 focus-visible:ring-green-light"
        />
      </div>

      {/* Générer */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={generate}
          disabled={!combos.length}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-3 py-2 text-xs font-semibold text-white hover:bg-white/14 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Wand2 size={14} /> Générer les variantes{combos.length ? ` (${combos.length})` : ""}
        </button>
        {rows.length > 0 && (
          <button type="button" onClick={clearAll} className="text-xs font-medium text-[#a9b6cc] hover:text-[#ff9d9d] transition-colors">
            Tout effacer
          </button>
        )}
      </div>

      {/* Tableau des variantes */}
      {rows.length === 0 ? (
        <p className="text-xs text-[#a9b6cc]">
          Aucune variante. Choisissez couleurs/tailles ci-dessus puis « Générer », ou ajoutez une ligne manuellement.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-[#a9b6cc]">{rows.length} variante{rows.length > 1 ? "s" : ""}</span>
            <span className="text-[11px] text-[#a9b6cc]">Stock total : <b className="text-white">{totalStock}</b></span>
          </div>
          <div className="hidden sm:grid grid-cols-[1fr_1fr_72px_92px_32px] gap-2 px-1 text-[11px] font-medium text-[#a9b6cc]">
            <span>Couleur</span><span>Taille</span><span>Stock</span><span>Prix +/−</span><span />
          </div>
          {rows.map((row) => {
            const hex = colorToHex(row.color);
            return (
              <div key={row.key} className="grid grid-cols-2 items-end gap-2 rounded-lg bg-white/[.04] p-2 sm:grid-cols-[1fr_1fr_72px_92px_32px] sm:items-center sm:bg-transparent sm:p-0">
                <div className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-[#0b1326] px-2 focus-within:ring-2 focus-within:ring-green-light">
                  <span
                    className="w-4 h-4 rounded-full shrink-0 ring-1 ring-white/25"
                    style={{ background: hex ?? "conic-gradient(#f87171,#facc15,#4ade80,#60a5fa,#c084fc,#f87171)" }}
                  />
                  <select
                    value={row.color}
                    onChange={(e) => update(row.key, "color", e.target.value)}
                    aria-label="Couleur"
                    className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none scheme-dark [&>option]:bg-[#141f38]"
                  >
                    <option value="">—</option>
                    {colorOptions.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <label className="block"><span className="mb-1 block text-[10px] font-medium text-[#a9b6cc] sm:sr-only">Taille</span><input value={row.size} onChange={(e) => update(row.key, "size", e.target.value)} placeholder="42" className="h-9 w-full rounded-lg border border-white/10 bg-[#0b1326] px-2.5 text-[13px] text-white outline-none scheme-dark focus-visible:ring-2 focus-visible:ring-green-light" /></label>
                <label className="block"><span className="mb-1 block text-[10px] font-medium text-[#a9b6cc] sm:sr-only">Stock</span><input type="number" min={0} value={row.stock_quantity} onChange={(e) => update(row.key, "stock_quantity", e.target.value)} placeholder="0" className="h-9 w-full rounded-lg border border-white/10 bg-[#0b1326] px-2.5 text-[13px] text-white outline-none scheme-dark focus-visible:ring-2 focus-visible:ring-green-light" /></label>
                <label className="block"><span className="mb-1 block text-[10px] font-medium text-[#a9b6cc] sm:sr-only">Prix en plus ou en moins</span><input type="number" value={row.price_adjustment} onChange={(e) => update(row.key, "price_adjustment", e.target.value)} placeholder="0" className="h-9 w-full rounded-lg border border-white/10 bg-[#0b1326] px-2.5 text-[13px] text-white outline-none scheme-dark focus-visible:ring-2 focus-visible:ring-green-light" /></label>
                <button type="button" onClick={() => remove(row.key)} className="col-span-2 grid h-8 place-items-center justify-self-stretch rounded-lg text-[#a9b6cc] transition-colors hover:bg-[#ff6b6b]/18 hover:text-[#ff9d9d] sm:col-span-1" aria-label={`Supprimer la variante ${row.color} ${row.size}`} title="Supprimer la variante">
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <button type="button" onClick={addManual} className="flex items-center gap-1.5 text-xs font-semibold text-[#5ff0a0] hover:underline transition-colors">
        <Plus size={15} /> Ajouter une variante manuellement
      </button>
    </div>
  );
}
