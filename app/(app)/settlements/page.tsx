"use client";

import { useState } from "react";
import { Paperclip, X } from "lucide-react";
import { useApp } from "@/components/Providers";
import StatusBadge from "@/components/StatusBadge";
import { formatMoney } from "@/lib/orders";
import { useLive } from "@/lib/useLive";

type Settlement = {
  id: string;
  order_id: string;
  invoice_number: string | null;
  invoice_date: string | null;
  gross_amount: number;
  charges: { label: string; amount: number }[] | null;
  total_charges: number;
  net_expected: number;
  net_received: number;
  difference: number;
  status: "matched" | "mismatch";
  summary: string | null;
  invoice_path: string | null;
  orders: { order_number: string | null } | null;
};

export default function SettlementsPage() {
  const { store, supabase } = useApp();
  const [rows, setRows] = useState<Settlement[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useLive("settlements", ["settlements"], async () => {
    const { data } = await supabase
      .from("settlements")
      .select("*, orders(order_number)")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false });
    setRows((data as unknown as Settlement[]) ?? []);
    setLoaded(true);
  });

  const open = rows.find((r) => r.id === openId);

  return (
    <div>
      <h1 className="text-xl font-semibold">Settlements</h1>
      <p className="mb-5 text-xs text-muted">The Settlement Agent checks every courier payment against its charges.</p>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="card overflow-x-auto">
          {!loaded ? (
            <p className="p-6 text-center text-xs text-muted">Loading settlements...</p>
          ) : rows.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted">
              No settlements yet. Deliver an order, then use Quick test to send a courier payment.
            </p>
          ) : (
            <table className="w-full text-left">
              <thead className="border-b border-border text-xs text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Order</th>
                  <th className="px-4 py-2 font-medium">Invoice</th>
                  <th className="px-4 py-2 font-medium">Collected</th>
                  <th className="px-4 py-2 font-medium">Charges</th>
                  <th className="px-4 py-2 font-medium">Net received</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setOpenId(r.id)}
                    className={`cursor-pointer hover:bg-green-50 ${openId === r.id ? "bg-green-50" : ""}`}
                  >
                    <td className="px-4 py-2.5 font-medium">{r.orders?.order_number}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{r.invoice_number}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatMoney(r.gross_amount)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatMoney(r.total_charges)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatMoney(r.net_received)}</td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {open ? (
          <SettlementPanel key={open.id} s={open} onClose={() => setOpenId(null)} />
        ) : (
          rows.length > 0 && <p className="text-xs text-muted">Select a settlement to see each charge.</p>
        )}
      </div>
    </div>
  );
}

function SettlementPanel({ s, onClose }: { s: Settlement; onClose: () => void }) {
  const { store, supabase } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError("");
    // The storage policies allow insert but not update, so each upload gets a fresh name.
    const path = `${store.id}/${s.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const up = await supabase.storage.from("invoices").upload(path, file);
    if (up.error) {
      setError(up.error.message);
      setBusy(false);
      return;
    }
    const { error } = await supabase.from("settlements").update({ invoice_path: path }).eq("id", s.id);
    if (error) setError(error.message);
    setBusy(false);
  }

  async function openInvoice() {
    if (!s.invoice_path) return;
    const { data, error } = await supabase.storage.from("invoices").createSignedUrl(s.invoice_path, 300);
    if (error) return setError(error.message);
    setLink(data.signedUrl);
    window.open(data.signedUrl, "_blank", "noopener");
  }

  return (
    <section className="card h-fit p-5">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <h2 className="text-sm font-semibold">
            {s.orders?.order_number} · {s.invoice_number}
          </h2>
          <p className="text-xs text-muted">{s.invoice_date}</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="text-muted hover:text-text">
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>

      <dl className="space-y-1">
        <Row label="Collected from customer" value={formatMoney(s.gross_amount)} />
        {(s.charges ?? []).map((c) => (
          <Row key={c.label} label={c.label} value={`- ${formatMoney(c.amount)}`} muted />
        ))}
        <div className="border-t border-border pt-1">
          <Row label="Expected net" value={formatMoney(s.net_expected)} />
        </div>
        <Row label="Net received" value={formatMoney(s.net_received)} />
        <Row label="Difference" value={formatMoney(s.difference)} strong={s.status === "mismatch"} />
      </dl>
      <div className="mt-2">
        <StatusBadge status={s.status} />
      </div>

      {s.summary && (
        <div className="mt-4 rounded-lg bg-green-50 p-3">
          <div className="mb-1 text-xs font-medium">Settlement Agent</div>
          <p className="whitespace-pre-wrap text-xs">{s.summary}</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className={`btn btn-secondary cursor-pointer ${busy ? "opacity-50" : ""}`}>
          <Paperclip size={16} strokeWidth={1.75} />
          {busy ? "Uploading..." : s.invoice_path ? "Replace invoice" : "Attach invoice"}
          <input
            type="file"
            className="hidden"
            disabled={busy}
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
        </label>
        {s.invoice_path && (
          <button className="text-xs text-green-700 hover:underline" onClick={openInvoice}>
            Download {s.invoice_path.split("/").pop()?.replace(/^\d+-/, "")}
          </button>
        )}
      </div>
      {link && <p className="mt-1 text-xs text-muted">Signed link opened. It expires in 5 minutes.</p>}
      {error && <p className="mt-2 text-xs text-red-800">{error}</p>}
    </section>
  );
}

function Row({ label, value, muted, strong }: { label: string; value: string; muted?: boolean; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={muted ? "pl-3 text-muted" : ""}>{label}</dt>
      <dd className={`${muted ? "text-muted" : ""} ${strong ? "font-semibold text-amber-800" : ""}`}>{value}</dd>
    </div>
  );
}
