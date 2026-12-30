import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import CategoryMosaic from "@/components/home/CategoryMosaic";
import Hero from "@/components/home/Hero";
import ProductShelf from "@/components/home/ProductShelf";
import { WhatsAppIcon } from "@/components/icons/brands";
import ContactLogos, { SOCIAL_LOGOS } from "@/components/layout/ContactLogos";
import PaymentLogos from "@/components/ui/PaymentLogos";
import { SITE_EMAIL, SITE_NAME, SITE_PHONE, SITE_URL, SOCIAL_LINKS } from "@/lib/constants";
import { getProducts } from "@/lib/supabase/queries";
import { getWhatsAppUrl, WHATSAPP_DEFAULT_MESSAGE } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Odm's Shopping, boutique en ligne au Gabon" },
  description:
    "Commandez chaussures, vêtements, accessoires et électronique avec livraison partout au Gabon. Paiement à la livraison, Airtel Money ou Moov Money.",
  alternates: { canonical: "/" },
};

const PROMOS = [
  { href: "/promotions", image: "/img/promotions.webp", title: "Promotions", text: "Des prix barrés sur les pièces du moment." },
  { href: "/nouveautes", image: "/img/hero-2.webp", title: "Nouveautés", text: "Les derniers articles entrés en boutique." },
];

const STEPS = [
  { title: "Choisissez", text: "Ajoutez vos articles au panier, avec la bonne taille et la bonne couleur." },
  { title: "Commandez", text: "Votre nom, votre numéro et votre adresse suffisent. Aucun compte à créer." },
  { title: "Recevez, puis payez", text: "Nous confirmons sur WhatsApp et livrons chez vous. Vous réglez à la réception." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  name: SITE_NAME, url: SITE_URL, email: SITE_EMAIL, telephone: SITE_PHONE,
  logo: `${SITE_URL}/icon.png`,
  address: { "@type": "PostalAddress", addressLocality: "Libreville", addressCountry: "GA" },
  sameAs: [SOCIAL_LINKS.facebook, SOCIAL_LINKS.instagram, SOCIAL_LINKS.tiktok],
};

export default async function HomePage() {
  const [latest, promos] = await Promise.all([getProducts({ limit: 10 }), getProducts({ is_promo: true, limit: 10 })]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Hero />
      <CategoryMosaic />
      <ProductShelf id="derniers" title="Tout juste arrivés" href="/nouveautes" products={latest} />

      <section className="wrap py-10 md:py-14 grid md:grid-cols-2 gap-4" aria-label="Sélections">
        {PROMOS.map((p) => (
          <Link key={p.href} href={p.href} className="reveal group relative isolate flex flex-col justify-end overflow-hidden rounded-3xl bg-night text-white min-h-[21rem] md:min-h-[26rem] p-6 md:p-9">
            <Image src={p.image} alt="" fill sizes="(max-width: 767px) 150vw, 75vw" className="drift -z-20 object-cover object-[80%_50%]" />
            <span className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(2_6_23/.92),rgb(2_6_23/.35)_45%,transparent_70%)]" />
            <h2 className="display text-4xl md:text-5xl">{p.title}</h2>
            <p className="mt-2 flex items-center justify-between gap-4 text-white/80">
              {p.text}
              <span className="grid place-items-center w-12 h-12 shrink-0 rounded-xl bg-green-light text-night transition-transform duration-300 group-hover:translate-x-1"><ArrowRight size={20} /></span>
            </p>
          </Link>
        ))}
      </section>

      <ProductShelf id="promos" title="Les meilleures offres" href="/promotions" products={promos} />

      <section className="bg-white border-y border-slate-200 mt-6 md:mt-10" aria-labelledby="etapes">
        <div className="wrap py-16 md:py-24 grid lg:grid-cols-[1fr_1.7fr] gap-10 lg:gap-20">
          <div>
            <h2 id="etapes" className="title">Commander prend deux minutes</h2>
            <PaymentLogos className="mt-7" />
          </div>
          <ol className="divide-y divide-slate-200 border-y border-slate-200">
            {STEPS.map((step, i) => (
              <li key={step.title} className="reveal grid grid-cols-[3rem_1fr] md:grid-cols-[4.5rem_1fr] items-baseline py-6 md:py-7">
                <span className="text-3xl md:text-4xl font-bold tracking-tighter text-green tabular-nums" aria-hidden="true">{i + 1}</span>
                <div><h3 className="text-xl font-semibold tracking-tight">{step.title}</h3><p className="mt-1 text-text-secondary max-w-prose">{step.text}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="wrap py-16 md:py-24" aria-labelledby="contact-direct">
        <div className="reveal relative isolate overflow-hidden rounded-3xl bg-night text-white px-6 py-12 md:p-16 grid md:grid-cols-[1fr_auto] items-center gap-9">
          <Image src="/img/boutique.webp" alt="" fill sizes="100vw" className="-z-20 object-cover object-right opacity-50" />
          <span className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#020617_30%,rgb(2_6_23/.4))]" />
          <div>
            <h2 id="contact-direct" className="title max-w-md">Une question sur un article ? Écrivez-nous.</h2>
            <ContactLogos items={SOCIAL_LOGOS} className="mt-7" size={48} />
          </div>
          <a href={getWhatsAppUrl(WHATSAPP_DEFAULT_MESSAGE)} target="_blank" rel="noopener noreferrer" aria-label="Écrire sur WhatsApp" title="WhatsApp"
            className="grid place-items-center w-28 h-28 md:w-36 md:h-36 rounded-[28%] bg-[#25D366] text-white shadow-[0_24px_60px_-18px_rgb(37_211_102/.8)] transition-transform hover:scale-105">
            <WhatsAppIcon className="w-14 h-14 md:w-[4.5rem] md:h-[4.5rem]" />
          </a>
        </div>
      </section>
    </>
  );
}
