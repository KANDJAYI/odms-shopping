import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductForm from "@/components/admin/ProductForm";
import { getAdminProduct, getAllBrands, getAllCategories } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Modifier le produit" };

export default async function ModifierProduitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, categories, brands] = await Promise.all([getAdminProduct(id), getAllCategories(), getAllBrands()]);
  if (!product) notFound();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight mb-6">{product.name}</h1>
      <ProductForm product={product} categories={categories} brands={brands} />
    </>
  );
}
