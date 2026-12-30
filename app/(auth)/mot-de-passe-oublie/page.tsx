"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell, { FormMessage } from "@/components/account/AuthShell";
import Field from "@/components/ui/Field";
import { createClient } from "@/lib/supabase/client";

export default function MotDePasseOubliePage() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email")).trim();
    setState("sending");
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/compte/parametres`,
    });
    setState(error ? "failed" : "sent");
  };

  return (
    <AuthShell title="Mot de passe oublié" text="Recevez un lien par email pour en choisir un nouveau.">
      {state === "sent" ? (
        <FormMessage tone="success">Si un compte existe avec cet email, le lien vient de partir. Ouvrez-le sur cet appareil.</FormMessage>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {state === "failed" && <FormMessage>L&apos;email n&apos;a pas pu être envoyé. Patientez une minute puis réessayez.</FormMessage>}
          <Field label="Email" required><input name="email" type="email" required autoComplete="email" className="field" /></Field>
          <button disabled={state === "sending"} className="btn btn-primary w-full">{state === "sending" ? "Envoi…" : "Recevoir le lien"}</button>
        </form>
      )}
      <Link href="/connexion" className="inline-block mt-7 font-semibold text-green-deep hover:underline">Retour à la connexion</Link>
    </AuthShell>
  );
}
