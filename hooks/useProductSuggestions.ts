"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { matchesSearch } from "@/lib/catalog/filter";
import { createClient } from "@/lib/supabase/client";
import type { Product } from "@/types";

/**
 * Suggestions pendant la frappe. Le catalogue allégé est chargé une seule fois, à
 * l'ouverture de la recherche, puis filtré avec les mêmes règles que la page de résultats.
 */
export function useProductSuggestions(query: string, limit = 6) {
  const [catalog, setCatalog] = useState<Product[] | null>(null);
  const requested = useRef(false);

  const load = useCallback(async () => {
    if (requested.current) return;
    requested.current = true;
    const { data, error } = await createClient()
      .from("products")
      .select("id, name, slug, short_description, current_price, main_image_url, brand:brands(name), category:categories(name)")
      .eq("status", "active")
      .order("created_at", { ascending: false });
    if (error) { requested.current = false; return; }
    setCatalog((data ?? []) as unknown as Product[]);
  }, []);

  const results = useMemo(
    () => (query.trim().length < 2 ? [] : (catalog ?? []).filter((p) => matchesSearch(p, query)).slice(0, limit)),
    [catalog, query, limit]
  );
  return { results, ready: catalog !== null, load };
}
