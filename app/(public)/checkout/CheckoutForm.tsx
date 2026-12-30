"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Loader2, Package } from "lucide-react";
import CartTotals, { useCartTotals } from "@/components/cart/CartTotals";
import { syncCart, useCartSync } from "@/components/cart/useCartSync";
import Field from "@/components/ui/Field";
import { PaymentLogo } from "@/components/ui/PaymentLogos";
import { createOrder, getCheckoutPrefill } from "@/lib/supabase/actions";
import { rememberOrder } from "@/lib/order-memory";
import { cn, formatPrice } from "@/lib/utils";
import { unitPrice, useCartStore } from "@/stores/cart";

const CITIES = ["Libreville", "Akanda", "Owendo", "Port-Gentil", "Franceville", "Oyem", "Moanda", "Mouila", "Lambaréné", "Tchibanga", "Koulamoutou", "Makokou"];
const METHODS = [
  { id: "cash_on_delivery", text: "Vous payez en espèces quand vous recevez votre commande." },
  { id: "airtel_money", text: "Nous vous contactons pour le paiement après confirmation." },
  { id: "moov_money", text: "Nous vous contactons pour le paiement après confirmation." },
];
const EMPTY = { name: "", phone: "", email: "", city: "Libreville", district: "", details: "", landmark: "", note: "", method: "cash_on_delivery", payPhone: "" };
type Form = typeof EMPTY;

const digits = (v: string) => v.replace(/\D/g, "");
/** « 062 57 37 48 », « 62573748 » ou « +241… » deviennent tous +24162573748. */
const toGabon = (v: string) => `+241${digits(v).replace(/^(00)?241/, "").replace(/^0/, "")}`;

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().length < 2) e.name = "Indiquez votre nom complet.";
  if (toGabon(f.phone).length !== 12) e.phone = "Ce numéro doit comporter 8 chiffres, par exemple 62 57 37 48.";
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Cette adresse email semble incomplète.";
  if (f.city.trim().length < 2) e.city = "Indiquez votre ville.";
  if (f.district.trim().length < 2) e.district = "Indiquez votre quartier.";
  if (f.details.trim().length < 5) e.details = "Précisez un peu plus pour que le livreur vous trouve.";
  if (f.method !== "cash_on_delivery" && toGabon(f.payPhone).length !== 12) e.payPhone = "Indiquez le numéro qui servira au paiement (8 chiffres).";
  return e;
}

export default function CheckoutForm() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const { total } = useCartTotals();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const placed = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  useCartSync();

  // Lu dans le store et non dans le rendu : au rechargement, le premier rendu ne connaît pas encore le panier.
  useEffect(() => {
    if (!placed.current && useCartStore.getState().items.length === 0) router.replace("/panier");
  }, [items.length, router]);

  useEffect(() => {
    getCheckoutPrefill().then((known) => {
      if (!known) return;
      setForm((f) => {
        const next = { ...f };
        for (const [key, value] of Object.entries(known) as [keyof typeof known, string][])
          if (value && (f[key] === EMPTY[key])) next[key] = value;
        return next;
      });
    }).catch(() => {});
  }, []);

  const bind = (key: keyof Form) => ({
    name: key, value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
    },
    className: "field",
  });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const found = validate(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return; }

    setSending(true);
    setFailure(null);
    const phone = toGabon(form.phone);
    const result = await createOrder({
      customer: { name: form.name.trim(), phone, email: form.email.trim(), note: form.note.trim() },
      address: { city: form.city.trim(), district: form.district.trim(), details: form.details.trim(), landmark: form.landmark.trim() },
      payment: { method: form.method, phone: form.method === "cash_on_delivery" ? "" : toGabon(form.payPhone), expected_total: total },
      items: items.map((i) => ({ product_id: i.product.id, variant_id: i.variant?.id ?? null, quantity: i.quantity })),
    }).catch(() => ({ error: "Connexion interrompue. Vérifiez votre réseau avant de réessayer." }));

    if ("error" in result && result.error) {
      setFailure(result.error);
      setSending(false);
      void syncCart();
      return;
    }
    const { order_number } = result as { order_number: string };
    placed.current = true;
    rememberOrder(order_number, phone);
    router.replace(`/validation-commande?order=${order_number}`);
    clearCart();
  };

  if (items.length === 0)
    return <div className="grid place-items-center min-h-[60vh]"><Loader2 className="animate-spin text-green" size={32} aria-label="Chargement" /></div>;

  const submitButton = (className?: string) => (
    <button type="submit" form="commande" disabled={sending} className={cn("btn btn-primary", className)}>
      {sending ? <><Loader2 size={18} className="animate-spin" /> Envoi…</> : "Confirmer la commande"}
    </button>
  );
  const section = "card p-5 md:p-8";
  const heading = "text-xl md:text-2xl font-bold tracking-tight mb-5 md:mb-6";

  return (
    <div className="wrap pt-6 md:pt-10 pb-10 md:pb-20">
      <Link href="/panier" className="inline-flex items-center gap-1 py-2 text-text-secondary hover:text-ink"><ChevronLeft size={17} /> Panier</Link>
      <h1 className="title mt-1 mb-6 md:mb-9">Finaliser la commande</h1>
      <div className="grid lg:grid-cols-[1fr_23rem] gap-6 lg:gap-12 items-start">
        <form id="commande" ref={formRef} onSubmit={submit} noValidate className="space-y-5">
          <section className={section} aria-labelledby="s-client">
            <h2 id="s-client" className={heading}>Vos coordonnées</h2>
            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="Nom complet" required error={errors.name} className="sm:col-span-2"><input {...bind("name")} autoComplete="name" /></Field>
              <Field label="Numéro WhatsApp" required error={errors.phone} hint="Nous confirmons la commande à ce numéro."><input {...bind("phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder="62 57 37 48" /></Field>
              <Field label="Email" error={errors.email}><input {...bind("email")} type="email" autoComplete="email" /></Field>
            </div>
          </section>

          <section className={section} aria-labelledby="s-adresse">
            <h2 id="s-adresse" className={heading}>Livraison</h2>
            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="Ville" required error={errors.city}><input {...bind("city")} list="villes" autoComplete="address-level2" /></Field>
              <Field label="Quartier" required error={errors.district}><input {...bind("district")} placeholder="Lalala, PK8, Nzeng-Ayong…" /></Field>
              <Field label="Adresse" required error={errors.details} className="sm:col-span-2"><textarea {...bind("details")} rows={2} autoComplete="street-address" placeholder="Rue, immeuble, étage" /></Field>
              <Field label="Repère" className="sm:col-span-2"><input {...bind("landmark")} placeholder="En face de la pharmacie…" /></Field>
              <Field label="Message pour nous" className="sm:col-span-2"><input {...bind("note")} /></Field>
            </div>
            <datalist id="villes">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
          </section>

          <fieldset className={section}>
            <legend className="float-left w-full"><h2 className={heading}>Paiement</h2></legend>
            <div className="clear-both grid gap-3">
              {METHODS.map((m) => (
                <label key={m.id} className="flex items-center gap-4 rounded-2xl border border-slate-300 p-4 cursor-pointer transition-colors hover:border-ink has-checked:border-green has-checked:bg-green-light/10 has-focus-visible:outline-2 has-focus-visible:outline-green">
                  <input type="radio" name="method" value={m.id} checked={form.method === m.id} onChange={() => setForm((f) => ({ ...f, method: m.id }))} className="w-5 h-5 shrink-0 accent-green-deep" />
                  <PaymentLogo method={m.id} className="w-32 shrink-0" />
                  <span className="text-[15px] text-text-secondary leading-snug max-sm:hidden">{m.text}</span>
                </label>
              ))}
              {form.method !== "cash_on_delivery" && (
                <Field label="Numéro qui servira au paiement" required error={errors.payPhone} hint="Rien n'est débité maintenant. Nous vous contactons d'abord." className="pt-2 max-w-sm"><input {...bind("payPhone")} type="tel" inputMode="tel" /></Field>
              )}
            </div>
          </fieldset>
          {failure && <p role="alert" className="rounded-2xl bg-red-50 border border-red-200 text-red-800 px-5 py-4">{failure}</p>}
        </form>

        <aside className="card p-6 lg:sticky lg:top-24" aria-label="Votre commande">
          <h2 className="text-lg font-bold tracking-tight mb-4">Votre commande</h2>
          <ul className="space-y-3 mb-5 max-h-72 overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <span className="relative w-14 h-16 shrink-0 rounded-lg overflow-hidden bg-slate-100 grid place-items-center">
                  {item.product.main_image_url ? <Image src={item.product.main_image_url} alt="" fill sizes="56px" className="object-cover" /> : <Package size={18} className="text-slate-400" />}
                </span>
                <span className="flex-1 min-w-0 text-[15px] leading-snug">
                  <span className="line-clamp-1 font-medium">{item.product.name}</span>
                  <span className="text-sm text-text-secondary">{[item.variant?.color, item.variant?.size !== "Unique" && item.variant?.size, `${item.quantity} ×`].filter(Boolean).join(", ")} {formatPrice(unitPrice(item))}</span>
                </span>
              </li>
            ))}
          </ul>
          <CartTotals />
          {submitButton("w-full mt-6 max-lg:hidden")}
          <p className="mt-4 text-sm text-text-secondary">En confirmant, vous acceptez nos <Link href="/conditions" className="underline underline-offset-2">conditions</Link>.</p>
        </aside>
      </div>

      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center gap-4">
        <p className="leading-tight"><span className="block text-sm text-text-secondary">Total</span><span className="font-bold text-lg tracking-tight tabular-nums whitespace-nowrap">{formatPrice(total)}</span></p>
        {submitButton("flex-1 px-3!")}
      </div>
    </div>
  );
}
