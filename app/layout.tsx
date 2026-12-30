import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import JsonLd from "@/components/seo/JsonLd";
import { SEO_KEYWORDS, SHOP_GEO, SITE_DESCRIPTION, SITE_URL } from "@/lib/constants";
import { storeJsonLd, websiteJsonLd } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = { themeColor: "#020617", viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Odm's Shopping — Boutique en ligne au Gabon",
    template: "%s | Odm's Shopping",
  },
  description: SITE_DESCRIPTION,
  keywords: [...SEO_KEYWORDS],
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  other: {
    "geo.region": SHOP_GEO.region,
    "geo.placename": SHOP_GEO.placename,
    "geo.position": `${SHOP_GEO.latitude};${SHOP_GEO.longitude}`,
    ICBM: `${SHOP_GEO.latitude}, ${SHOP_GEO.longitude}`,
  },
  openGraph: {
    title: "Odm's Shopping — Boutique en ligne au Gabon",
    description: "Votre boutique en ligne n°1 au Gabon",
    locale: "fr_GA",
    type: "website",
    siteName: "Odm's Shopping",
    images: [{ url: "/img/og.jpg", width: 1200, height: 630, alt: "Odm's Shopping" }],
  },
  twitter: { card: "summary_large_image", images: ["/img/og.jpg"] },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={geistSans.variable}>
      <body className="min-h-screen flex flex-col antialiased">
        <JsonLd data={[storeJsonLd, websiteJsonLd]} />
        {children}
      </body>
    </html>
  );
}
