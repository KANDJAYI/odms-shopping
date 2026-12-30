import type { Metadata } from "next";
import ProductForm from "@/components/admin/ProductForm";
import { getAllBrands, getAllCategories } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NouveauProduitPage() {
  const [categories, brands] = await Promise.all([getAllCategories(), getAllBrands()]);
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight mb-6">Nouveau produit</h1>
      <ProductForm categories={categories} brands={brands} />
    </>
  );
}
