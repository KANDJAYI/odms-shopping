import type { Metadata } from "next";
import { getAdminReviews } from "@/lib/supabase/queries";
import ReviewsWall from "./ReviewsWall";

export const metadata: Metadata = { title: "Avis clients" };

/** L'heure du serveur : la même au rendu et dans le navigateur. */
const serverNow = async () => Date.now();

export default async function AdminAvisPage() {
  const reviews = await getAdminReviews();
  return <ReviewsWall reviews={reviews ?? []} failed={!reviews} now={await serverNow()} />;
}
