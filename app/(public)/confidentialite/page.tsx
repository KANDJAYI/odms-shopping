import type { Metadata } from "next";
import InfoPage from "@/components/layout/InfoPage";
import { SITE_EMAIL } from "@/lib/constants";

export const metadata: Metadata = { title: "Politique de confidentialité", alternates: { canonical: "/confidentialite" } };

export default function ConfidentialitePage() {
  return (
    <InfoPage title="Confidentialité" intro="Les informations que nous gardons, et pourquoi." sections={[
      { title: "Ce que nous collectons", body: <p>Votre nom, votre téléphone, votre adresse de livraison, vos commandes et, si vous le donnez, votre email.</p> },
      { title: "Pourquoi", body: <p>Pour préparer et livrer vos commandes, vous contacter à leur sujet et gérer votre compte.</p> },
      { title: "Qui y a accès", body: <p>Notre équipe et les personnes chargées de la livraison. Les données sont hébergées par Supabase, notre prestataire technique. Si vous nous écrivez sur WhatsApp, les règles de WhatsApp s&apos;appliquent aussi.</p> },
      { title: "Sur votre appareil", body: <p>Votre panier et vos favoris sont gardés dans votre navigateur. Si vous vous connectez, un cookie maintient votre session.</p> },
      { title: "Vos droits", body: <p>Vous pouvez demander à voir, corriger ou supprimer vos informations en écrivant à {SITE_EMAIL}.</p> },
    ]} />
  );
}
