import { cache } from "react";
import { createClient } from "./server";
import { createPublicClient } from "./public";
import { DEFAULT_DELIVERY, type DeliverySettings } from "@/lib/catalog/delivery";
import type { RawDashboard, RawOrder, RawProduct } from "@/lib/admin/dashboard";
import type {
  Product, Category, Brand, Order, Profile, Address,
  Review, Payment, ContactMessage,
} from "@/types";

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

/** Données minimales des produits actifs pour le sitemap (slug + date de mise à jour). */
export async function getProductSitemapData(): Promise<{ slug: string; updated_at: string | null }[]> {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("products")
    .select("slug, updated_at")
    .eq("status", "active");
  return (data ?? []) as { slug: string; updated_at: string | null }[];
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
/** Un produit (tous statuts) par id — pour l'édition admin. */
export async function getAdminProductById(id: string): Promise<Product | null> {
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
    .eq("id", id)
    .maybeSingle();

  if (error) { logError("getAdminProductById", error); return null; }
  return data as Product;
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

/** Nombre de produits par catégorie (toutes statuts confondus) pour l'admin. */
export async function getProductCountByCategory(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("category_id");
  if (error) { logError("getProductCountByCategory", error); return {}; }
  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as { category_id: string | null }[]) {
    if (row.category_id) counts[row.category_id] = (counts[row.category_id] ?? 0) + 1;
  }
  return counts;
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

/** Nombre de produits par marque (tous statuts) pour l'admin. */
export async function getProductCountByBrand(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("brand_id");
  if (error) { logError("getProductCountByBrand", error); return {}; }
  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as { brand_id: string | null }[]) {
    if (row.brand_id) counts[row.brand_id] = (counts[row.brand_id] ?? 0) + 1;
  }
  return counts;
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

/** Une commande complète (articles + timeline de suivi) pour le détail admin. */
export async function getAdminOrderById(id: string): Promise<Order | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(`*, items:order_items(*), tracking:order_tracking(*)`)
    .eq("id", id)
    .maybeSingle();

  if (error) { logError("getAdminOrderById", error); return null; }
  return data as Order;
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

/** Un profil par id — pour le détail client admin. */
export async function getProfileById(id: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error) { logError("getProfileById", error); return null; }
  return data as Profile;
}

/** Statistiques de commandes agrégées par client (nb de commandes + total dépensé). */
export async function getCustomerOrderStats(): Promise<Record<string, { count: number; total: number }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("orders").select("user_id, total_amount, order_status");
  if (error) { logError("getCustomerOrderStats", error); return {}; }
  const stats: Record<string, { count: number; total: number }> = {};
  for (const o of (data ?? []) as { user_id: string | null; total_amount: number; order_status: string }[]) {
    if (!o.user_id) continue;
    if (!stats[o.user_id]) stats[o.user_id] = { count: 0, total: 0 };
    stats[o.user_id].count += 1;
    // On ne comptabilise que le CA réellement encaissé (commandes livrées)
    if (o.order_status === "delivered") stats[o.user_id].total += o.total_amount ?? 0;
  }
  return stats;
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

// ─── REVIEWS (admin) ──────────────────────────────────────────────────────────

export async function getAdminReviews(): Promise<Review[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .select(`
      *,
      product:products(id, name, slug, main_image_url),
      profile:profiles(first_name, last_name, email)
    `)
    .order("created_at", { ascending: false });

  if (error) { logError("getAdminReviews", error); return []; }
  return (data ?? []) as Review[];
}

// ─── PAYMENTS (admin) ─────────────────────────────────────────────────────────

export async function getAdminPayments(): Promise<Payment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .select(`
      *,
      order:orders(id, order_number, customer_name, order_status)
    `)
    .order("created_at", { ascending: false });

  if (error) { logError("getAdminPayments", error); return []; }
  return (data ?? []) as Payment[];
}

// ─── CONTACT MESSAGES (admin) ─────────────────────────────────────────────────

export async function getAdminMessages(): Promise<ContactMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contact_messages")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) { logError("getAdminMessages", error); return []; }
  return (data ?? []) as ContactMessage[];
}

// ─── SETTINGS ────────────────────────────────────────────────────────────────

export async function getSettings(): Promise<Record<string, unknown>> {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key, value");
  if (!data) return {};
  return Object.fromEntries(data.map((s: { key: string; value: unknown }) => [s.key, s.value]));
}

/** Décode une valeur de réglage potentiellement encodée en JSON, puis en nombre. */
function readSettingNumber(raw: unknown, fallback: number): number {
  if (raw == null) return fallback;
  let v = raw;
  if (typeof v === "string") {
    try { const parsed = JSON.parse(v); v = parsed; } catch { /* valeur brute */ }
  }
  if (v === "" || v === null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Frais de livraison réglés dans l'administration, lisibles par tous les visiteurs. */
export async function getDeliverySettings(): Promise<DeliverySettings> {
  const { data } = await createPublicClient()
    .from("settings")
    .select("key, value")
    .in("key", ["delivery_fee", "free_delivery_threshold"]);
  const read = (key: string, fallback: number) => readSettingNumber(data?.find((s) => s.key === key)?.value, fallback);
  return {
    fee: read("delivery_fee", DEFAULT_DELIVERY.fee),
    freeFrom: read("free_delivery_threshold", DEFAULT_DELIVERY.freeFrom),
  };
}

// ─── TABLEAU DE BORD ─────────────────────────────────────────────────────────

const DASHBOARD_ORDER = `
  id, order_number, customer_name, delivery_city, payment_method, payment_status, order_status, total_amount, created_at,
  items:order_items(product_id, product_name, quantity, total_price),
  tracking:order_tracking(status, created_at)
`;

/** Commandes des 60 derniers jours et toutes celles encore ouvertes, plus l'état de la boutique. */
export async function getDashboardData(): Promise<RawDashboard> {
  const supabase = await createClient();
  const now = Date.now();
  const since = new Date(now - 61 * 86_400_000).toISOString();

  // Supabase renvoie au plus 1 000 lignes par requête.
  let complete = true;
  const check = (error: unknown) => { if (error) { complete = false; logError("getDashboardData", error); } };
  const recentOrders = async () => {
    const rows: RawOrder[] = [];
    for (let from = 0; from < 10_000; from += 1000) {
      const { data, error } = await supabase.from("orders").select(DASHBOARD_ORDER)
        .gte("created_at", since).order("created_at", { ascending: false }).range(from, from + 999);
      check(error);
      if (error) break;
      rows.push(...((data ?? []) as unknown as RawOrder[]));
      if ((data ?? []).length < 1000) break;
    }
    return rows;
  };
  const readGoal = async () => {
    const started = performance.now();
    const { data, error } = await supabase.from("settings").select("value").eq("key", "daily_sales_goal").maybeSingle();
    check(error);
    return { goal: readSettingNumber(data?.value, 0), latency: Math.round(performance.now() - started) };
  };

  const [recent, open, products, customers, messages, reviews, { goal, latency }] = await Promise.all([
    recentOrders(),
    supabase.from("orders").select(DASHBOARD_ORDER).lt("created_at", since)
      .in("order_status", ["pending", "confirmed", "preparing", "shipped", "out_for_delivery"]).order("created_at", { ascending: false }),
    supabase.from("products").select("id, name, status, stock_quantity, main_image_url, category:categories(name), variants:product_variants(stock_quantity)"),
    supabase.from("profiles").select("created_at").eq("role", "customer").gte("created_at", since),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("is_approved", false),
    readGoal(),
  ]);
  for (const { error } of [open, products, customers, messages, reviews]) check(error);

  return {
    orders: [...recent, ...((open.data ?? []) as unknown as RawOrder[])],
    products: (products.data ?? []) as unknown as RawProduct[],
    customers: customers.data ?? [],
    unreadMessages: messages.count ?? 0, pendingReviews: reviews.count ?? 0,
    dailyGoal: goal > 0 ? goal : null, latency, now, complete,
  };
}
