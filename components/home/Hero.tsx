"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const SLIDES = [
  {
    image: "/img/hero-1.webp",
    title: ["Le meilleur du", "shopping au Gabon"],
    text: "Chaussures, vêtements, accessoires et électronique. Commandez en ligne, payez à la livraison.",
    primary: { label: "Découvrir la boutique", href: "/boutique" },
    secondary: { label: "Voir les promotions", href: "/promotions" },
  },
  {
    image: "/img/hero-2.webp",
    title: ["Les nouveautés", "sont arrivées"],
    text: "Hoodies, sacs, montres et baskets : les dernières pièces entrées en boutique.",
    primary: { label: "Voir les nouveautés", href: "/nouveautes" },
    secondary: { label: "Toute la boutique", href: "/boutique" },
  },
];

export default function Hero() {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setCurrent((c) => (c + 1) % SLIDES.length), 7000);
    return () => clearTimeout(timer);
  }, [current, playing]);

  return (
    <section aria-label="À la une" className="relative isolate overflow-hidden bg-night text-white h-[min(46rem,calc(100svh-8.5rem))] min-h-[33rem] lg:min-h-[36rem]">
      {SLIDES.map((slide, i) => (
        <div key={slide.image} aria-hidden={i !== current} className={cn("absolute inset-0 -z-10 transition-opacity duration-1000", i === current ? "opacity-100" : "opacity-0")}>
          <Image
            src={slide.image} alt="" fill sizes="(max-width: 767px) 150vw, 100vw"
            {...(i === 0 ? { preload: true, fetchPriority: "high" as const } : { loading: "lazy" as const })}
            className={cn(
              "object-cover object-[86%_100%] md:object-[70%_60%] max-md:top-auto! max-md:h-[62%]! transition-transform duration-[8000ms] ease-out",
              i === current ? "scale-100" : "scale-[1.06]"
            )}
          />
        </div>
      ))}
      <div className="absolute inset-0 -z-10 max-md:bg-[linear-gradient(to_bottom,#020617_38%,rgb(2_6_23/.55)_52%,transparent_72%)] md:bg-[linear-gradient(to_right,rgb(2_6_23/.85),rgb(2_6_23/.35)_45%,transparent_65%)]" />

      <div className="wrap h-full flex flex-col md:justify-center pt-9 md:pt-0 md:pb-12">
        <div key={current} className="max-w-[40rem]">
          <h1 className="hero-in display text-[clamp(2.6rem,6.6vw,5.6rem)]">
            {SLIDES[current].title[0]}<br /><span className="text-green-light">{SLIDES[current].title[1]}</span>
          </h1>
          <p className="hero-in mt-4 md:mt-6 max-w-md md:text-lg text-white/80 leading-relaxed [animation-delay:80ms]">{SLIDES[current].text}</p>
          <div className="hero-in mt-6 md:mt-9 flex flex-wrap gap-3 [animation-delay:160ms]">
            <Link href={SLIDES[current].primary.href} className="btn btn-primary">{SLIDES[current].primary.label} <ArrowRight size={18} /></Link>
            <Link href={SLIDES[current].secondary.href} className="btn btn-glass max-md:hidden">{SLIDES[current].secondary.label}</Link>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-3 md:bottom-7">
        <div className="wrap flex items-center gap-1">
          {SLIDES.map((slide, i) => (
            <button key={slide.image} onClick={() => setCurrent(i)} aria-label={`Afficher : ${slide.title.join(" ")}`} aria-current={i === current} className="py-4 px-1">
              <span className={cn("block h-1 rounded-full transition-all duration-500", i === current ? "w-12 bg-green-light" : "w-6 bg-white/40")} />
            </button>
          ))}
          <button onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Mettre le défilement en pause" : "Reprendre le défilement"} className="grid place-items-center w-10 h-10 text-white/70 hover:text-white">
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
        </div>
      </div>
    </section>
  );
}
