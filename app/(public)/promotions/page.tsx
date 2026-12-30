import type { Metadata } from "next";
import Catalog from "@/components/catalog/Catalog";
import PageBanner from "@/components/catalog/PageBanner";
import { getBrands, getCategories, getProducts } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "Promotions",
  description: "Chaussures, vêtements et électronique en promotion au Gabon. Paiement à la livraison.",
  alternates: { canonical: "/promotions" },
};

export default async function Page() {
  const [products, categories, brands] = await Promise.all([getProducts({ is_promo: true }), getCategories(), getBrands()]);
  return (
    <>
      <PageBanner title="Promotions" text="Des prix barrés, jusqu'à épuisement du stock." image="/img/promotions.webp" />
      <Catalog products={products} categories={categories} brands={brands} discounts />
    </>
  );
}
