import type { Metadata } from "next";
import TaxonomyManager from "@/components/admin/TaxonomyManager";
import { getAllBrands } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Gestion marques" };

export default async function AdminMarquesPage() {
  const brands = await getAllBrands();
  return <TaxonomyManager table="brands" items={brands.map((b) => ({ ...b, image: b.logo_url }))} />;
}
