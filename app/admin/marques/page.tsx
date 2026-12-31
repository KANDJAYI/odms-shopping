import type { Metadata } from "next";
import TaxonomyContent from "@/components/admin/TaxonomyContent";
import { getAllBrands, getTaxonomyProducts } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Marques" };

export default async function AdminMarquesPage() {
  const [rows, products] = await Promise.all([getAllBrands(), getTaxonomyProducts()]);
  return <TaxonomyContent kind="brand" items={rows.map((row) => ({ ...row, image: row.logo_url, sort_order: 0 }))} products={products} />;
}
