import type { Metadata } from "next";
import Catalog from "@/components/catalog/Catalog";
import PageBanner from "@/components/catalog/PageBanner";
import { getBrands, getCategories, getProducts } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "Boutique",
  description: "Toute la sélection Odm's Shopping : chaussures, vêtements, accessoires et électronique, livrés partout au Gabon.",
  alternates: { canonical: "/boutique" },
};

export default async function Page() {
  const [products, categories, brands] = await Promise.all([getProducts(), getCategories(), getBrands()]);
  return (
    <>
      <PageBanner title="Boutique" text="Toute la sélection, livrée partout au Gabon." image="/img/boutique.webp" />
      <Catalog products={products} categories={categories} brands={brands} />
    </>
  );
}
