import { NextResponse } from "next/server";
import { getUserAndStore } from "@/lib/supabase/server";

// Stands in for an external courier system posting a payment to n8n.
export async function POST(req: Request) {
  const { supabase, user, store } = await getUserAndStore();
  if (!user || !store) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const base = process.env.N8N_BASE_URL;
  if (!base) return NextResponse.json({ error: "N8N_BASE_URL is not set" }, { status: 500 });

  const { order_id, variant } = (await req.json().catch(() => ({}))) as {
    order_id?: string;
    variant?: "matched" | "mismatch";
  };
  const { data: order } = await supabase
    .from("orders")
    .select("id, total_amount")
    .eq("id", order_id ?? "")
    .eq("store_id", store.id)
    .maybeSingle();
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const gross = Number(order.total_amount);
  const charges = [
    { label: "Delivery charges", amount: 250 },
    { label: "Fuel adjustment", amount: 35 },
    { label: "COD handling fee", amount: Math.round(gross * 0.02) },
  ];
  const expected = gross - charges.reduce((s, c) => s + c.amount, 0);
  // The mismatch variant short-pays by an unexplained amount, as couriers sometimes do.
  const net_received = variant === "mismatch" ? expected - 120 : expected;

  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const payload = {
    order_id: order.id,
    invoice_number: `INV-${date.replaceAll("-", "")}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
    invoice_date: date,
    gross_collected: gross,
    charges,
    net_received,
    received_at: now.toISOString(),
  };

  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/webhook/courier-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": process.env.N8N_WEBHOOK_SECRET ?? "" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return NextResponse.json({ error: `n8n answered ${res.status}` }, { status: 502 });
  } catch {
    return NextResponse.json({ error: "Could not reach n8n" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, invoice_number: payload.invoice_number });
}
