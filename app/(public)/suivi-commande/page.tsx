import type { Metadata } from "next";
import { Suspense } from "react";
import SuiviContent from "./SuiviContent";

export const metadata: Metadata = {
  title: "Suivi de commande",
  description: "Suivez votre commande Odm's Shopping avec son numéro et votre téléphone, sans créer de compte.",
  alternates: { canonical: "/suivi-commande" },
};

export default function SuiviCommandePage() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><SuiviContent /></Suspense>;
}
