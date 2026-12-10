"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useApp } from "./Providers";
import StatusBadge from "./StatusBadge";
import { agentName } from "@/lib/agents";
import { clockTime, FINISHED_STATUSES } from "@/lib/orders";

type Msg = {
  id: string;
  order_id: string;
  role: "customer" | "agent" | "system";
  agent: string | null;
  visibility: string;
  body: string;
  button_id: string | null;
  buttons: { id: string; title: string }[] | null;
  created_at: string;
};
type OrderLite = { id: string; order_number: string | null; customer_name: string | null; status: string; created_at: string };

const WAIT_MS = 20000;

export default function ChatSimulator() {
  const { store, supabase, draft, setDraft } = useApp();
  const [orders, setOrders] = useState<OrderLite[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderId, setOrderId] = useState<string>("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [note, setNote] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Orders list, newest first; a new order becomes the selected one.
  useEffect(() => {
    let active = true;
    supabase
      .from("orders")
      .select("id, order_number, customer_name, status, created_at")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (!active) return;
        setOrders(data ?? []);
        setOrderId((cur) => cur || data?.[0]?.id || "");
        setLoadingOrders(false);
      });
    const ch = supabase
      .channel("sim-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `store_id=eq.${store.id}` }, (p) => {
        const row = p.new as OrderLite;
        if (p.eventType === "INSERT") {
          setOrders((list) => [row, ...list.filter((o) => o.id !== row.id)]);
          setOrderId(row.id);
        } else if (p.eventType === "UPDATE") {
          setOrders((list) => list.map((o) => (o.id === row.id ? { ...o, ...row } : o)));
        }
      })
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, [supabase, store.id]);

  // Messages for the selected order, kept in sync through Realtime.
  useEffect(() => {
    if (!orderId) return;
    let active = true;
    setMessages([]);
    setWaiting(false);
    setNote("");
    supabase
      .from("messages")
      .select("*")
      .eq("order_id", orderId)
      .eq("visibility", "customer")
      .order("created_at")
      .then(({ data }) => active && setMessages((cur) => merge(cur, data ?? [])));
    const ch = supabase
      .channel(`sim-messages-${orderId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `order_id=eq.${orderId}` }, (p) => {
        const m = p.new as Msg;
        if (m.visibility !== "customer") return;
        setMessages((cur) => merge(cur, [m]));
        if (m.role === "agent") {
          setWaiting(false);
          if (waitTimer.current) clearTimeout(waitTimer.current);
        }
      })
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, [supabase, orderId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, waiting]);

  const order = orders.find((o) => o.id === orderId);
  const designing = order?.status === "new" && messages.length === 0;
  const finished = order && FINISHED_STATUSES.includes(order.status);
  const needsHuman = order?.status === "needs_human";
  const last = messages[messages.length - 1];
  const showButtons = last?.role === "agent" && last.buttons?.length && !finished && !needsHuman;

  async function send(body: string, buttonId?: string) {
    const text = body.trim();
    if (!text || !order || sending) return;
    setSending(true);
    setNote("");
    // The id is created here so the optimistic bubble and the Realtime row reconcile exactly.
    const msg: Msg = {
      id: crypto.randomUUID(),
      order_id: order.id,
      role: "customer",
      agent: null,
      visibility: "customer",
      body: text,
      button_id: buttonId ?? null,
      buttons: null,
      created_at: new Date().toISOString(),
    };
    setMessages((cur) => merge(cur, [msg]));
    const { error } = await supabase.from("messages").insert({
      id: msg.id,
      store_id: store.id,
      order_id: order.id,
      role: "customer",
      visibility: "customer",
      body: text,
      button_id: buttonId ?? null,
    });
    setSending(false);
    if (error) {
      setMessages((cur) => cur.filter((m) => m.id !== msg.id));
      setNote(`Could not send: ${error.message}`);
      return;
    }
    if (!buttonId) setDraft("");
    setWaiting(true);
    if (waitTimer.current) clearTimeout(waitTimer.current);
    waitTimer.current = setTimeout(() => {
      setWaiting(false);
      setNote("No reply yet. The agents may be busy; try again in a moment.");
    }, WAIT_MS);
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="mb-3 flex items-center gap-2">
        <select
          className="input"
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          disabled={!orders.length}
          aria-label="Order"
        >
          {!orders.length && <option>{loadingOrders ? "Loading orders..." : "No orders yet"}</option>}
          {orders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.order_number} · {o.customer_name}
            </option>
          ))}
        </select>
        {order && <StatusBadge status={order.status} />}
      </div>

      <div className="card flex h-[620px] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 font-semibold text-green-700">
            {store.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-semibold">{store.name}</div>
            <div className="text-xs text-muted">WhatsApp simulator</div>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto bg-white px-3 py-4">
          {!order && (
            <p className="mt-16 text-center text-xs text-muted">No orders yet. Use Quick test to send one.</p>
          )}
          {messages.map((m) =>
            m.role === "customer" ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[80%] rounded-lg bg-bubble-out px-3 py-2">
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-right text-[11px] text-muted">{clockTime(m.created_at)}</p>
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex flex-col items-start">
                <span className="mb-0.5 ml-1 text-[11px] text-muted">{agentName(m.agent)}</span>
                <div className="max-w-[80%] rounded-lg border border-border bg-white px-3 py-2">
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-right text-[11px] text-muted">{clockTime(m.created_at)}</p>
                </div>
                {showButtons && m.id === last.id && (
                  <div className="mt-2 flex gap-2">
                    {m.buttons!.map((b) => (
                      <button
                        key={b.id}
                        disabled={sending || waiting}
                        onClick={() => send(b.title, b.id)}
                        className="rounded-full border border-green-600 px-4 py-1 text-sm font-medium text-green-700 hover:bg-green-50 disabled:opacity-50"
                      >
                        {b.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}
          {(waiting || designing) && (
            <div className="flex w-fit items-center gap-1 rounded-lg border border-border px-3 py-3" aria-label="Agent is typing">
              {[0, 1, 2].map((i) => (
                <span key={i} className="typing-dot h-1.5 w-1.5 rounded-full bg-muted" style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
            </div>
          )}
        </div>

        {note && <p className="px-4 pb-1 text-xs text-muted">{note}</p>}

        {finished || needsHuman ? (
          <div className="border-t border-border px-4 py-3 text-center text-xs text-muted">
            {needsHuman ? "A team member will follow up." : "This conversation is complete."}
          </div>
        ) : (
          <form
            className="flex gap-2 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <input
              className="input"
              placeholder={order ? "Type as the customer" : "Send an order first"}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={!order}
            />
            <button className="btn btn-primary" disabled={!order || sending || waiting || !draft.trim()} aria-label="Send">
              <Send size={16} strokeWidth={1.75} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function merge(cur: Msg[], incoming: Msg[]) {
  const map = new Map(cur.map((m) => [m.id, m]));
  for (const m of incoming) map.set(m.id, m);
  return [...map.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}
