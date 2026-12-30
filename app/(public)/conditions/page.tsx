import type { Metadata } from "next";
import InfoPage from "@/components/layout/InfoPage";
import { SITE_EMAIL, SITE_PHONE } from "@/lib/constants";

export const metadata: Metadata = { title: "Conditions d'utilisation", alternates: { canonical: "/conditions" } };

export default function ConditionsPage() {
  return (
    <InfoPage title="Conditions d'utilisation" intro="Ce que vous acceptez en commandant sur ce site." sections={[
      { title: "Le vendeur", body: <p>Odm&apos;s Shopping, Libreville, Gabon. Contact : {SITE_PHONE}, {SITE_EMAIL}.</p> },
      { title: "Prix", body: <p>Les prix sont en francs CFA. Le prix appliqué est celui affiché au moment où vous confirmez la commande, frais de livraison en plus.</p> },
      { title: "Commande", body: <p>Votre commande est enregistrée dès sa validation, puis confirmée par notre équipe sur WhatsApp. Nous pouvons l&apos;annuler si un article n&apos;est plus disponible ou si nous n&apos;arrivons pas à vous joindre.</p> },
      { title: "Paiement", body: <p>Vous payez en espèces à la livraison, par Airtel Money ou par Moov Money. Aucun paiement n&apos;est prélevé directement sur le site.</p> },
      { title: "Retours", body: <p>Un article peut être retourné dans les 7 jours suivant sa réception, dans son état d&apos;origine.</p> },
      { title: "Compte client", body: <p>Vous êtes responsable de votre mot de passe. Prévenez-nous si vous pensez que quelqu&apos;un d&apos;autre utilise votre compte.</p> },
    ]} />
  );
}
