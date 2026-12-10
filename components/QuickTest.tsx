"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useApp } from "./Providers";
import { QUICK_ORDERS, QUICK_REPLIES } from "@/lib/quicktest";

type Step = {
  label: string;
  run: () => Promise<string>;
};

export default function QuickTest({ onAction }: { onAction?: () => void }) {
  const { store, supabase, setDraft } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Orders: true });

  async function act(label: string, fn: () => Promise<string>) {
    setBusy(label);
    setNote(null);
    try {
      setNote({ text: await fn() });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "Something went wrong", error: true });
    } finally {
      setBusy(null);
    }
  }

  async function post(url: string, body: object) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Request failed");
    return json;
  }

  async function latestOrder(statuses: string[]) {
    const { data } = await supabase
      .from("orders")
      .select("id, order_number")
      .eq("store_id", store.id)
      .in("status", statuses)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return data;
  }

  async function advance(from: string[], to: "fulfilled" | "delivered") {
    const order = await latestOrder(from);
    if (!order) throw new Error(to === "fulfilled" ? "No order with a verified address." : "No fulfilled order.");
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("orders")
      .update({ status: to, [`${to}_at`]: now, updated_at: now })
      .eq("id", order.id);
    if (error) throw new Error(error.message);
    return `${order.order_number} marked ${to}.`;
  }

  async function payment(variant: "matched" | "mismatch") {
    const order = await latestOrder(["delivered"]);
    if (!order) throw new Error("No delivered order to settle.");
    await post("/api/simulate/payment", { order_id: order.id, variant });
    return `Courier payment sent for ${order.order_number}.`;
  }

  const steps: Step[] = [
    { label: "Mark latest order fulfilled", run: () => advance(["address_verified"], "fulfilled") },
    { label: "Mark latest order delivered", run: () => advance(["fulfilled"], "delivered") },
    { label: "Courier payment (matched)", run: () => payment("matched") },
    { label: "Courier payment (mismatch)", run: () => payment("mismatch") },
  ];

  function fillDraft(text: string) {
    setDraft(text);
    if (pathname !== "/simulator") router.push("/simulator");
    onAction?.();
  }

  const toggle = (g: string) => setOpenGroups((s) => ({ ...s, [g]: !s[g] }));

  return (
    <div>
      <div className="px-2.5 pb-2 text-xs font-semibold text-muted uppercase tracking-wide">Quick test</div>

      <Group title="Orders" open={!!openGroups.Orders} onToggle={() => toggle("Orders")}>
        {QUICK_ORDERS.map((o) => (
          <Item
            key={o.sample}
            label={busy === o.label ? "Sending..." : o.label}
            disabled={!!busy}
            onClick={() =>
              act(o.label, async () => {
                const json = await post("/api/simulate/order", { sample: o.sample });
                return `Order ${json.order_number} saved. Agents are starting.`;
              })
            }
          />
        ))}
      </Group>

      {QUICK_REPLIES.map((g) => (
        <Group key={g.group} title={g.group} open={!!openGroups[g.group]} onToggle={() => toggle(g.group)}>
          {g.items.map((text) => (
            <Item key={text} label={text} onClick={() => fillDraft(text)} />
          ))}
        </Group>
      ))}

      <Group title="Order steps" open={!!openGroups.steps} onToggle={() => toggle("steps")}>
        {steps.map((s) => (
          <Item
            key={s.label}
            label={busy === s.label ? "Working..." : s.label}
            disabled={!!busy}
            onClick={() => act(s.label, s.run)}
          />
        ))}
      </Group>

      {note && (
        <p className={`mx-2.5 mt-2 text-xs ${note.error ? "text-red-800" : "text-green-700"}`} role="status">
          {note.text}
        </p>
      )}
    </div>
  );
}

function Group({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-1">
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-1 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium hover:bg-green-50"
      >
        {open ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
        {title}
      </button>
      {open && <div className="mt-0.5 space-y-0.5 pl-4">{children}</div>}
    </div>
  );
}

function Item({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-text hover:bg-green-50 disabled:opacity-50"
    >
      {label}
    </button>
  );
}
