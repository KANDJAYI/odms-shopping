import type { Metadata } from "next";
import TaxonomyContent from "@/components/admin/TaxonomyContent";
import { getAllCategories, getTaxonomyProducts } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Catégories" };

export default async function AdminCategoriesPage() {
  const [rows, products] = await Promise.all([getAllCategories(), getTaxonomyProducts()]);
  return <TaxonomyContent kind="category" items={rows.map((row) => ({ ...row, image: row.image_url }))} products={products} />;
}
