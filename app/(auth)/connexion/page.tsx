"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AuthShell, { FormMessage, GoogleButton } from "@/components/account/AuthShell";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import { createClient } from "@/lib/supabase/client";
import { safeRedirect } from "@/lib/utils/safe-redirect";

const CALLBACK_ERRORS: Record<string, string> = {
  bloque: "Ce compte est bloqué. Écrivez-nous sur WhatsApp au +241 62 57 37 48.",
  callback: "Ce lien de connexion a expiré ou a déjà servi. Réessayez.",
  google: "La connexion avec Google n'a pas abouti. Réessayez ou utilisez votre email.",
};

function ConnexionForm() {
  const params = useSearchParams();
  const requested = params.get("redirect");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(CALLBACK_ERRORS[params.get("error") ?? ""] ?? null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data: auth, error: authError } = await supabase.auth.signInWithPassword({
      email: String(data.get("email")).trim(),
      password: String(data.get("password")),
    });
    if (authError) {
      setError(
        authError.code === "invalid_credentials" ? "Email ou mot de passe incorrect."
        : authError.code === "email_not_confirmed" ? "Confirmez d'abord votre compte avec le lien reçu par email."
        : "Connexion impossible pour le moment. Réessayez dans un instant."
      );
      setLoading(false);
      return;
    }

    // « /compte » est la destination par défaut du menu : un administrateur va plutôt à son tableau de bord.
    let destination = safeRedirect(requested);
    if (destination === "/compte") {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", auth.user.id).single();
      if (profile?.role === "admin" || profile?.role === "super_admin") destination = "/admin/dashboard";
    }
    // Chargement complet : la page s'ouvre avec la nouvelle session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- le cache du routeur garderait la redirection d'avant connexion
    window.location.assign(destination);
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <FormMessage>{error}</FormMessage>}
        <Field label="Email" required><input name="email" type="email" required autoComplete="email" className="field" /></Field>
        <Field label="Mot de passe" required><PasswordInput name="password" required autoComplete="current-password" /></Field>
        <Link href="/mot-de-passe-oublie" className="inline-block text-[15px] font-medium text-green-deep hover:underline">Mot de passe oublié ?</Link>
        <button disabled={loading} className="btn btn-primary w-full">{loading ? "Connexion…" : "Se connecter"}</button>
      </form>
      <p className="mt-7 text-text-secondary">Pas encore de compte ? <Link href="/inscription" className="font-semibold text-green-deep hover:underline">Créer un compte</Link></p>
    </>
  );
}

export default function ConnexionPage() {
  return (
    <AuthShell title="Connexion" text="Retrouvez vos commandes, adresses et favoris.">
      <GoogleButton />
      <Suspense><ConnexionForm /></Suspense>
    </AuthShell>
  );
}
