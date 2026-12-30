import { cache } from "react";
import { createClient } from "./server";
import { createPublicClient } from "./public";
import { DEFAULT_DELIVERY, type DeliverySettings } from "@/lib/catalog/delivery";
import type { Product, Category, Brand, Order, Profile, Address } from "@/types";

function logError(fn: string, error: unknown) {
  const e = error as { message?: string; code?: string; details?: string; hint?: string };
  console.error(`[Supabase] ${fn} — code: ${e?.code ?? "?"}, message: ${e?.message ?? "unknown"}, details: ${e?.details ?? ""}`);
}

// ─── PRODUCTS ───────────────────────────────────────────────────────────────

export async function getProducts(options?: {
  is_featured?: boolean;
  is_new?: boolean;
  is_promo?: boolean;
  limit?: number;
  ids?: string[];
}) {
  const supabase = createPublicClient();
  let query = supabase
    .from("products")
    .select(`
      *,
      category:categories(*),
      brand:brands(*),
      images:product_images(*),
      variants:product_variants(*)
    `)
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (options?.is_featured) query = query.eq("is_featured", true);
  if (options?.is_new) query = query.eq("is_new", true);
  if (options?.is_promo) query = query.eq("is_promo", true);
  if (options?.ids) query = query.in("id", options.ids);
  if (options?.limit) query = query.limit(options.limit);

  const { data, error } = await query;
  if (error) { logError("getProducts", error); return []; }
  return (data ?? []) as Product[];
}

export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(`
      *,
      category:categories(*),
      brand:brands(*),
      images:product_images(*),
      variants:product_variants(*)
    `)
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();

  if (error) { logError("getProductBySlug", error); return null; }
  return data as Product | null;
});

export async function getProductSlugs(): Promise<string[]> {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("products")
    .select("slug")
    .eq("status", "active");
  return (data ?? []).map((p: { slug: string }) => p.slug);
}

export async function getRelatedProducts(productId: string, categoryId: string | null, limit = 4): Promise<Product[]> {
  if (!categoryId) return [];
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(`
      *,
      category:categories(*),
      brand:brands(*),
      images:product_images(*),
      variants:product_variants(*)
    `)
    .eq("status", "active")
    .eq("category_id", categoryId)
    .neq("id", productId)
    .limit(limit);

  if (error) return [];
  return (data ?? []) as Product[];
}

// Admin queries — tous les statuts
export async function getAdminProduct(id: string): Promise<Product | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("*, images:product_images(*), variants:product_variants(*)")
    .eq("id", id)
    .maybeSingle();
  if (error) { logError("getAdminProduct", error); return null; }
  return data as Product | null;
}

export async function getAdminProducts(): Promise<Product[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(`
      *,
      category:categories(*),
      brand:brands(*),
      images:product_images(*),
      variants:product_variants(*)
    `)
    .order("created_at", { ascending: false });

  if (error) { logError("getAdminProducts", error); return []; }
  return (data ?? []) as Product[];
}

// ─── CATEGORIES ─────────────────────────────────────────────────────────────

export async function getCategories(): Promise<Category[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");

  if (error) { logError("getCategories", error); return []; }
  return (data ?? []) as Category[];
}

export async function getAllCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order");

  if (error) return [];
  return (data ?? []) as Category[];
}

// ─── BRANDS ─────────────────────────────────────────────────────────────────

export async function getBrands(): Promise<Brand[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("brands")
    .select("*")
    .eq("is_active", true)
    .order("name");

  if (error) { logError("getBrands", error); return []; }
  return (data ?? []) as Brand[];
}

export async function getAllBrands(): Promise<Brand[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("brands")
    .select("*")
    .order("name");

  if (error) return [];
  return (data ?? []) as Brand[];
}

// ─── ORDERS ─────────────────────────────────────────────────────────────────

export async function getUserOrders(userId: string): Promise<Order[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(`*, items:order_items(*)`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) { logError("getUserOrders", error); return []; }
  return (data ?? []) as Order[];
}

export async function getAdminOrders(): Promise<Order[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(`*, items:order_items(*)`)
    .order("created_at", { ascending: false });

  if (error) { logError("getAdminOrders", error); return []; }
  return (data ?? []) as Order[];
}

// ─── PROFILE ─────────────────────────────────────────────────────────────────

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) return null;
  return data as Profile;
}

export async function getAdminProfiles(): Promise<Profile[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return [];
  return (data ?? []) as Profile[];
}

// ─── ADDRESSES ───────────────────────────────────────────────────────────────

export async function getUserAddresses(userId: string): Promise<Address[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("addresses")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false });

  if (error) return [];
  return (data ?? []) as Address[];
}

// ─── WISHLIST ────────────────────────────────────────────────────────────────

export async function getUserWishlist(userId: string): Promise<Product[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlist_items")
    .select(`
      product:products(
        *,
        category:categories(*),
        brand:brands(*),
        images:product_images(*),
        variants:product_variants(*)
      )
    `)
    .eq("user_id", userId);

  if (error) return [];
  return ((data ?? []).map((w: { product: unknown }) => w.product).filter(Boolean)) as Product[];
}

export async function isInWishlist(userId: string, productId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("wishlist_items")
    .select("id")
    .eq("user_id", userId)
    .eq("product_id", productId)
    .single();
  return !!data;
}

// ─── ADMIN STATS ─────────────────────────────────────────────────────────────

export async function getAdminStats() {
  const supabase = await createClient();

  const [ordersRes, profilesRes, productsRes] = await Promise.all([
    supabase.from("orders").select("id, total_amount, order_status, created_at"),
    supabase.from("profiles").select("id, created_at").eq("role", "customer"),
    supabase.from("products").select("id, stock_quantity, status").lt("stock_quantity", 5),
  ]);

  const orders = ordersRes.data ?? [];
  const profiles = profilesRes.data ?? [];
  const lowStock = productsRes.data ?? [];

  const totalRevenue = orders
    .filter((o: { order_status: string }) => o.order_status === "delivered")
    .reduce((sum: number, o: { total_amount: number }) => sum + (o.total_amount ?? 0), 0);

  const pending = orders.filter((o: { order_status: string }) => o.order_status === "pending").length;
  const delivered = orders.filter((o: { order_status: string }) => o.order_status === "delivered").length;
  const cancelled = orders.filter((o: { order_status: string }) => o.order_status === "cancelled").length;
  const billable = orders.filter((o: { order_status: string }) => !["cancelled", "returned"].includes(o.order_status));
  const avgOrder = billable.length
    ? billable.reduce((sum: number, o: { total_amount: number }) => sum + (o.total_amount ?? 0), 0) / billable.length
    : 0;

  return {
    totalRevenue,
    totalOrders: orders.length,
    pendingOrders: pending,
    deliveredOrders: delivered,
    cancelledOrders: cancelled,
    totalCustomers: profiles.length,
    avgOrderValue: avgOrder,
    lowStockCount: lowStock.length,
  };
}

// ─── SETTINGS ────────────────────────────────────────────────────────────────

export async function getSettings(): Promise<Record<string, unknown>> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key, value");
  if (!data) return {};
  return Object.fromEntries(data.map((s: { key: string; value: unknown }) => [s.key, s.value]));
}

export async function getDeliverySettings(): Promise<DeliverySettings> {
  const { data } = await createPublicClient()
    .from("settings")
    .select("key, value")
    .in("key", ["delivery_fee", "free_delivery_threshold"]);
  const read = (key: string, fallback: number) => {
    const raw = data?.find((s) => s.key === key)?.value;
    const value = Number(raw);
    return raw === null || raw === undefined || raw === "" || Number.isNaN(value) ? fallback : value;
  };
  return {
    fee: read("delivery_fee", DEFAULT_DELIVERY.fee),
    freeFrom: read("free_delivery_threshold", DEFAULT_DELIVERY.freeFrom),
  };
}

export type PendingOrder = Pick<Order, "id" | "order_number" | "customer_name" | "created_at">;

export async function getPendingOrders(): Promise<{ count: number; latest: PendingOrder[] }> {
  const supabase = await createClient();
  const { data, count } = await supabase
    .from("orders")
    .select("id, order_number, customer_name, created_at", { count: "exact" })
    .eq("order_status", "pending")
    .order("created_at", { ascending: false })
    .limit(5);
  return { count: count ?? 0, latest: (data ?? []) as PendingOrder[] };
}
