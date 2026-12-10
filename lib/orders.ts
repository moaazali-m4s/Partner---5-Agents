import { SAMPLE_ORDERS, type SampleKey } from "./quicktest";

export type Order = {
  id: string;
  store_id: string;
  order_number: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  product_name: string | null;
  item_number: string | null;
  quantity: number;
  total_amount: number;
  currency: string;
  house_number: string | null;
  street: string | null;
  block: string | null;
  area: string | null;
  landmark: string | null;
  city: string | null;
  address_score: number;
  risk_level: "low" | "medium" | "high" | null;
  risk_reasons: string[] | null;
  preferred_language: string | null;
  status: string;
  shopify_sync_status: string;
  confirmed_at: string | null;
  address_verified_at: string | null;
  cancelled_at: string | null;
  fulfilled_at: string | null;
  delivered_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

export function addressScore(text: string, city: string) {
  const t = text.toLowerCase();
  let score = 0;
  if (/\d/.test(t)) score += 35;
  if (city.trim()) score += 25;
  if (/\b(block|phase|sector|gali|street|road|colony|society|town|nagar)\b/.test(t)) score += 20;
  if (/\b(near|opposite|behind|next to|baghal|samne)\b/.test(t)) score += 10;
  if (t.length > 25) score += 10;
  return Math.min(score, 100);
}

// Turns a Shopify-like sample into an orders row. The insert alone starts the agents.
export function buildOrderRow(storeId: string, sample: SampleKey, existingCount: number) {
  const s = SAMPLE_ORDERS[sample];
  const orderNumber = `#${1043 + existingCount}`;
  const fullText = [s.address1, s.city].filter(Boolean).join(", ");
  return {
    store_id: storeId,
    shopify_order_id: `sim-${Date.now()}`,
    order_number: orderNumber,
    customer_name: s.customer,
    customer_phone: s.phone,
    product_name: s.product,
    item_number: s.item,
    quantity: 1,
    total_amount: s.total,
    currency: "PKR",
    address_raw: { address1: s.address1, city: s.city, country: "Pakistan" },
    city: s.city || null,
    address_score: addressScore(fullText, s.city),
    status: "new",
  };
}

export function formatMoney(amount: number | null | undefined, currency = "PKR") {
  if (amount == null) return "-";
  return `${currency} ${Number(amount).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
}

export function timeAgo(iso: string) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export const FINISHED_STATUSES = ["cancelled", "address_verified", "fulfilled", "delivered", "settled", "payment_mismatch"];
