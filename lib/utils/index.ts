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

/** Lien WhatsApp vers un client. Un numéro gabonais saisi sans indicatif reçoit +241. */
export function getCustomerWhatsAppUrl(phone: string, message: string): string {
  let digits = phone.replace(/\D/g, "").replace(/^00/, "");
  if (!digits.startsWith("241")) digits = "241" + digits.replace(/^0/, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function slugify(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export const WHATSAPP_DEFAULT_MESSAGE = "Bonjour Odm's Shopping, je suis intéressé par vos produits.";
