import type { Metadata } from "next";
import InfoPage from "@/components/layout/InfoPage";

export const metadata: Metadata = { title: "Questions fréquentes", description: "Livraison, paiement, retours et suivi : les réponses d'Odm's Shopping.", alternates: { canonical: "/faq" } };

const FAQ = [
  { title: "Comment passer commande ?", body: "Ajoutez vos articles au panier, puis indiquez votre nom, votre numéro WhatsApp et votre adresse. Vous n'avez pas besoin de compte. Nous vous écrivons ensuite pour confirmer." },
  { title: "Comment payer ?", body: "En espèces à la livraison, par Airtel Money ou par Moov Money. Le site ne débite rien : pour un paiement mobile, nous vous contactons après la commande." },
  { title: "Livrez-vous hors de Libreville ?", body: "Oui, partout au Gabon. La date estimée s'affiche après votre commande et nous la confirmons avec vous sur WhatsApp." },
  { title: "Puis-je retourner un article ?", body: "Oui, dans les 7 jours suivant la réception, si l'article est dans son état d'origine. Écrivez-nous sur WhatsApp avec votre numéro de commande." },
  { title: "Comment suivre ma commande ?", body: "Ouvrez la page Suivi commande et entrez votre numéro de commande avec votre téléphone ou votre email." },
];
const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.title, acceptedAnswer: { "@type": "Answer", text: f.body } })) };

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <InfoPage title="Questions fréquentes" intro="Livraison, paiement, retours : l'essentiel en quelques lignes." sections={FAQ} />
    </>
  );
}
