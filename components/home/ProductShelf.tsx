"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "@/components/product/ProductCard";
import type { Product } from "@/types";

export default function ProductShelf({ id, title, href, products }: { id: string; title: string; href?: string; products: Product[] }) {
  const track = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: "smooth" });
  if (products.length === 0) return null;
  const arrow = "grid place-items-center w-11 h-11 rounded-xl border border-slate-300 bg-white hover:border-ink transition-colors";

  return (
    <section aria-labelledby={id} className="py-9 md:py-12">
      <div className="wrap flex items-end justify-between gap-4 mb-6 md:mb-9">
        <h2 id={id} className="title">{title}</h2>
        <div className="flex items-center gap-2 shrink-0">
          {href && <Link href={href} className="link-arrow md:mr-3 text-green-deep">Tout voir <ArrowRight size={17} /></Link>}
          <button className={`${arrow} max-md:hidden`} onClick={() => scroll(-1)} aria-label={`${title} : précédents`}><ChevronLeft size={19} /></button>
          <button className={`${arrow} max-md:hidden`} onClick={() => scroll(1)} aria-label={`${title} : suivants`}><ChevronRight size={19} /></button>
        </div>
      </div>
      <ul ref={track} className="scrollbar-hide flex gap-3 md:gap-5 overflow-x-auto snap-x snap-mandatory pb-2 px-[max(clamp(1rem,4vw,2.5rem),calc((100vw-82rem)/2+2.5rem))] scroll-px-[max(clamp(1rem,4vw,2.5rem),calc((100vw-82rem)/2+2.5rem))]">
        {products.map((product) => (
          <li key={product.id} className="snap-start shrink-0 w-[44vw] sm:w-[30vw] lg:w-[17.6rem]"><ProductCard product={product} shelf={id} /></li>
        ))}
      </ul>
    </section>
  );
}
