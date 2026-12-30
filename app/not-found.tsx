import Image from "next/image";
import Link from "next/link";

export const metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <main className="relative isolate overflow-hidden min-h-dvh bg-night text-white flex items-center">
      <Image src="/img/boutique.webp" alt="" fill sizes="100vw" className="-z-10 object-cover object-right opacity-40" />
      <div className="wrap">
        <h1 className="display text-[clamp(2.4rem,7vw,5rem)]">Cette page<br />n&apos;existe plus</h1>
        <p className="mt-5 text-white/80 md:text-lg max-w-md">L&apos;article a peut-être été vendu ou déplacé.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/boutique" className="btn btn-primary">Voir la boutique</Link>
          <Link href="/recherche" className="btn btn-glass">Rechercher un article</Link>
        </div>
      </div>
    </main>
  );
}
