import type { Metadata, Viewport } from "next";
import CourierApp from "./CourierApp";

// Le lien est un secret : ni moteurs de recherche, ni adresse transmise aux autres sites.
export const metadata: Metadata = { title: "Ma tournée", description: "Page de livraison Odm's Shopping", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const viewport: Viewport = { themeColor: "#020617", colorScheme: "dark" };

export default async function CourierPage({ params }: PageProps<"/livreur/[token]">) {
  const { token } = await params;
  return <CourierApp token={token} />;
}
