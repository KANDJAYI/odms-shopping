export type ProductStatus = "active" | "draft" | "out_of_stock" | "hidden";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "returned";

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded"
  | "cash_on_delivery";

export type PaymentMethod = "cash_on_delivery" | "airtel_money" | "moov_money";

export type UserRole = "customer" | "admin" | "super_admin" | "delivery_agent";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  parent_id?: string;
  is_active: boolean;
  sort_order: number;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo_url?: string;
  description?: string;
  is_active: boolean;
}

export interface Product {
  id: string;
  category_id: string | null;
  brand_id?: string | null;
  name: string;
  slug: string;
  description?: string;
  short_description?: string;
  current_price: number;
  old_price?: number;
  stock_quantity: number;
  sku?: string;
  main_image_url?: string;
  video_url?: string | null;
  is_featured: boolean;
  is_new: boolean;
  is_promo: boolean;
  status: ProductStatus;
  seo_title?: string | null;
  seo_description?: string | null;
  category?: Category;
  brand?: Brand;
  images?: ProductImage[];
  variants?: ProductVariant[];
  /** Moyenne des avis validés, tenue à jour par la base. */
  rating?: number | null;
  review_count?: number;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text?: string;
  sort_order: number;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  color?: string;
  size?: string;
  stock_quantity: number;
  price_adjustment: number;
}

export interface CartItem {
  id: string;
  product: Product;
  variant?: ProductVariant;
  quantity: number;
}

export interface Order {
  id: string;
  user_id?: string | null;
  delivery_agent_id?: string | null;
  /** Problème signalé par le livreur. */
  delivery_issue?: string | null;
  /** Suivi client, pendant la livraison. Absent tant que la migration 004 n'est pas installée. */
  courier?: { name: string; vehicle: string; latitude?: number; longitude?: number; heading?: number | null; seen_at?: string } | null;
  order_number: string;
  customer_name: string;
  customer_email?: string;
  customer_phone: string;
  delivery_city: string;
  delivery_district: string;
  delivery_address_details?: string;
  delivery_landmark?: string | null;
  delivery_latitude?: number;
  delivery_longitude?: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  total_amount: number;
  customer_note?: string;
  admin_note?: string;
  estimated_delivery_date?: string;
  created_at: string;
  updated_at?: string;
  items?: OrderItem[];
  tracking?: OrderTracking[];
}

export interface OrderTracking {
  id: string;
  order_id: string;
  status: OrderStatus;
  message?: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_image_url?: string;
  color?: string;
  size?: string;
  unit_price: number;
  quantity: number;
  total_price: number;
}

export interface Profile {
  id: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  email?: string;
  avatar_url?: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Address {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  city: string;
  district: string;
  address_details?: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  is_default: boolean;
}

export interface Review {
  id: string;
  user_id?: string;
  product_id: string;
  order_id?: string;
  rating: number;
  comment?: string;
  is_approved: boolean;
  created_at: string;
  product?: Pick<Product, "id" | "name" | "slug" | "main_image_url">;
  profile?: Pick<Profile, "first_name" | "last_name" | "email" | "phone">;
  order?: Pick<Order, "order_number" | "customer_name" | "customer_phone">;
}

/** Avis validés d'un produit : counts[0] compte les notes de 1 étoile. */
export interface PublicReviews {
  counts: number[];
  list: { id: string; author: string; rating: number; comment: string | null; created_at: string; verified: boolean }[];
}

/** Un article d'une commande livrée, avec l'avis du client s'il l'a donné. */
export interface OrderReview {
  product_id: string; name: string; image: string | null;
  rating: number | null; comment: string | null; is_approved: boolean | null;
}

export interface Payment {
  id: string;
  order_id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  reference?: string;
  paid_at?: string;
  created_at: string;
  order?: Pick<Order, "id" | "order_number" | "customer_name" | "customer_phone" | "delivery_city" | "order_status" | "delivery_agent_id">;
}

export interface ContactMessage {
  id: string;
  name: string;
  email?: string;
  subject?: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
