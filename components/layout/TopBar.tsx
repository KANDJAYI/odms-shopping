import { Truck } from "lucide-react";
import ContactLogos, { SOCIAL_LOGOS } from "./ContactLogos";

export default function TopBar() {
  return (
    <div className="hidden md:block bg-night text-white border-b border-white/10">
      <div className="wrap grid grid-cols-3 items-center py-2">
        <ContactLogos size={26} />
        <p className="flex items-center justify-center gap-2 text-[13px] text-white/80">
          <Truck size={15} className="text-green-light" aria-hidden="true" /> Livraison partout au Gabon
        </p>
        <ContactLogos items={SOCIAL_LOGOS} size={26} className="justify-end" />
      </div>
    </div>
  );
}
