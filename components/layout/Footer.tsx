import Link from "next/link";
import Image from "next/image";
import PaymentLogos from "@/components/ui/PaymentLogos";
import { CATEGORIES, NAV_LINKS } from "@/lib/constants";
import ContactLogos, { SOCIAL_LOGOS } from "./ContactLogos";

const COLUMNS = [
  { title: "Boutique", links: NAV_LINKS.filter((l) => l.href !== "/") },
  { title: "Catégories", links: CATEGORIES.map((c) => ({ label: c.name, href: `/boutique?categorie=${c.slug}` })) },
  {
    title: "Informations",
    links: [
      { label: "Livraison & retours", href: "/livraison-retours" },
      { label: "Questions fréquentes", href: "/faq" },
      { label: "Conditions d'utilisation", href: "/conditions" },
      { label: "Confidentialité", href: "/confidentialite" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-night text-white">
      <div className="wrap pt-14 md:pt-20 pb-8">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr] lg:gap-20">
          <div>
            <Image src="/img/logo.webp" alt="Odm's Shopping" width={227} height={160} className="h-24 w-auto" />
            <p className="mt-6 max-w-sm text-white/70 leading-relaxed">
              Chaussures, vêtements, accessoires et électronique, livrés partout au Gabon.
            </p>
            <div className="mt-7 flex flex-wrap gap-x-7 gap-y-4">
              <ContactLogos />
              <ContactLogos items={SOCIAL_LOGOS} />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-10">
            {COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <h2 className="font-semibold mb-4">{col.title}</h2>
                <ul className="space-y-1">
                  {col.links.map((l) => (
                    <li key={l.href}><Link href={l.href} prefetch={false} className="inline-block py-1.5 text-[15px] text-white/65 hover:text-green-light transition-colors">{l.label}</Link></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <p className="text-sm text-white/55">© {new Date().getFullYear()} Odm&apos;s Shopping, Libreville</p>
          <PaymentLogos className="md:mr-20" />
        </div>
      </div>
    </footer>
  );
}
