"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "./server";
import { slugify } from "@/lib/utils";

type Result = { error?: string };

const optionalText = z.string().trim().max(5000).transform((v) => v || null);

const productSchema = z.object({
  name: z.string().trim().min(2, "Le nom est trop court.").max(200),
  category_id: z.string().transform((v) => v || null),
  brand_id: z.string().transform((v) => v || null),
  short_description: optionalText,
  description: optionalText,
  current_price: z.number({ error: "Indiquez un prix valide." }).min(0, "Le prix doit être positif."),
  old_price: z.number().min(0).nullable(),
  stock_quantity: z.number().int().min(0, "Le stock doit être positif."),
  sku: optionalText,
  status: z.enum(["active", "draft", "out_of_stock", "hidden"]),
  is_featured: z.boolean(),
  is_new: z.boolean(),
  is_promo: z.boolean(),
  seo_title: optionalText,
  seo_description: optionalText,
  images: z.array(z.string().url()).max(10),
  variants: z.array(z.object({
    id: z.string().uuid().nullable(),
    color: optionalText,
    size: optionalText,
    stock_quantity: z.number().int().min(0),
    price_adjustment: z.number(),
  })).max(100),
});
export type ProductInput = z.input<typeof productSchema>;

const taxonomySchema = z.object({
  name: z.string().trim().min(2, "Le nom est trop court.").max(120),
  description: optionalText,
  image: z.string().transform((v) => v || null),
  sort_order: z.number().int(),
  is_active: z.boolean(),
});
export type TaxonomyInput = z.input<typeof taxonomySchema>;
type TaxonomyTable = "categories" | "brands";

async function adminClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return data?.role === "admin" || data?.role === "super_admin" ? supabase : null;
}
const DENIED = { error: "Action réservée aux administrateurs." };
const firstIssue = (error: z.ZodError) => ({ error: error.issues[0]?.message ?? "Formulaire invalide." });

/** Le catalogue public est en cache : on le régénère après chaque modification. */
const refreshStore = () => revalidatePath("/", "layout");

async function uniqueSlug(supabase: Awaited<ReturnType<typeof createClient>>, table: "products" | TaxonomyTable, name: string) {
  const base = slugify(name) || "article";
  const { data } = await supabase.from(table).select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((r: { slug: string }) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

// ─── Produits ────────────────────────────────────────────────────────────────

export async function adminSaveProduct(id: string | null, input: ProductInput): Promise<Result> {
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const { images, variants, ...fields } = parsed.data;
  if (fields.old_price !== null && fields.old_price <= fields.current_price)
    return { error: "L'ancien prix doit être supérieur au prix actuel." };

  const row = {
    ...fields,
    main_image_url: images[0] ?? null,
    // Avec des options, le stock du produit est la somme des options.
    stock_quantity: variants.length ? variants.reduce((sum, v) => sum + v.stock_quantity, 0) : fields.stock_quantity,
    updated_at: new Date().toISOString(),
  };

  const saved = id
    ? await supabase.from("products").update(row).eq("id", id).select("id").single()
    : await supabase.from("products").insert({ ...row, slug: await uniqueSlug(supabase, "products", fields.name) }).select("id").single();
  if (saved.error) return { error: saved.error.message };
  const productId = saved.data.id as string;

  // Options : celles conservées gardent leur identifiant (les commandes passées y sont liées).
  const { data: existing, error: readError } = await supabase.from("product_variants").select("id").eq("product_id", productId);
  if (readError) return { error: readError.message };
  const kept = new Set(variants.map((v) => v.id).filter(Boolean));
  const removed = (existing ?? []).map((v) => v.id as string).filter((v) => !kept.has(v));
  if (removed.length) {
    const { error } = await supabase.from("product_variants").delete().in("id", removed);
    if (error) return { error: error.message };
  }
  for (const { id: variantId, ...variant } of variants) {
    const { error } = variantId
      ? await supabase.from("product_variants").update(variant).eq("id", variantId).eq("product_id", productId)
      : await supabase.from("product_variants").insert({ ...variant, product_id: productId });
    if (error) return { error: error.message };
  }

  // Images : les nouvelles sont insérées avant de retirer les anciennes.
  const { data: oldImages } = await supabase.from("product_images").select("id").eq("product_id", productId);
  if (images.length) {
    const { error } = await supabase.from("product_images").insert(
      images.map((image_url, sort_order) => ({ product_id: productId, image_url, sort_order, alt_text: fields.name }))
    );
    if (error) return { error: error.message };
  }
  if (oldImages?.length) await supabase.from("product_images").delete().in("id", oldImages.map((i) => i.id));

  refreshStore();
  return {};
}

export async function adminDeleteProduct(id: string): Promise<Result> {
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return { error: error.message };
  refreshStore();
  return {};
}

// ─── Catégories et marques ───────────────────────────────────────────────────

export async function adminSaveTaxonomy(table: TaxonomyTable, id: string | null, input: TaxonomyInput): Promise<Result> {
  if (table !== "categories" && table !== "brands") return DENIED;
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const parsed = taxonomySchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const { image, sort_order, ...common } = parsed.data;
  const row = {
    ...common,
    updated_at: new Date().toISOString(),
    ...(table === "categories" ? { image_url: image, sort_order } : { logo_url: image }),
  };
  const { error } = id
    ? await supabase.from(table).update(row).eq("id", id).select("id").single()
    : await supabase.from(table).insert({ ...row, slug: await uniqueSlug(supabase, table, common.name) }).select("id").single();
  if (error) return { error: error.message };
  refreshStore();
  return {};
}

export async function adminDeleteTaxonomy(table: TaxonomyTable, id: string): Promise<Result> {
  if (table !== "categories" && table !== "brands") return DENIED;
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return { error: error.message };
  refreshStore();
  return {};
}

// ─── Commandes ───────────────────────────────────────────────────────────────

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

export async function adminUpdateOrderStatus(id: string, status: string): Promise<Result> {
  if (!(status in STATUS_MESSAGES)) return { error: "Statut inconnu." };
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const { error } = await supabase
    .from("orders")
    .update({ order_status: status, updated_at: new Date().toISOString() })
    .eq("id", id).select("id").single();
  if (error) return { error: error.message };

  const { error: trackingError } = await supabase
    .from("order_tracking")
    .insert({ order_id: id, status, message: STATUS_MESSAGES[status] });
  if (trackingError) console.error("[Supabase] order_tracking", trackingError.message);

  revalidatePath("/admin", "layout");
  return {};
}

// ─── Paramètres ──────────────────────────────────────────────────────────────

const SETTING_KEYS = [
  "shop_name", "shop_email", "shop_phone", "shop_whatsapp", "shop_city", "shop_country",
  "delivery_fee", "free_delivery_threshold", "facebook_url", "tiktok_url", "instagram_url",
] as const;
const NUMERIC = new Set<string>(["delivery_fee", "free_delivery_threshold"]);

export async function adminUpdateSettings(values: Record<string, string>): Promise<Result> {
  const supabase = await adminClient();
  if (!supabase) return DENIED;
  const rows = [];
  for (const key of SETTING_KEYS) {
    if (!(key in values)) continue;
    const raw = values[key].trim();
    if (NUMERIC.has(key) && !/^\d+$/.test(raw)) return { error: "Les montants de livraison doivent être des nombres entiers." };
    rows.push({ key, value: NUMERIC.has(key) ? Number(raw) : raw, updated_at: new Date().toISOString() });
  }
  const { error } = await supabase.from("settings").upsert(rows, { onConflict: "key" });
  if (error) return { error: error.message };
  refreshStore();
  return {};
}
