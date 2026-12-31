import type { Metadata } from "next";
import { getAdminProducts, getAllCategories, getAllBrands } from "@/lib/supabase/queries";
import ProductsContent from "./ProductsContent";

export const metadata: Metadata = { title: "Produits" };

export default async function AdminProduitsPage({ searchParams }: PageProps<"/admin/produits">) {
  const [products, categories, brands, params] = await Promise.all([getAdminProducts(), getAllCategories(), getAllBrands(), searchParams]);
  const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");
  const query = text(params.q), category = text(params.categorie), brand = text(params.marque);
  // La clé relance la recherche quand on en tape une autre dans la barre du haut.
  return <ProductsContent key={`${query}|${category}|${brand}`} products={products} categories={categories} brands={brands} initialSearch={query} initialCategory={category} initialBrand={brand} />;
}
