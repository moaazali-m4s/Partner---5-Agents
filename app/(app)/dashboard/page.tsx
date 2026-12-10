"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/Providers";
import AgentCards, { type EventRow } from "@/components/AgentCards";
import StatCard from "@/components/StatCard";
import OrdersTable from "@/components/OrdersTable";
import { agentName, describeEvent } from "@/lib/agents";
import { timeAgo, type Order } from "@/lib/orders";
import { useLive } from "@/lib/useLive";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

export default function DashboardPage() {
  const { store, supabase } = useApp();
  const [loaded, setLoaded] = useState(false);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [todayOrders, setTodayOrders] = useState<Order[]>([]);
  const [recent, setRecent] = useState<Order[]>([]);
  const [needsHuman, setNeedsHuman] = useState(0);
  const [error, setError] = useState("");

  useLive("dashboard", ["orders", "agent_events"], async () => {
    const today = startOfToday();
    const [ev, td, rc, nh] = await Promise.all([
      supabase
        .from("agent_events")
        .select("id, order_id, agent, event_type, detail, created_at, orders(order_number)")
        .eq("store_id", store.id)
        .gte("created_at", today)
        .order("created_at", { ascending: false })
        .limit(500),
      supabase.from("orders").select("*").eq("store_id", store.id).gte("created_at", today),
      supabase.from("orders").select("*").eq("store_id", store.id).order("created_at", { ascending: false }).limit(8),
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id).eq("status", "needs_human"),
    ]);
    const err = ev.error || td.error || rc.error;
    setError(err ? err.message : "");
    setEvents((ev.data as unknown as EventRow[]) ?? []);
    setTodayOrders(td.data ?? []);
    setRecent(rc.data ?? []);
    setNeedsHuman(nh.count ?? 0);
    setLoaded(true);
  });

  const handled = todayOrders.filter((o) => o.status !== "new");
  const decided = todayOrders.filter((o) => o.confirmed_at || o.status === "cancelled");
  const confirmed = decided.filter((o) => o.status !== "cancelled");
  const confirmRate = decided.length ? `${Math.round((confirmed.length / decided.length) * 100)}%` : "-";
  const objections = events.filter((e) => e.agent === "objection" && e.event_type === "objection_answered").length;
  const hours = ((handled.length * 4) / 60).toFixed(1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-xs text-muted">Five agents work every order. The only human work left is packing.</p>
      </div>
      {error && <p className="text-xs text-red-800">Could not load data: {error}</p>}

      <AgentCards todayEvents={events} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Orders today" value={loaded ? todayOrders.length : "-"} />
        <StatCard label="Confirmed rate" value={confirmRate} hint={decided.length ? `${confirmed.length} of ${decided.length} answered` : undefined} />
        <StatCard label="High-risk orders" value={todayOrders.filter((o) => o.risk_level === "high").length} />
        <StatCard label="Objections handled" value={objections} />
        <StatCard label="Needs a human" value={needsHuman} />
        <StatCard label="Estimated hours saved" value={hours} hint="4 min per order handled" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <section className="card">
          <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Live activity</h2>
          {events.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted">No agent activity today. Use Quick test to send an order.</p>
          ) : (
            <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
              {events.slice(0, 30).map((e) => (
                <li key={e.id} className="px-4 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium">{agentName(e.agent)}</span>
                    <span className="text-xs text-muted whitespace-nowrap">{timeAgo(e.created_at)}</span>
                  </div>
                  <p>
                    {describeEvent(e).title}{" "}
                    <Link href={`/orders/${e.order_id}`} className="text-green-700 hover:underline">
                      {e.orders?.order_number}
                    </Link>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Recent orders</h2>
            <Link href="/orders" className="text-xs text-green-700 hover:underline">
              All orders
            </Link>
          </div>
          <OrdersTable orders={recent} compact />
        </section>
      </div>
    </div>
  );
}
