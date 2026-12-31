import { cache } from "react";
import { createClient } from "./server";
import { createPublicClient } from "./public";
import { DEFAULT_DELIVERY, type DeliverySettings } from "@/lib/catalog/delivery";
import type { DeliveryAgent } from "@/lib/delivery/couriers";
import type { RawDashboard, RawOrder, RawProduct } from "@/lib/admin/dashboard";
import type { RawReport, ReportOrder } from "@/lib/admin/reports";
import type {
  Product, Category, Brand, Order, Profile, Address,
  Review, Payment, ContactMessage, PublicReviews,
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

export interface TaxonomyProduct { id: string; category_id: string | null; brand_id: string | null; main_image_url: string | null }

/** Le strict nécessaire pour compter et illustrer catégories et marques dans l'admin. */
export async function getTaxonomyProducts(): Promise<TaxonomyProduct[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("id, category_id, brand_id, main_image_url").order("created_at", { ascending: false });
  if (error) { logError("getTaxonomyProducts", error); return []; }
  return (data ?? []) as TaxonomyProduct[];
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

/** Livraisons à faire, et celles livrées depuis minuit (heure du Gabon). */
export async function getDeliveryOrders(midnight: number): Promise<Order[]> {
  const supabase = await createClient();
  const columns = "*, items:order_items(id, product_name, product_image_url, quantity, color, size), tracking:order_tracking(status, created_at)";
  const [active, done] = await Promise.all([
    supabase.from("orders").select(columns).in("order_status", ["confirmed", "preparing", "shipped", "out_for_delivery"]).order("created_at"),
    supabase.from("orders").select(columns).eq("order_status", "delivered").gte("updated_at", new Date(midnight).toISOString()).order("updated_at", { ascending: false }),
  ]);
  for (const { error } of [active, done]) if (error) logError("getDeliveryOrders", error);
  const today = ((done.data ?? []) as Order[]).filter((o) => o.tracking?.some((t) => t.status === "delivered" && Date.parse(t.created_at) >= midnight));
  return [...((active.data ?? []) as Order[]), ...today];
}

/** null : la table n'existe pas encore (migration 004 non exécutée). */
export async function getDeliveryAgents(): Promise<DeliveryAgent[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("delivery_agents").select("*").order("created_at");
  if (error) { if (!["42P01", "PGRST205"].includes(error.code)) logError("getDeliveryAgents", error); return null; }
  return (data ?? []) as DeliveryAgent[];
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

// ─── REVIEWS ───

export async function getProductReviews(productId: string): Promise<PublicReviews> {
  const { data, error } = await createPublicClient().rpc("product_reviews", { p_product: productId });
  if (error) logError("getProductReviews", error);
  return (data as PublicReviews | null) ?? { counts: [], list: [] };
}

// ─── REVIEWS (admin) ──────────────────────────────────────────────────────────

/** null si la lecture échoue : une liste vide ferait croire qu'il n'y a rien. */
export async function getAdminReviews(): Promise<Review[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reviews")
    .select(`
      *,
      product:products(id, name, slug, main_image_url),
      profile:profiles(first_name, last_name, email, phone),
      order:orders(order_number, customer_name, customer_phone)
    `)
    .order("created_at", { ascending: false });

  if (error) { logError("getAdminReviews", error); return null; }
  return (data ?? []) as Review[];
}

// ─── PAYMENTS (admin) ─────────────────────────────────────────────────────────

/** Tous les paiements, ou null si la lecture échoue : un total faux serait pire qu'un message. */
export async function getAdminPayments(): Promise<Payment[] | null> {
  const supabase = await createClient(), all: Payment[] = [], size = 1000;
  // La base renvoie 1000 lignes au plus par lecture.
  for (;;) {
    const { data, error } = await supabase.from("payments").select("*, order:orders(*)")
      .order("created_at", { ascending: false }).order("id").range(all.length, all.length + size - 1);
    if (error) { logError("getAdminPayments", error); return null; }
    all.push(...(data as Payment[]));
    if (data.length < size) return all;
  }
}

// ─── CONTACT MESSAGES (admin) ─────────────────────────────────────────────────

export async function getAdminMessages(): Promise<ContactMessage[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contact_messages")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) { logError("getAdminMessages", error); return null; }
  return (data ?? []) as ContactMessage[];
}

/** Messages à lire et avis à valider, pour les pastilles du menu. */
export async function getAdminInbox(): Promise<{ messages: number; reviews: number }> {
  const supabase = await createClient();
  const [messages, reviews] = await Promise.all([
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("is_approved", false),
  ]);
  return { messages: messages.count ?? 0, reviews: reviews.count ?? 0 };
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

/** Deux ans de commandes, pour comparer une année à la précédente. */
export async function getReportData(): Promise<RawReport> {
  const supabase = await createClient(), now = Date.now(), since = new Date(now - 762 * 86_400_000).toISOString();
  const orders: ReportOrder[] = [], size = 1000;
  let complete = true;
  const readOrders = async () => {
    for (;;) {
      const { data, error } = await supabase.from("orders").select(`${DASHBOARD_ORDER}, user_id, customer_phone`)
        .gte("created_at", since).order("created_at", { ascending: false }).order("id").range(orders.length, orders.length + size - 1);
      if (error) { complete = false; logError("getReportData", error); return; }
      orders.push(...((data ?? []) as unknown as ReportOrder[]));
      if ((data ?? []).length < size) return;
    }
  };
  const [products] = await Promise.all([supabase.from("products").select("id, name, main_image_url, category:categories(name)"), readOrders()]);
  if (products.error) { complete = false; logError("getReportData", products.error); }
  return { orders, products: (products.data ?? []) as unknown as RawReport["products"], now, complete };
}
