import { getDeliverySettings } from "@/lib/supabase/queries";
import { DeliveryProvider } from "./DeliveryProvider";
import Footer from "./Footer";
import Header from "./Header";
import MobileBottomNav from "./MobileBottomNav";
import TopBar from "./TopBar";
import UIShell from "./UIShell";
import WhatsAppButton from "./WhatsAppButton";

/** Cadre commun de toute la boutique : en-tête, pied de page, panier, notifications. */
export default async function StoreShell({ children }: { children: React.ReactNode }) {
  const delivery = await getDeliverySettings();
  return (
    <DeliveryProvider settings={delivery}>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[300] btn btn-primary">
        Aller au contenu
      </a>
      <TopBar />
      <Header />
      <main id="contenu" className="flex-1">{children}</main>
      <Footer />
      <WhatsAppButton />
      <MobileBottomNav />
      <UIShell />
    </DeliveryProvider>
  );
}
