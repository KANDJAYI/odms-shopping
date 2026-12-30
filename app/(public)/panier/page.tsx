import type { Metadata } from "next";
import CartContent from "./CartContent";

export const metadata: Metadata = { title: "Votre panier", robots: { index: false } };

export default function PanierPage() {
  return <CartContent />;
}
