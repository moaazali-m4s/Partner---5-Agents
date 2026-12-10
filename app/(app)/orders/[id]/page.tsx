"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useApp } from "@/components/Providers";
import StatusBadge from "@/components/StatusBadge";
import RiskBadge from "@/components/RiskBadge";
import Timeline, { eventToItem, type TimelineItem } from "@/components/Timeline";
import { formatMoney, type Order } from "@/lib/orders";
import { useLive } from "@/lib/useLive";

const ADDRESS_FIELDS: [keyof Order, string][] = [
  ["house_number", "House number"],
  ["street", "Street"],
  ["block", "Block"],
  ["area", "Area"],
  ["landmark", "Landmark"],
  ["city", "City"],
];

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { supabase } = useApp();
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useLive(`order-${id}`, ["orders", "agent_events", "messages"], async () => {
    const [o, ev, notes] = await Promise.all([
      supabase.from("orders").select("*").eq("id", id).maybeSingle(),
      supabase.from("agent_events").select("*").eq("order_id", id).order("created_at"),
      supabase.from("messages").select("*").eq("order_id", id).eq("visibility", "internal").order("created_at"),
    ]);
    const row = o.data as Order | null;
    setOrder(row);
    const merged: TimelineItem[] = [
      ...(ev.data ?? []).map(eventToItem),
      ...(notes.data ?? []).map((m) => ({ id: m.id, at: m.created_at, agent: m.agent ?? "system", title: "Note for the owner", text: m.body })),
    ];
    if (row) {
      merged.push({ id: "received", at: row.created_at, agent: "system", title: "Order received from Shopify" });
      if (row.fulfilled_at) merged.push({ id: "fulfilled", at: row.fulfilled_at, agent: "system", title: "Packed and marked fulfilled" });
      if (row.delivered_at) merged.push({ id: "delivered", at: row.delivered_at, agent: "system", title: "Marked delivered" });
    }
    setItems(merged.sort((a, b) => a.at.localeCompare(b.at)));
    setLoaded(true);
  });

  async function mark(to: "fulfilled" | "delivered") {
    setBusy(true);
    setError("");
    const now = new Date().toISOString();
    const { error } = await supabase.from("orders").update({ status: to, [`${to}_at`]: now, updated_at: now }).eq("id", id);
    if (error) setError(error.message);
    setBusy(false);
  }

  if (!loaded) return <p className="text-xs text-muted">Loading order...</p>;
  if (!order) return <p>Order not found.</p>;

  return (
    <div>
      <Link href="/orders" className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-text">
        <ArrowLeft size={14} strokeWidth={1.75} /> Orders
      </Link>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Order {order.order_number}</h1>
        <StatusBadge status={order.status} />
        <RiskBadge level={order.risk_level} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="mb-3 text-sm font-semibold">Summary</h2>
            <dl className="grid grid-cols-[120px_1fr] gap-y-1.5">
              <dt className="text-muted">Customer</dt>
              <dd>{order.customer_name}</dd>
              <dt className="text-muted">Phone</dt>
              <dd>{order.customer_phone || "-"}</dd>
              <dt className="text-muted">Product</dt>
              <dd>
                {order.product_name} <span className="text-muted">({order.item_number})</span>
              </dd>
              <dt className="text-muted">Quantity</dt>
              <dd>{order.quantity}</dd>
              <dt className="text-muted">Total</dt>
              <dd>{formatMoney(order.total_amount, order.currency)} · Cash on delivery</dd>
              <dt className="text-muted">Language</dt>
              <dd>{order.preferred_language?.replace("_", " ") || "-"}</dd>
              <dt className="text-muted">Shopify sync</dt>
              <dd>{order.shopify_sync_status}</dd>
            </dl>
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Delivery address</h2>
              <span className="text-xs text-muted">Score {order.address_score}/100</span>
            </div>
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-green-100">
              <div className="h-full bg-green-600 transition-all" style={{ width: `${order.address_score}%` }} />
            </div>
            <dl className="grid grid-cols-[120px_1fr] gap-y-1.5">
              {ADDRESS_FIELDS.map(([key, label]) => (
                <div key={key} className="contents">
                  <dt className="text-muted">{label}</dt>
                  <dd>
                    {(order[key] as string)?.toLowerCase() === "none" ? (
                      <span className="text-muted">None</span>
                    ) : (
                      (order[key] as string) || <span className="text-muted">Missing</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="mb-2 text-sm font-semibold">Risk review</h2>
            <RiskBadge level={order.risk_level} />
            {order.risk_reasons?.length ? (
              <ul className="mt-2 list-disc pl-5 text-xs text-muted">
                {order.risk_reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted">No risk reasons noted.</p>
            )}
          </section>

          <div className="flex gap-2">
            <button className="btn btn-primary" disabled={busy || order.status !== "address_verified"} onClick={() => mark("fulfilled")}>
              Mark fulfilled
            </button>
            <button className="btn btn-secondary" disabled={busy || order.status !== "fulfilled"} onClick={() => mark("delivered")}>
              Mark delivered
            </button>
          </div>
          {error && <p className="text-xs text-red-800">{error}</p>}
        </div>

        <section className="card h-fit">
          <h2 className="border-b border-border px-5 py-3 text-sm font-semibold">Timeline</h2>
          <Timeline items={items} />
        </section>
      </div>
    </div>
  );
}
