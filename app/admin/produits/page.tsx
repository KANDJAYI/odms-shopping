import type { Metadata } from "next";
import { getAdminProducts, getAllCategories, getAllBrands } from "@/lib/supabase/queries";
import ProductsContent from "./ProductsContent";

export const metadata: Metadata = { title: "Produits" };

export default async function AdminProduitsPage({ searchParams }: PageProps<"/admin/produits">) {
  const [products, categories, brands, params] = await Promise.all([getAdminProducts(), getAllCategories(), getAllBrands(), searchParams]);
  const query = typeof params.q === "string" ? params.q : "";
  // La clé relance la recherche quand on en tape une autre dans la barre du haut.
  return <ProductsContent key={query} products={products} categories={categories} brands={brands} initialSearch={query} />;
}
