import Image from "next/image";
import Link from "next/link";
import { signInWithGoogle } from "@/lib/supabase/actions";
import { GoogleIcon } from "@/components/icons/brands";

export function GoogleButton() {
  return (
    <>
      <form action={signInWithGoogle}>
        <button className="btn btn-ghost w-full"><GoogleIcon size={20} /> Continuer avec Google</button>
      </form>
      <div className="flex items-center gap-4 my-6 text-sm text-text-secondary before:flex-1 before:h-px before:bg-slate-300 after:flex-1 after:h-px after:bg-slate-300">ou</div>
    </>
  );
}

export function FormMessage({ tone = "error", children }: { tone?: "error" | "success"; children: React.ReactNode }) {
  return <p role="alert" className={`rounded-xl px-4 py-3 ${tone === "error" ? "bg-red-50 text-red-800" : "bg-green-50 text-green-900"}`}>{children}</p>;
}

export default function AuthShell({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh grid lg:grid-cols-2 bg-white">
      <div className="relative isolate hidden lg:block bg-night overflow-hidden">
        <Image src="/img/hero-2.webp" alt="" fill preload sizes="110vw" className="object-cover object-[78%_50%]" />
      </div>
      <div className="flex flex-col px-5 sm:px-10 py-6">
        <Link href="/" className="self-start rounded-xl bg-night px-3 py-1.5" aria-label="Retour à l'accueil">
          <Image src="/img/logo.webp" alt="Odm's Shopping" width={227} height={160} className="h-12 w-auto" />
        </Link>
        <div className="m-auto w-full max-w-md py-10">
          <h1 className="title">{title}</h1>
          {text && <p className="mt-2 text-text-secondary">{text}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </main>
  );
}
