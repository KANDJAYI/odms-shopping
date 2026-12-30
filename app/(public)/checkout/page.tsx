import type { Metadata } from "next";
import CheckoutForm from "./CheckoutForm";

export const metadata: Metadata = { title: "Finaliser la commande", robots: { index: false } };

export default function CheckoutPage() {
  return <CheckoutForm />;
}
