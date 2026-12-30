"use client";

import { useState, useTransition } from "react";
import Field from "@/components/ui/Field";
import { adminUpdateSettings } from "@/lib/supabase/admin-actions";

const SECTIONS = [
  { title: "Livraison", note: "Appliqué immédiatement au panier et aux commandes.", fields: [["delivery_fee", "Frais de livraison (FCFA)", "number"], ["free_delivery_threshold", "Livraison offerte dès (FCFA)", "number"]] },
  { title: "Boutique", fields: [["shop_name", "Nom", "text"], ["shop_email", "Email", "email"], ["shop_phone", "Téléphone", "tel"], ["shop_whatsapp", "WhatsApp", "tel"], ["shop_city", "Ville", "text"], ["shop_country", "Pays", "text"]] },
  { title: "Réseaux sociaux", fields: [["facebook_url", "Facebook", "url"], ["tiktok_url", "TikTok", "url"], ["instagram_url", "Instagram", "url"]] },
];

export default function SettingsForm({ values }: { values: Record<string, string> }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ error?: string } | null>(null);
  return (
    <form className="max-w-3xl space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
      setResult(null);
      start(async () => setResult(await adminUpdateSettings(data).catch(() => ({ error: "Connexion interrompue. Réessayez." }))));
    }}>
      {SECTIONS.map((s) => (
        <section key={s.title} className="card p-5 md:p-6">
          <h2 className="font-bold text-lg tracking-tight">{s.title}</h2>
          {s.note && <p className="text-text-secondary">{s.note}</p>}
          <div className="grid sm:grid-cols-2 gap-5 mt-4">
            {s.fields.map(([key, label, type]) => (
              <Field key={key} label={label} required={type === "number"}><input name={key} type={type} required={type === "number"} min={type === "number" ? 0 : undefined} defaultValue={values[key] ?? ""} className="field" /></Field>
            ))}
          </div>
        </section>
      ))}
      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn btn-primary">{pending ? "Enregistrement…" : "Enregistrer"}</button>
        {result && <p role="status" className={result.error ? "text-red" : "text-green-deep font-medium"}>{result.error ?? "Paramètres enregistrés"}</p>}
      </div>
    </form>
  );
}
