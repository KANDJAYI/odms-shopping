import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProductBySlug, getProductSlugs, getRelatedProducts } from "@/lib/supabase/queries";
import { SITE_URL } from "@/lib/constants";
import { inStock } from "@/lib/catalog/filter";
import ProductPageContent from "./ProductPageContent";
import ProductShelf from "@/components/home/ProductShelf";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return (await getProductSlugs()).slice(0, 200).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  if (!product) return { title: "Produit introuvable" };

  const title = product.seo_title || `${product.name} au Gabon`;
  const description =
    product.seo_description || product.short_description ||
    `Achetez ${product.name} au Gabon avec Odm's Shopping. Livraison à Libreville et partout au Gabon, paiement à la livraison.`;
  const images = product.main_image_url ? [{ url: product.main_image_url, alt: product.name }] : undefined;

  return {
    title, description,
    alternates: { canonical: `/produit/${product.slug}` },
    openGraph: { title, description, type: "website", locale: "fr_GA", siteName: "Odm's Shopping", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const related = await getRelatedProducts(product.id, product.category_id, 10);
  const url = `${SITE_URL}/produit/${product.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.short_description ?? product.description,
    image: product.images?.length ? product.images.map((i) => i.image_url) : product.main_image_url ? [product.main_image_url] : undefined,
    sku: product.sku ?? undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand.name } : undefined,
    category: product.category?.name,
    offers: {
      "@type": "Offer", url, priceCurrency: "XAF", price: product.current_price,
      availability: `https://schema.org/${inStock(product) ? "InStock" : "OutOfStock"}`,
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "Odm's Shopping" },
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ProductPageContent key={product.id} product={product} url={url} />
      <ProductShelf id="similaires" title="Dans le même rayon" href={product.category ? `/boutique?categorie=${product.category.slug}` : undefined} products={related} />
    </>
  );
}
