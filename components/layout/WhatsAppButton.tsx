"use client";

import { usePathname } from "next/navigation";
import { WhatsAppIcon } from "@/components/icons/brands";
import { getWhatsAppUrl, WHATSAPP_DEFAULT_MESSAGE, cn } from "@/lib/utils";
import { hasPurchaseBar } from "./MobileBottomNav";

export default function WhatsAppButton() {
  const pathname = usePathname();
  return (
    <a
      href={getWhatsAppUrl(WHATSAPP_DEFAULT_MESSAGE)} target="_blank" rel="noopener noreferrer"
      aria-label="Nous écrire sur WhatsApp" title="WhatsApp"
      className={cn(
        "fixed right-4 bottom-20 lg:right-7 lg:bottom-7 z-30 grid place-items-center w-14 h-14 rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-8px_rgb(37_211_102/.8)] transition-transform hover:scale-105",
        hasPurchaseBar(pathname) && "max-lg:hidden"
      )}
    >
      <WhatsAppIcon size={30} />
    </a>
  );
}
