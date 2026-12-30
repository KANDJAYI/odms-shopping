import type { Metadata } from "next";
import TaxonomyManager from "@/components/admin/TaxonomyManager";
import { getAllCategories } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Gestion catégories" };

export default async function AdminCategoriesPage() {
  const categories = await getAllCategories();
  return <TaxonomyManager table="categories" items={categories.map((c) => ({ ...c, image: c.image_url }))} />;
}
