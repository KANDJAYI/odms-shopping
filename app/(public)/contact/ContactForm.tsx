"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/brands";
import { FormMessage } from "@/components/account/AuthShell";
import Field from "@/components/ui/Field";
import { createContactMessage } from "@/lib/supabase/actions";
import { getWhatsAppUrl } from "@/lib/utils";

export default function ContactForm() {
  const [sending, startSending] = useTransition();
  const [result, setResult] = useState<"sent" | "failed" | null>(null);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setResult(null);

    const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (button?.value === "whatsapp") {
      window.open(getWhatsAppUrl(`Bonjour Odm's Shopping, je suis ${data.get("name")}.\nSujet : ${data.get("subject")}\n\n${data.get("message")}`), "_blank", "noopener");
      return;
    }
    startSending(async () => {
      const saved = await createContactMessage(data).catch(() => ({ error: "réseau" }));
      if ("error" in saved) return setResult("failed");
      form.reset();
      setResult("sent");
    });
  };

  return (
    <form onSubmit={submit} className="card p-5 md:p-8 grid sm:grid-cols-2 gap-5">
      <Field label="Nom" required><input name="name" required maxLength={160} autoComplete="name" className="field" /></Field>
      <Field label="Email" required><input name="email" type="email" required maxLength={200} autoComplete="email" className="field" /></Field>
      <Field label="Sujet" required className="sm:col-span-2">
        <select name="subject" className="field">{["Un article", "Ma commande", "Une livraison", "Un retour", "Autre chose"].map((s) => <option key={s}>{s}</option>)}</select>
      </Field>
      <Field label="Message" required className="sm:col-span-2"><textarea name="message" required maxLength={4000} rows={5} className="field" /></Field>
      {result && (
        <div className="sm:col-span-2">
          {result === "sent"
            ? <FormMessage tone="success">Message envoyé. Nous vous répondons par email.</FormMessage>
            : <FormMessage>Le message n&apos;a pas pu partir. Réessayez, ou envoyez-le sur WhatsApp.</FormMessage>}
        </div>
      )}
      <div className="sm:col-span-2 flex flex-wrap gap-3">
        <button disabled={sending} className="btn btn-primary max-sm:flex-1">{sending ? <><Loader2 size={18} className="animate-spin" /> Envoi…</> : "Envoyer"}</button>
        <button value="whatsapp" className="btn bg-[#25D366] text-night hover:brightness-105 max-sm:flex-1"><WhatsAppIcon size={21} /> WhatsApp</button>
      </div>
    </form>
  );
}
