import type { Metadata } from "next";
import InfoPage from "@/components/layout/InfoPage";
import { getDeliverySettings } from "@/lib/supabase/queries";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Livraison et retours", description: "Frais, zones de livraison au Gabon et conditions de retour chez Odm's Shopping.", alternates: { canonical: "/livraison-retours" } };

export default async function LivraisonPage() {
  const { fee, freeFrom } = await getDeliverySettings();
  return (
    <InfoPage title="Livraison et retours" intro="Nous livrons partout au Gabon et confirmons chaque commande avec vous." sections={[
      { title: "Frais de livraison", body: <p>La livraison coûte {formatPrice(fee)}.{freeFrom > 0 && <> Elle est offerte dès {formatPrice(freeFrom)} d&apos;achat.</>} Le montant exact s&apos;affiche avant que vous confirmiez.</p> },
      { title: "Délais", body: <p>Une date estimée s&apos;affiche après la commande. Elle dépend de votre ville, et nous la confirmons sur WhatsApp.</p> },
      { title: "À la réception", body: <p>Vérifiez vos articles à la livraison. En cas de problème, écrivez-nous le jour même avec une photo.</p> },
      { title: "Retours", body: <p>Vous avez 7 jours après la réception pour retourner un article dans son état d&apos;origine. Écrivez-nous sur WhatsApp avec votre numéro de commande, et nous convenons ensemble de la suite.</p> },
    ]} />
  );
}
