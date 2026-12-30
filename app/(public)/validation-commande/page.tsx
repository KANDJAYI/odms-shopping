import type { Metadata } from "next";
import { Suspense } from "react";
import Confirmation from "./Confirmation";

export const metadata: Metadata = { title: "Commande enregistrée", robots: { index: false } };

export default function ValidationCommandePage() {
  return <Suspense fallback={<div className="min-h-[70vh]" />}><Confirmation /></Suspense>;
}
