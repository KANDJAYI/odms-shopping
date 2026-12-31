"use server";

import { createClient } from "./server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import type { Order, OrderReview, PaymentStatus, Product } from "@/types";
import { getProducts } from "./queries";
import { redirect } from "next/navigation";
import { slugify } from "@/lib/utils";
import { safeRedirect } from "@/lib/utils/safe-redirect";

// ─── AUTH ────────────────────────────────────────────────────────────────────

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signInWithGoogle(formData?: FormData): Promise<void> {
  const supabase = await createClient();
  // L'adresse vient de la requête : la connexion marche en local, en aperçu et en production.
  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const wanted = formData?.get("redirect");
  const next = typeof wanted === "string" && wanted ? `?next=${encodeURIComponent(safeRedirect(wanted))}` : "";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback${next}` },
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
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("is_active").eq("id", user.id).maybeSingle();
    if (profile?.is_active === false) return { error: "Ce compte est bloqué. Écrivez-nous sur WhatsApp." };
  }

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

/** Articles à noter d'une commande livrée. Vide si elle ne l'est pas, ou si le contact ne correspond pas. */
export async function getOrderReviews(orderNumber: string, contact: string): Promise<OrderReview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("order_reviews", { p_number: orderNumber, p_contact: contact || null });
  if (error) console.error("[Supabase] order_reviews", error.code, error.message);
  return (data as OrderReview[] | null) ?? [];
}

/** La base vérifie la commande : seul son client peut noter, et l'avis attend toujours une validation. */
export async function submitReview(orderNumber: string, contact: string, productId: string, rating: number, comment: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_review", { p_number: orderNumber, p_contact: contact || null, p_product: productId, p_rating: rating, p_comment: comment });
  if (!error) return {};
  // P0001 = message écrit pour le client dans la fonction SQL.
  if (error.code === "P0001") return { error: error.message };
  console.error("[Supabase] submit_review", error.code, error.message);
  return { error: "Votre avis n'a pas pu être envoyé. Réessayez." };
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

// ─── CONTACT (public) ─────────────────────────────────────────────────────────

export async function createContactMessage(formData: FormData) {
  const supabase = await createClient();
  const name = (formData.get("name") as string)?.trim();
  const message = (formData.get("message") as string)?.trim();
  if (!name || !message) return { error: "Nom et message requis" };

  const { error } = await supabase.from("contact_messages").insert({
    name,
    email: formData.get("email") || null,
    subject: formData.get("subject") || null,
    message,
  });

  if (error) return { error: error.message };
  return { success: true };
}

// ─── ADMIN — PRODUCTS ────────────────────────────────────────────────────────

/** Récupère jusqu'à 5 URLs d'images depuis le FormData (champs "images"). */
function readProductImages(formData: FormData): string[] {
  return formData.getAll("images").map((v) => String(v)).filter(Boolean).slice(0, 5);
}

interface VariantInput {
  color: string | null;
  size: string | null;
  stock_quantity: number;
  price_adjustment: number;
}

/**
 * Lit les variantes depuis le champ JSON "variants" du formulaire.
 * Ignore les lignes totalement vides (ni couleur ni taille).
 */
function readProductVariants(formData: FormData): VariantInput[] {
  const raw = formData.get("variants");
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw)) as Array<{
      color?: string; size?: string; stock_quantity?: number | string; price_adjustment?: number | string;
    }>;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((v) => ({
        color: v.color?.trim() || null,
        size: v.size?.trim() || null,
        stock_quantity: Math.max(0, Math.floor(Number(v.stock_quantity) || 0)),
        price_adjustment: Math.floor(Number(v.price_adjustment) || 0),
      }))
      .filter((v) => v.color || v.size);
  } catch {
    return [];
  }
}

type Db = Awaited<ReturnType<typeof createClient>>;

/** Client Supabase réservé aux administrateurs ; toute autre personne est refusée. */
async function adminClient(): Promise<Db> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = user
    ? await supabase.from("profiles").select("role").eq("id", user.id).single()
    : { data: null };
  if (data?.role !== "admin" && data?.role !== "super_admin") throw new Error("Action réservée aux administrateurs.");
  return supabase;
}

/** La boutique est en cache : on la régénère après chaque modification. */
function refreshStore() {
  revalidatePath("/", "layout");
}

async function uniqueSlug(supabase: Db, table: "products" | "categories" | "brands", name: string): Promise<string> {
  const base = slugify(name) || "article";
  const { data } = await supabase.from(table).select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((r: { slug: string }) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** Avec des options, le stock du produit est la somme de leurs stocks. */
function stockFor(variants: VariantInput[], formData: FormData): number {
  if (variants.length) return variants.reduce((sum, v) => sum + v.stock_quantity, 0);
  return Math.max(0, Math.floor(Number(formData.get("stock_quantity")) || 0));
}

/** Une option conservée garde son identifiant : les commandes et paniers y sont liés. */
async function syncVariants(supabase: Db, productId: string, variants: VariantInput[]): Promise<string | null> {
  const { data, error } = await supabase.from("product_variants").select("id, color, size").eq("product_id", productId);
  if (error) return error.message;
  const keyOf = (v: { color: string | null; size: string | null }) => `${v.color ?? ""}|${v.size ?? ""}`.toLowerCase();
  const existing = new Map((data ?? []).map((v) => [keyOf(v), v.id as string]));
  const kept = new Set<string>();
  for (const v of variants) {
    const id = existing.get(keyOf(v));
    const known = id && !kept.has(id) ? id : null;
    if (known) kept.add(known);
    const { error: saveError } = known
      ? await supabase.from("product_variants").update(v).eq("id", known)
      : await supabase.from("product_variants").insert({ ...v, product_id: productId });
    if (saveError) return saveError.message;
  }
  const removed = (data ?? []).map((v) => v.id as string).filter((id) => !kept.has(id));
  if (removed.length) {
    const { error: deleteError } = await supabase.from("product_variants").delete().in("id", removed);
    if (deleteError) return deleteError.message;
  }
  return null;
}

export async function adminCreateProduct(formData: FormData) {
  const supabase = await adminClient();

  const name = formData.get("name") as string;
  const slug = await uniqueSlug(supabase, "products", name);

  const images = readProductImages(formData);
  const variants = readProductVariants(formData);
  const mainImage = images[0] || (formData.get("main_image_url") as string) || null;

  const { data, error } = await supabase.from("products").insert({
    name,
    slug,
    category_id: formData.get("category_id") || null,
    brand_id: formData.get("brand_id") || null,
    short_description: formData.get("short_description"),
    description: formData.get("description"),
    current_price: Number(formData.get("current_price")),
    old_price: formData.get("old_price") ? Number(formData.get("old_price")) : null,
    stock_quantity: stockFor(variants, formData),
    sku: formData.get("sku") || null,
    main_image_url: mainImage,
    video_url: formData.get("video_url") || null,
    is_featured: formData.get("is_featured") === "true",
    is_new: formData.get("is_new") === "true",
    is_promo: formData.get("is_promo") === "true",
    status: formData.get("status") ?? "active",
    seo_title: formData.get("seo_title") || null,
    seo_description: formData.get("seo_description") || null,
  }).select().single();

  if (error) return { error: error.message };

  if (images.length) {
    await supabase.from("product_images").insert(
      images.map((url, i) => ({ product_id: data.id, image_url: url, sort_order: i, alt_text: name })),
    );
  }

  if (variants.length) {
    await supabase.from("product_variants").insert(
      variants.map((v) => ({ ...v, product_id: data.id })),
    );
  }

  revalidatePath("/admin/produits");
  refreshStore();
  return { success: true, product: data };
}

export async function adminUpdateProduct(id: string, formData: FormData) {
  const supabase = await adminClient();

  const images = readProductImages(formData);
  const variants = readProductVariants(formData);
  const mainImage = images[0] || (formData.get("main_image_url") as string) || null;

  const { error } = await supabase.from("products").update({
    name: formData.get("name"),
    category_id: formData.get("category_id") || null,
    brand_id: formData.get("brand_id") || null,
    short_description: formData.get("short_description"),
    description: formData.get("description"),
    current_price: Number(formData.get("current_price")),
    old_price: formData.get("old_price") ? Number(formData.get("old_price")) : null,
    stock_quantity: stockFor(variants, formData),
    sku: formData.get("sku") || null,
    main_image_url: mainImage,
    video_url: formData.get("video_url") || null,
    is_featured: formData.get("is_featured") === "true",
    is_new: formData.get("is_new") === "true",
    is_promo: formData.get("is_promo") === "true",
    status: formData.get("status") ?? "active",
    seo_title: formData.get("seo_title") || null,
    seo_description: formData.get("seo_description") || null,
    updated_at: new Date().toISOString(),
  }).eq("id", id);

  if (error) return { error: error.message };

  // Resynchronise la galerie : on remplace l'ensemble des photos
  await supabase.from("product_images").delete().eq("product_id", id);
  if (images.length) {
    await supabase.from("product_images").insert(
      images.map((url, i) => ({ product_id: id, image_url: url, sort_order: i, alt_text: formData.get("name") })),
    );
  }

  const variantError = await syncVariants(supabase, id, variants);
  if (variantError) return { error: variantError };

  revalidatePath("/admin/produits");
  refreshStore();
  revalidatePath(`/admin/produits/${id}/modifier`);
  return { success: true };
}

export async function adminDeleteProduct(id: string) {
  const supabase = await adminClient();
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/produits");
  refreshStore();
  return { success: true };
}

export async function adminToggleProductStatus(id: string, status: string) {
  const supabase = await adminClient();
  const { error } = await supabase.from("products")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/produits");
  refreshStore();
  return { success: true };
}

// ─── ADMIN — CATEGORIES ───────────────────────────────────────────────────────

export async function adminCreateCategory(formData: FormData) {
  const supabase = await adminClient();
  const name = formData.get("name") as string;
  const slug = await uniqueSlug(supabase, "categories", name);

  const { error } = await supabase.from("categories").insert({
    name,
    slug,
    description: formData.get("description") || null,
    image_url: formData.get("image_url") || null,
    parent_id: formData.get("parent_id") || null,
    is_active: formData.get("is_active") !== "false",
    sort_order: Number(formData.get("sort_order") ?? 0),
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/categories");
  refreshStore();
  return { success: true };
}

export async function adminUpdateCategory(id: string, formData: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("categories").update({
    name: formData.get("name"),
    description: formData.get("description") || null,
    image_url: formData.get("image_url") || null,
    parent_id: formData.get("parent_id") || null,
    is_active: formData.get("is_active") !== "false",
    sort_order: Number(formData.get("sort_order") ?? 0),
    updated_at: new Date().toISOString(),
  }).eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/admin/categories");
  refreshStore();
  return { success: true };
}

export async function adminToggleCategoryActive(id: string, is_active: boolean) {
  const supabase = await adminClient();
  const { error } = await supabase.from("categories")
    .update({ is_active, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/categories");
  refreshStore();
  return { success: true };
}

export async function adminDeleteCategory(id: string) {
  const supabase = await adminClient();

  // Empêche la suppression d'une catégorie contenant des produits ou des sous-catégories.
  const [{ count: productCount }, { count: childCount }] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id),
    supabase.from("categories").select("id", { count: "exact", head: true }).eq("parent_id", id),
  ]);

  if ((productCount ?? 0) > 0)
    return { error: `elle contient encore ${productCount} produit(s).` };
  if ((childCount ?? 0) > 0)
    return { error: `elle contient encore ${childCount} sous-catégorie(s).` };

  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/categories");
  refreshStore();
  return { success: true };
}

/** Enregistre l'ordre d'affichage : la position dans la liste devient le rang. */
export async function adminReorderCategories(ids: string[]): Promise<{ error?: string }> {
  const supabase = await adminClient();
  const results = await Promise.all(ids.map((id, i) => supabase.from("categories").update({ sort_order: i + 1 }).eq("id", id)));
  const failed = results.find((r) => r.error);
  revalidatePath("/admin/categories");
  refreshStore();
  return failed?.error ? { error: failed.error.message } : {};
}

// ─── ADMIN — BRANDS ──────────────────────────────────────────────────────────

export async function adminCreateBrand(formData: FormData) {
  const supabase = await adminClient();
  const name = formData.get("name") as string;
  const slug = await uniqueSlug(supabase, "brands", name);

  const { error } = await supabase.from("brands").insert({
    name,
    slug,
    logo_url: formData.get("logo_url") || null,
    description: formData.get("description") || null,
    is_active: formData.get("is_active") !== "false",
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/marques");
  refreshStore();
  return { success: true };
}

export async function adminUpdateBrand(id: string, formData: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("brands").update({
    name: formData.get("name"),
    logo_url: formData.get("logo_url") || null,
    description: formData.get("description") || null,
    is_active: formData.get("is_active") !== "false",
    updated_at: new Date().toISOString(),
  }).eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/admin/marques");
  refreshStore();
  return { success: true };
}

export async function adminToggleBrandActive(id: string, is_active: boolean) {
  const supabase = await adminClient();
  const { error } = await supabase.from("brands")
    .update({ is_active, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/marques");
  refreshStore();
  return { success: true };
}

export async function adminDeleteBrand(id: string) {
  const supabase = await adminClient();

  // Empêche la suppression d'une marque rattachée à des produits (évite l'orphelinage silencieux).
  const { count } = await supabase
    .from("products").select("id", { count: "exact", head: true }).eq("brand_id", id);
  if ((count ?? 0) > 0)
    return { error: `elle contient encore ${count} produit(s).` };

  const { error } = await supabase.from("brands").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/marques");
  refreshStore();
  return { success: true };
}

// ─── ADMIN — ORDERS ───────────────────────────────────────────────────────────

export async function adminUpdateOrderStatus(id: string, status: string) {
  if (!(status in STATUS_MESSAGES)) return { error: "Statut inconnu." };
  const supabase = await adminClient();

  const { error } = await supabase.from("orders").update({
    order_status: status,
    updated_at: new Date().toISOString(),
  }).eq("id", id);

  if (error) return { error: error.message };

  // Ajouter un événement de tracking
  await supabase.from("order_tracking").insert({
    order_id: id,
    status,
    message: STATUS_MESSAGES[status],
  });

  revalidatePath("/admin/commandes");
  revalidatePath(`/admin/commandes/${id}`);
  revalidatePath("/admin/livraisons");
  return { success: true };
}

export async function adminUpdatePaymentStatus(id: string, status: string) {
  const supabase = await adminClient();
  const { error } = await supabase.from("orders").update({
    payment_status: status,
    updated_at: new Date().toISOString(),
  }).eq("id", id);

  if (error) return { error: error.message };

  // Synchronise la ligne de paiement liée si elle existe
  const { error: failed } = await supabase.from("payments")
    .update({ status, ...(status === "paid" ? { paid_at: new Date().toISOString() } : status !== "refunded" && { paid_at: null }) })
    .eq("order_id", id);
  if (failed) return { error: failed.message };

  revalidatePath("/admin/commandes");
  revalidatePath(`/admin/commandes/${id}`);
  revalidatePath("/admin/paiements");
  return { success: true };
}

export async function adminUpdateOrderNote(id: string, note: string) {
  const supabase = await adminClient();
  const { error } = await supabase.from("orders").update({
    admin_note: note || null,
    updated_at: new Date().toISOString(),
  }).eq("id", id);

  if (error) return { error: error.message };
  revalidatePath(`/admin/commandes/${id}`);
  return { success: true };
}

const STATUS_MESSAGES: Record<string, string> = {
  pending: "Votre commande est en attente de confirmation.",
  confirmed: "Votre commande a été confirmée.",
  preparing: "Votre commande est en cours de préparation.",
  shipped: "Votre commande a été expédiée.",
  out_for_delivery: "Votre livreur est en route.",
  delivered: "Votre commande a été livrée avec succès.",
  cancelled: "Votre commande a été annulée.",
  returned: "Votre commande a été retournée.",
};

// ─── ADMIN — LIVREURS ────────────────────────────────────────────────────────

type Outcome = { error?: string };
/** Table ou colonne absente : la migration 004 n'a pas encore été exécutée. */
const courierError = (error: { code?: string; message: string } | null): Outcome =>
  !error ? {} : { error: ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "") ? "le suivi des livreurs n'est pas encore activé dans la base." : error.message };

export async function adminSaveCourier(input: { id?: string; name: string; phone: string; vehicle: string }): Promise<Outcome> {
  const supabase = await adminClient();
  const values = { name: input.name.trim().slice(0, 80), phone: input.phone.trim().slice(0, 30), vehicle: input.vehicle };
  if (values.name.length < 2) return { error: "indiquez son nom." };
  if (values.phone.replace(/\D/g, "").length < 8) return { error: "le numéro de téléphone est trop court." };
  if (!["moto", "voiture", "velo", "pied"].includes(values.vehicle)) return { error: "moyen de transport inconnu." };
  const { error } = input.id
    ? await supabase.from("delivery_agents").update(values).eq("id", input.id)
    : await supabase.from("delivery_agents").insert(values);
  revalidatePath("/admin/livraisons");
  return courierError(error);
}

/** Un livreur désactivé n'ouvre plus sa page et disparaît de la carte. */
export async function adminSetCourierActive(id: string, is_active: boolean): Promise<Outcome> {
  const supabase = await adminClient();
  const { error } = await supabase.from("delivery_agents")
    .update({ is_active, ...(is_active ? {} : { online: false, latitude: null, longitude: null }) }).eq("id", id);
  revalidatePath("/admin/livraisons");
  return courierError(error);
}

/** L'ancien lien cesse aussitôt de fonctionner. */
export async function adminRenewCourierLink(id: string): Promise<Outcome> {
  const supabase = await adminClient();
  const token = (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "");
  const { error } = await supabase.from("delivery_agents").update({ token, online: false, latitude: null, longitude: null }).eq("id", id);
  revalidatePath("/admin/livraisons");
  return courierError(error);
}

export async function adminDeleteCourier(id: string): Promise<Outcome> {
  const supabase = await adminClient();
  const { error } = await supabase.from("delivery_agents").delete().eq("id", id);
  revalidatePath("/admin/livraisons");
  return courierError(error);
}

/** Confie des commandes à un livreur ; null les lui retire. */
export async function adminAssignOrders(orderIds: string[], courierId: string | null): Promise<Outcome> {
  if (!orderIds.length) return {};
  const supabase = await adminClient();
  const { error } = await supabase.from("orders")
    .update({ delivery_agent_id: courierId, delivery_issue: null, updated_at: new Date().toISOString() }).in("id", orderIds.slice(0, 200));
  revalidatePath("/admin/livraisons");
  return courierError(error);
}

export async function adminSetOrderPosition(id: string, latitude: number, longitude: number): Promise<Outcome> {
  if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) return { error: "position invalide." };
  const supabase = await adminClient();
  const { error } = await supabase.from("orders")
    .update({ delivery_latitude: latitude, delivery_longitude: longitude, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/admin/livraisons");
  return error ? { error: error.message } : {};
}

// ─── ADMIN — SETTINGS ────────────────────────────────────────────────────────

export async function adminUpdateSettings(formData: FormData) {
  const supabase = await adminClient();

  const keys = [
    "shop_name", "shop_email", "shop_phone", "shop_whatsapp",
    "shop_address", "shop_city", "delivery_fee", "free_delivery_threshold",
    "facebook_url", "tiktok_url", "instagram_url",
  ];

  const rows: { key: string; value: string | number; updated_at: string }[] = [];
  for (const key of keys) {
    const raw = formData.get(key);
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    const isAmount = key === "delivery_fee" || key === "free_delivery_threshold";
    if (isAmount && !/^\d+$/.test(value)) return { error: "Les montants de livraison doivent être des nombres entiers." };
    rows.push({ key, value: isAmount ? Number(value) : value, updated_at: new Date().toISOString() });
  }
  const { error } = await supabase.from("settings").upsert(rows, { onConflict: "key" });
  if (error) return { error: error.message };

  refreshStore();
  revalidatePath("/admin/parametres");
  return { success: true };
}

/** Objectif de ventes par jour, affiché au tableau de bord. 0 le retire. */
export async function adminSetDailyGoal(amount: number): Promise<{ error?: string }> {
  if (!Number.isInteger(amount) || amount < 0 || amount > 1_000_000_000) return { error: "Indiquez un montant entier en FCFA." };
  const supabase = await adminClient();
  const { error } = await supabase.from("settings")
    .upsert({ key: "daily_sales_goal", value: amount, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) return { error: error.message };
  revalidatePath("/admin/dashboard");
  return {};
}

// ─── ADMIN — REVIEWS ──────────────────────────────────────────────────────────

export async function adminUpdateReviewApproval(id: string, is_approved: boolean): Promise<Outcome> {
  const supabase = await adminClient();
  const { error } = await supabase.from("reviews").update({ is_approved }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  return {};
}

export async function adminDeleteReview(id: string): Promise<Outcome> {
  const supabase = await adminClient();
  const { error } = await supabase.from("reviews").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  return {};
}

// ─── ADMIN — PAYMENTS (table) ─────────────────────────────────────────────────

/** Change le statut ou la référence de paiements, et garde les commandes liées d'accord. */
export async function adminSavePayments(ids: string[], change: { status?: PaymentStatus; reference?: string }): Promise<Outcome> {
  if (!ids.length) return {};
  if (ids.length > 200) return { error: "200 paiements au plus à la fois." };
  const supabase = await adminClient(), { status, reference } = change;
  if (status && !["pending", "paid", "failed", "refunded", "cash_on_delivery"].includes(status)) return { error: "statut inconnu." };
  const { data, error } = await supabase.from("payments").update({
    ...(status && { status }),
    // Un remboursement garde la date où l'argent était arrivé.
    ...(status && status !== "paid" && status !== "refunded" && { paid_at: null }),
    ...(reference !== undefined && { reference: reference.trim().slice(0, 80) || null }),
  }).in("id", ids).select("order_id");
  if (error) return { error: error.message };

  if (status) {
    const orders = (data ?? []).flatMap((p: { order_id: string | null }) => p.order_id ?? []);
    const [dated, linked] = await Promise.all([
      status === "paid" ? supabase.from("payments").update({ paid_at: new Date().toISOString() }).in("id", ids).is("paid_at", null) : { error: null },
      orders.length ? supabase.from("orders").update({ payment_status: status, updated_at: new Date().toISOString() }).in("id", orders) : { error: null },
    ]);
    if (dated.error ?? linked.error) return { error: "le paiement est enregistré, mais pas la commande. Réessayez." };
  }
  revalidatePath("/admin", "layout");
  return {};
}

// ─── ADMIN — STOCK ────────────────────────────────────────────────────────────

export async function adminUpdateStock(id: string, stock_quantity: number) {
  const supabase = await adminClient();
  const qty = Math.max(0, Math.floor(stock_quantity));

  // On ne touche au statut que pour la transition stock ↔ rupture :
  // un produit en brouillon ou masqué ne doit pas être publié par un simple réassort.
  const { data: current } = await supabase
    .from("products").select("status").eq("id", id).single();

  let status = current?.status as string | undefined;
  if (qty === 0) status = "out_of_stock";
  else if (status === "out_of_stock") status = "active";

  const { error } = await supabase.from("products")
    .update({
      stock_quantity: qty,
      ...(status ? { status } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/admin/stocks");
  revalidatePath("/admin/produits");
  refreshStore();
  return { success: true };
}

// ─── ADMIN — USERS (rôles) ────────────────────────────────────────────────────

export async function adminUpdateUserRole(id: string, role: string) {
  const supabase = await adminClient();
  const { error } = await supabase.from("profiles")
    .update({ role, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/utilisateurs");
  revalidatePath("/admin/clients");
  return { success: true };
}

export async function adminToggleUserActive(id: string, is_active: boolean) {
  const supabase = await adminClient();
  const { error } = await supabase.from("profiles")
    .update({ is_active, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/utilisateurs");
  revalidatePath("/admin/clients");
  return { success: true };
}

// ─── ADMIN — MESSAGES ─────────────────────────────────────────────────────────

export async function adminMarkMessageRead(id: string, is_read: boolean): Promise<Outcome> {
  const supabase = await adminClient();
  const { error } = await supabase.from("contact_messages").update({ is_read }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  return {};
}

export async function adminDeleteMessage(id: string): Promise<Outcome> {
  const supabase = await adminClient();
  const { error } = await supabase.from("contact_messages").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  return {};
}

// ─── ADMIN — IA (génération fiche produit via OpenAI) ─────────────────────────

export interface GeneratedProductInfo {
  name: string;
  short_description: string;
  description: string;
  seo_title: string;
  seo_description: string;
}

/**
 * Analyse une photo de produit avec l'API Vision d'OpenAI et génère
 * automatiquement le nom, les descriptions et les champs SEO en français.
 */
export async function generateProductInfo(
  imageUrl: string,
): Promise<{ data?: GeneratedProductInfo; error?: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { error: "Clé OpenAI manquante : ajoutez OPENAI_API_KEY dans les variables du site." };
  if (!imageUrl) return { error: "Aucune image à analyser." };
  // Chaque analyse est facturée : réservée aux administrateurs.
  await adminClient();

  const prompt = `Analyse cette photo de produit destinée à la boutique en ligne Odm's Shopping (Gabon, prix en FCFA).
À partir de ce que tu vois (type de produit, marque visible, couleur, matière, style), génère une fiche produit commerciale en français pour le marché gabonais.

Réponds STRICTEMENT en JSON (sans markdown) avec ces clés :
- "name": nom court et précis du produit (max 60 caractères), inclut la marque uniquement si elle est clairement visible.
- "short_description": accroche d'une seule phrase (max 120 caractères).
- "description": description détaillée et vendeuse (3 à 5 phrases) mettant en avant caractéristiques et bénéfices.
- "seo_title": titre SEO au format « {Produit} au Gabon | Odm's Shopping » (max 60 caractères).
- "seo_description": meta description SEO (max 155 caractères) incitant à l'achat, mentionnant livraison rapide partout au Gabon et paiement à la livraison.

N'invente jamais une marque dont tu n'es pas sûr.`;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        max_tokens: 800,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Tu es un expert e-commerce qui rédige des fiches produits en français, commerciales, claires et optimisées SEO pour Odm's Shopping, une boutique en ligne au Gabon.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: imageUrl } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("generateProductInfo OpenAI:", res.status, body);
      return { error: `OpenAI a renvoyé une erreur (${res.status}). Vérifiez votre clé et votre crédit.` };
    }

    const json = await res.json();
    const content: string | undefined = json?.choices?.[0]?.message?.content;
    if (!content) return { error: "Réponse vide de l'IA." };

    const parsed = JSON.parse(content) as Partial<GeneratedProductInfo>;
    return {
      data: {
        name: parsed.name ?? "",
        short_description: parsed.short_description ?? "",
        description: parsed.description ?? "",
        seo_title: parsed.seo_title ?? "",
        seo_description: parsed.seo_description ?? "",
      },
    };
  } catch (e) {
    console.error("generateProductInfo:", e);
    return { error: "Impossible d'analyser l'image pour le moment." };
  }
}
