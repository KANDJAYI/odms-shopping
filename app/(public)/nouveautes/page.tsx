import type { Metadata } from "next";
import Catalog from "@/components/catalog/Catalog";
import PageBanner from "@/components/catalog/PageBanner";
import { getBrands, getCategories, getProducts } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "Nouveautés",
  description: "Les derniers articles arrivés chez Odm's Shopping au Gabon : baskets, vêtements, montres, téléphones et accessoires.",
  alternates: { canonical: "/nouveautes" },
};

export default async function Page() {
  const [products, categories, brands] = await Promise.all([getProducts({ is_new: true }), getCategories(), getBrands()]);
  return (
    <>
      <PageBanner title="Nouveautés" text="Les derniers articles entrés en boutique." image="/img/nouveautes.webp" />
      <Catalog products={products} categories={categories} brands={brands} />
    </>
  );
}
