"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell, { FormMessage, GoogleButton } from "@/components/account/AuthShell";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import { createClient } from "@/lib/supabase/client";

export default function InscriptionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (data.password !== data.confirm) { setError("Les deux mots de passe sont différents."); return; }
    setLoading(true);
    setError(null);
    const { data: auth, error: authError } = await createClient().auth.signUp({
      email: data.email.trim(),
      password: data.password,
      options: {
        data: { first_name: data.first_name.trim(), last_name: data.last_name.trim(), phone: data.phone.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setLoading(false);
    if (authError) {
      setError(
        authError.code === "user_already_exists" ? "Un compte existe déjà avec cet email."
        : authError.code === "weak_password" ? "Choisissez un mot de passe plus difficile à deviner."
        : "Le compte n'a pas pu être créé. Réessayez dans un instant."
      );
      return;
    }
    // Sans confirmation par email, Supabase ouvre la session tout de suite.
    if (auth.session) { router.push("/compte"); router.refresh(); }
    else setSentTo(data.email);
  };

  if (sentTo)
    return (
      <AuthShell title="Vérifiez vos emails" text={`Ouvrez le lien envoyé à ${sentTo} pour activer votre compte. Pensez aux courriers indésirables.`}>
        <Link href="/connexion" className="btn btn-primary">Aller à la connexion</Link>
      </AuthShell>
    );

  return (
    <AuthShell title="Créer un compte" text="Pour suivre vos commandes et commander plus vite.">
      <GoogleButton />
      <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-5">
        {error && <div className="sm:col-span-2"><FormMessage>{error}</FormMessage></div>}
        <Field label="Prénom" required><input name="first_name" required autoComplete="given-name" className="field" /></Field>
        <Field label="Nom" required><input name="last_name" required autoComplete="family-name" className="field" /></Field>
        <Field label="Numéro WhatsApp" className="sm:col-span-2"><input name="phone" type="tel" autoComplete="tel" placeholder="62 57 37 48" className="field" /></Field>
        <Field label="Email" required className="sm:col-span-2"><input name="email" type="email" required autoComplete="email" className="field" /></Field>
        <Field label="Mot de passe" required hint="8 caractères minimum." className="sm:col-span-2"><PasswordInput name="password" required minLength={8} autoComplete="new-password" /></Field>
        <Field label="Confirmer le mot de passe" required className="sm:col-span-2"><PasswordInput name="confirm" required minLength={8} autoComplete="new-password" /></Field>
        <button disabled={loading} className="btn btn-primary sm:col-span-2">{loading ? "Création…" : "Créer mon compte"}</button>
      </form>
      <p className="mt-7 text-text-secondary">Déjà un compte ? <Link href="/connexion" className="font-semibold text-green-deep hover:underline">Se connecter</Link></p>
    </AuthShell>
  );
}
