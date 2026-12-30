import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TILES = [
  { name: "Électronique", slug: "electroniques", image: "electroniques", span: "col-span-2 row-span-2", sizes: "(max-width: 767px) 100vw, 50vw" },
  { name: "Chaussures femme", slug: "chaussures-femme", image: "chaussure-femme" },
  { name: "Chaussures homme", slug: "chaussures-homme", image: "chaussure-homme" },
  { name: "Vêtements femme", slug: "vetements-femme", image: "vetement-femme" },
  { name: "Vêtements homme", slug: "vetements-homme", image: "vetement-homme" },
  { name: "Accessoires homme", slug: "accessoires-homme", image: "accessoire-homme" },
  { name: "Accessoires femme", slug: "accessoires-femme", image: "accessoire-femme" },
  { name: "PC & accessoires", slug: "pc-accessoires", image: "pc", span: "col-span-2", sizes: "(max-width: 767px) 100vw, 50vw" },
];

export default function CategoryMosaic() {
  return (
    <section className="wrap pt-14 pb-5 md:pt-20 md:pb-8" aria-labelledby="categories">
      <h2 id="categories" className="title mb-7 md:mb-10">Que cherchez-vous ?</h2>
      <ul className="grid grid-cols-2 md:grid-cols-4 auto-rows-[11.5rem] sm:auto-rows-[15rem] lg:auto-rows-[17rem] gap-3 md:gap-4">
        {TILES.map((tile) => (
          <li key={tile.slug} className={cn("reveal", tile.span)}>
            <Link href={`/boutique?categorie=${tile.slug}`} className="group relative block h-full rounded-2xl overflow-hidden bg-night text-white">
              <Image
                src={`/img/cat-${tile.image}.webp`} alt="" fill sizes={tile.sizes ?? "(max-width: 767px) 50vw, 25vw"}
                className="object-cover transition-transform duration-700 ease-out-soft group-hover:scale-105"
              />
              <span className="absolute inset-0 bg-[linear-gradient(to_top,rgb(2_6_23/.88),rgb(2_6_23/.25)_38%,transparent_60%)]" />
              <span className={cn("absolute inset-x-4 bottom-4 md:inset-x-5 md:bottom-5 font-semibold tracking-tight leading-tight", tile.span ? "text-xl md:text-3xl" : "text-base md:text-xl")}>
                {tile.name}
                <span className="block mt-2 h-0.5 w-6 rounded-full bg-green-light transition-[width] duration-500 ease-out-soft group-hover:w-16" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
