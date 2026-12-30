"use client";

import { WhatsAppIcon } from "@/components/icons/brands";
import Field from "@/components/ui/Field";
import { getWhatsAppUrl } from "@/lib/utils";

export default function ContactForm() {
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    window.open(getWhatsAppUrl(`Bonjour Odm's Shopping, je suis ${data.get("name")}.\nSujet : ${data.get("subject")}\n\n${data.get("message")}`), "_blank", "noopener");
  };
  return (
    <form onSubmit={send} className="card p-5 md:p-8 grid sm:grid-cols-2 gap-5">
      <Field label="Nom" required><input name="name" required autoComplete="name" className="field" /></Field>
      <Field label="Sujet" required>
        <select name="subject" className="field">{["Un article", "Ma commande", "Une livraison", "Un retour", "Autre chose"].map((s) => <option key={s}>{s}</option>)}</select>
      </Field>
      <Field label="Message" required className="sm:col-span-2"><textarea name="message" required rows={5} className="field" /></Field>
      <button className="btn bg-[#25D366] text-night hover:brightness-105 sm:col-span-2 sm:justify-self-start"><WhatsAppIcon size={21} /> Envoyer</button>
    </form>
  );
}
