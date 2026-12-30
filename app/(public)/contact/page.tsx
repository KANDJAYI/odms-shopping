import type { Metadata } from "next";
import Link from "next/link";
import { Phone } from "lucide-react";
import { GmailIcon, GoogleMapsIcon, WhatsAppIcon } from "@/components/icons/brands";
import ContactLogos, { SOCIAL_LOGOS } from "@/components/layout/ContactLogos";
import { SITE_EMAIL, SITE_PHONE, SOCIAL_LINKS } from "@/lib/constants";
import { cn, getWhatsAppUrl, WHATSAPP_DEFAULT_MESSAGE } from "@/lib/utils";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contactez Odm's Shopping à Libreville par WhatsApp, téléphone ou email.",
  alternates: { canonical: "/contact" },
};

const CHANNELS = [
  { name: "WhatsApp", value: SITE_PHONE, href: getWhatsAppUrl(WHATSAPP_DEFAULT_MESSAGE), Icon: WhatsAppIcon, tone: "bg-[#25D366] text-white" },
  { name: "Email", value: SITE_EMAIL, href: `mailto:${SITE_EMAIL}`, Icon: GmailIcon, tone: "bg-white ring-1 ring-slate-200" },
  { name: "Téléphone", value: SITE_PHONE, href: "tel:+24162573748", Icon: Phone, tone: "bg-[#2563EB] text-white" },
  { name: "Google Maps", value: "Libreville, Gabon", href: SOCIAL_LINKS.maps, Icon: GoogleMapsIcon, tone: "bg-white ring-1 ring-slate-200" },
];

export default function ContactPage() {
  return (
    <>
      <div className="bg-night text-white">
        <div className="wrap pt-12 md:pt-20 pb-28 md:pb-32">
          <h1 className="display text-[clamp(2.4rem,6vw,4.6rem)]">Parlons-en</h1>
          <p className="mt-4 max-w-md text-white/80 md:text-lg">Un article, une taille, une livraison : le plus rapide est de nous écrire sur WhatsApp.</p>
        </div>
      </div>
      <div className="wrap -mt-16 pb-16 md:pb-24">
        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {CHANNELS.map(({ name, value, href, Icon, tone }) => (
            <li key={name}>
              <a href={href} aria-label={`${name} : ${value}`} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="card h-full flex flex-col items-center gap-4 px-3 py-7 md:py-9 text-center transition-shadow hover:shadow-lift">
                <span className={cn("grid place-items-center w-16 h-16 md:w-20 md:h-20 rounded-[28%]", tone)}><Icon size={38} aria-hidden="true" /></span>
                <span className="text-sm md:text-base font-medium wrap-anywhere">{value.split("@").map((part, i) => i ? <span key={part}><wbr />@{part}</span> : part)}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-14 md:mt-20 grid lg:grid-cols-[1fr_1.4fr] gap-10 lg:gap-20 items-start">
          <div>
            <h2 className="title">Écrire un message</h2>
            <p className="mt-4 text-text-secondary leading-relaxed max-w-prose">Envoyez-le ici et recevez la réponse par email, ou ouvrez-le dans WhatsApp pour garder la conversation sur votre téléphone.</p>
            <p className="mt-4 text-text-secondary">Les réponses courantes sont dans la <Link href="/faq" className="font-medium text-green-deep underline underline-offset-4">page des questions fréquentes</Link>.</p>
            <ContactLogos items={SOCIAL_LOGOS} className="mt-7" size={48} />
          </div>
          <ContactForm />
        </div>
      </div>
    </>
  );
}
