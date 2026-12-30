import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  })
    .format(amount)
    // Espace fine d'Intl presque invisible à l'écran : espace insécable normale.
    .replace(/\s/g, "\u00A0") + "\u00A0FCFA";
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

export function calculateDiscount(oldPrice: number, currentPrice: number): number {
  return Math.round(((oldPrice - currentPrice) / oldPrice) * 100);
}

export function getWhatsAppUrl(message: string): string {
  return `https://wa.me/24162573748?text=${encodeURIComponent(message)}`;
}

/**
 * Message WhatsApp de commande complet : reprend toutes les options choisies
 * par le client (couleur, taille, quantité, prix unitaire, total, lien).
 */
export function getProductOrderWhatsAppUrl(opts: {
  name: string;
  brand?: string | null;
  color?: string | null;
  size?: string | null;
  quantity: number;
  unitPrice: number;
  url?: string;
}): string {
  const lines: string[] = [
    "Bonjour Odm's Shopping, je souhaite commander ce produit :",
    "",
    `🛍️ ${opts.name}`,
  ];
  if (opts.brand) lines.push(`Marque : ${opts.brand}`);
  if (opts.color) lines.push(`Couleur : ${opts.color}`);
  if (opts.size && opts.size !== "Unique") lines.push(`Taille : ${opts.size}`);
  lines.push(`Quantité : ${opts.quantity}`);
  lines.push(`Prix unitaire : ${formatPrice(opts.unitPrice)}`);
  lines.push(`Total : ${formatPrice(opts.unitPrice * opts.quantity)}`);
  if (opts.url) lines.push(`Lien : ${opts.url}`);
  return getWhatsAppUrl(lines.join("\n"));
}

/**
 * Lien WhatsApp vers un numéro client gabonais.
 * Normalise les formats courants (+241…, 0XX…, 241…) en msisdn international sans « + ».
 */
export function getClientWhatsAppUrl(phone: string, message: string): string {
  let digits = (phone || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("241")) {
    // déjà préfixé
  } else if (digits.startsWith("0")) {
    digits = "241" + digits.slice(1);
  } else if (digits.length <= 9) {
    digits = "241" + digits;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const WHATSAPP_DEFAULT_MESSAGE = "Bonjour Odm's Shopping, je suis intéressé par vos produits.";

export function slugify(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
