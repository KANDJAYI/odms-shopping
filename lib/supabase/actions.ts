"use server";

import { createClient } from "./server";
import { revalidatePath } from "next/cache";
import type { Order, Product } from "@/types";
import { getProducts } from "./queries";
import { redirect } from "next/navigation";

// ─── AUTH ────────────────────────────────────────────────────────────────────

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signInWithGoogle(): Promise<void> {
  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl}/auth/callback` },
  });
  redirect(error || !data.url ? "/connexion?error=google" : data.url);
}

// ─── PROFILE ─────────────────────────────────────────────────────────────────

export async function updateProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Non connecté" };

  const updates = {
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    phone: formData.get("phone") as string,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from("profiles").update(updates).eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/compte");
  return { success: true };
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const password = formData.get("password") as string;

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { success: true };
}

// ─── ADDRESSES ───────────────────────────────────────────────────────────────

export async function createAddress(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Non connecté" };

  const is_default = formData.get("is_default") === "true";

  if (is_default) {
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
  }

  const { error } = await supabase.from("addresses").insert({
    user_id: user.id,
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    city: formData.get("city"),
    district: formData.get("district"),
    address_details: formData.get("address_details"),
    landmark: formData.get("landmark"),
    is_default,
  });

  if (error) return { error: error.message };
  revalidatePath("/compte/adresses");
  return { success: true };
}

export async function updateAddress(id: string, formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Non connecté" };

  const is_default = formData.get("is_default") === "true";
  if (is_default) {
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
  }

  const { error } = await supabase.from("addresses").update({
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    city: formData.get("city"),
    district: formData.get("district"),
    address_details: formData.get("address_details"),
    landmark: formData.get("landmark"),
    is_default,
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("user_id", user.id);

  if (error) return { error: error.message };
  revalidatePath("/compte/adresses");
  return { success: true };
}

export async function deleteAddress(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Non connecté" };

  const { error } = await supabase.from("addresses").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/compte/adresses");
  return { success: true };
}

// ─── WISHLIST ────────────────────────────────────────────────────────────────

export async function setWishlisted(productId: string, wanted: boolean): Promise<{ error?: "auth" | "failed" }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "auth" };

  const { error } = wanted
    ? await supabase.from("wishlist_items").upsert(
        { user_id: user.id, product_id: productId },
        { onConflict: "user_id,product_id", ignoreDuplicates: true }
      )
    : await supabase.from("wishlist_items").delete().eq("user_id", user.id).eq("product_id", productId);

  if (error) return { error: "failed" };
  revalidatePath("/compte/favoris");
  return {};
}

// ─── ORDERS ──────────────────────────────────────────────────────────────────

/** Prix et stocks à jour des articles du panier (ce qui manque n'est plus en vente). */
export async function refreshCartProducts(ids: string[]): Promise<Product[] | null> {
  const unique = [...new Set(ids)].slice(0, 50);
  if (unique.length === 0) return [];
  const products = await getProducts({ ids: unique });
  return products.length > 0 ? products : null;
}

export interface CheckoutInput {
  customer: { name: string; phone: string; email: string; note: string };
  address: { city: string; district: string; details: string; landmark: string };
  payment: { method: string; phone: string; expected_total: number };
  items: { product_id: string; variant_id: string | null; quantity: number }[];
}

/** Prix, livraison et stock sont calculés par la fonction SQL create_order, jamais ici. */
export async function createOrder(
  input: CheckoutInput
): Promise<{ order_number: string; error?: undefined } | { error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_order", {
    p_customer: input.customer,
    p_address: input.address,
    p_payment: input.payment,
    p_items: input.items,
  });

  if (error) {
    // P0001 = message écrit pour le client dans la fonction SQL.
    if (error.code === "P0001") return { error: error.message };
    console.error("[Supabase] create_order", error.code, error.message);
    return { error: "La commande n'a pas pu être enregistrée. Réessayez ou commandez sur WhatsApp." };
  }
  return { order_number: (data as { order_number: string }).order_number };
}

export async function trackOrder(orderNumber: string, contact?: string): Promise<{ order: Order | null; error?: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("track_order", { p_number: orderNumber, p_contact: contact ?? null });
  if (error) {
    console.error("[Supabase] track_order", error.code, error.message);
    return { order: null, error: true };
  }
  return { order: data as Order | null };
}

/** Coordonnées déjà connues d'un client connecté, pour préremplir la commande. */
export async function getCheckoutPrefill() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: address }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name, phone, email").eq("id", user.id).maybeSingle(),
    supabase.from("addresses").select("*").eq("user_id", user.id).order("is_default", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return {
    name: address?.full_name || [profile?.first_name, profile?.last_name].filter(Boolean).join(" "),
    phone: address?.phone || profile?.phone || "",
    email: profile?.email ?? "",
    city: address?.city ?? "",
    district: address?.district ?? "",
    details: address?.address_details ?? "",
    landmark: address?.landmark ?? "",
  };
}
