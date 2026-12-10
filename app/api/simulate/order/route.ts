import { NextResponse } from "next/server";
import { getUserAndStore } from "@/lib/supabase/server";
import { buildOrderRow } from "@/lib/orders";
import { SAMPLE_ORDERS, type SampleKey } from "@/lib/quicktest";

// Inserts an order row with the owner's session. The database trigger starts the agents;
// this route never calls n8n.
export async function POST(req: Request) {
  const { supabase, user, store } = await getUserAndStore();
  if (!user || !store) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const { sample } = (await req.json().catch(() => ({}))) as { sample?: SampleKey };
  if (!sample || !(sample in SAMPLE_ORDERS)) {
    return NextResponse.json({ error: "Unknown sample" }, { status: 400 });
  }

  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("store_id", store.id);

  const row = buildOrderRow(store.id, sample, count ?? 0);
  const { data, error } = await supabase.from("orders").insert(row).select("id, order_number").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
