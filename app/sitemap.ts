import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { getProductSlugs } from "@/lib/supabase/queries";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await getProductSlugs();
  return [
    ...["", "/boutique", "/nouveautes", "/promotions"].map((p) => ({ url: SITE_URL + p, changeFrequency: "daily" as const, priority: p ? 0.8 : 1 })),
    ...slugs.map((s) => ({ url: `${SITE_URL}/produit/${s}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...["/contact", "/suivi-commande", "/faq", "/livraison-retours", "/conditions", "/confidentialite"].map((p) => ({ url: SITE_URL + p, priority: 0.3 })),
  ];
}
