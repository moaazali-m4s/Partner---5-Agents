"use client";

import { useState } from "react";
import { useApp } from "@/components/Providers";
import OrdersTable from "@/components/OrdersTable";
import { useLive } from "@/lib/useLive";
import type { Order } from "@/lib/orders";

const TABS: { label: string; statuses: string[] | null }[] = [
  { label: "All", statuses: null },
  { label: "Awaiting confirmation", statuses: ["new", "confirmation_sent"] },
  { label: "Collecting address", statuses: ["address_pending"] },
  { label: "Ready to pack", statuses: ["address_verified"] },
  { label: "Shipped", statuses: ["fulfilled", "delivered", "settled", "payment_mismatch"] },
  { label: "Needs a human", statuses: ["needs_human"] },
  { label: "Cancelled", statuses: ["cancelled"] },
];

export default function OrdersPage() {
  const { store, supabase } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState(0);

  useLive("orders", ["orders"], async () => {
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(200);
    setOrders(data ?? []);
    setLoaded(true);
  });

  const filter = TABS[tab].statuses;
  const shown = filter ? orders.filter((o) => filter.includes(o.status)) : orders;

  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold">Orders</h1>
      <div className="mb-3 flex flex-wrap gap-1">
        {TABS.map((t, i) => (
          <button
            key={t.label}
            onClick={() => setTab(i)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === i ? "bg-green-50 text-green-700 ring-1 ring-green-200" : "text-muted hover:bg-green-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="card">
        {loaded ? <OrdersTable orders={shown} /> : <p className="p-6 text-center text-xs text-muted">Loading orders...</p>}
      </div>
    </div>
  );
}
