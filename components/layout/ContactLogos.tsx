import { Phone } from "lucide-react";
import { FacebookIcon, GmailIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "@/components/icons/brands";
import { SITE_EMAIL, SITE_PHONE, SOCIAL_LINKS } from "@/lib/constants";
import { getWhatsAppUrl, WHATSAPP_DEFAULT_MESSAGE, cn } from "@/lib/utils";

const TEL = `tel:${SITE_PHONE.replace(/\s/g, "")}`;

export const CONTACT_LOGOS = [
  { label: `WhatsApp : ${SITE_PHONE}`, href: getWhatsAppUrl(WHATSAPP_DEFAULT_MESSAGE), Icon: WhatsAppIcon, tone: "bg-[#25D366] text-white" },
  { label: `Email : ${SITE_EMAIL}`, href: `mailto:${SITE_EMAIL}`, Icon: GmailIcon, tone: "bg-white" },
  { label: `Appeler le ${SITE_PHONE}`, href: TEL, Icon: Phone, tone: "bg-[#2563EB] text-white" },
];

export const SOCIAL_LOGOS = [
  { label: "Facebook", href: SOCIAL_LINKS.facebook, Icon: FacebookIcon, tone: "bg-white text-[#0866FF]" },
  { label: "Instagram", href: SOCIAL_LINKS.instagram, Icon: InstagramIcon, tone: "bg-[linear-gradient(45deg,#FEDA75,#FA7E1E_25%,#D62976_50%,#962FBF_75%,#4F5BD5)] text-white" },
  { label: "TikTok", href: SOCIAL_LINKS.tiktok, Icon: TikTokIcon, tone: "bg-black text-white ring-1 ring-white/20" },
];

/** Rangée de logos cliquables ; le nom reste lisible au survol et par les lecteurs d'écran. */
export default function ContactLogos({
  items = CONTACT_LOGOS, size = 44, className,
}: { items?: typeof CONTACT_LOGOS; size?: number; className?: string }) {
  return (
    <ul className={cn("flex items-center gap-2.5", className)}>
      {items.map(({ label, href, Icon, tone }) => (
        <li key={label}>
          <a
            href={href} aria-label={label} title={label}
            {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            style={{ width: size, height: size }}
            className={cn("grid place-items-center rounded-[28%] transition-transform duration-200 hover:-translate-y-0.5", tone)}
          >
            <Icon size={Math.round(size * 0.52)} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}
