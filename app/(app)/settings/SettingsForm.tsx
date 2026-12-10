"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { useApp } from "@/components/Providers";

const HOOKS = [
  { path: "/webhook/order-created", by: "Database trigger on orders insert" },
  { path: "/webhook/customer-message", by: "Database trigger on customer messages insert" },
  { path: "/webhook/courier-payment", by: "Next.js route /api/simulate/payment" },
];

export default function SettingsForm({ n8nConfigured }: { n8nConfigured: boolean }) {
  const { store, supabase } = useApp();
  const router = useRouter();
  const [name, setName] = useState(store.name);
  const [voice, setVoice] = useState(store.brand_voice);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    const { error } = await supabase
      .from("stores")
      .update({ name: name.trim() || "My Store", brand_voice: voice.trim() })
      .eq("id", store.id);
    setBusy(false);
    if (error) return setNote({ text: error.message, error: true });
    setNote({ text: "Saved. Agents use the new voice from the next message." });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="card p-5">
        <h2 className="mb-4 text-sm font-semibold">Store</h2>
        <label className="mb-1 block text-xs font-medium">Store name</label>
        <input className="input mb-3" value={name} onChange={(e) => setName(e.target.value)} />
        <label className="mb-1 block text-xs font-medium">Brand voice</label>
        <textarea className="input" rows={3} value={voice} onChange={(e) => setVoice(e.target.value)} />
        <p className="mt-1 text-xs text-muted">Every agent reads this before writing to a customer.</p>
        <button className="btn btn-primary mt-4" disabled={busy}>
          {busy ? "Saving..." : "Save"}
        </button>
        {note && <p className={`mt-2 text-xs ${note.error ? "text-red-800" : "text-green-700"}`}>{note.text}</p>}
      </form>

      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold">Store id</h2>
        <p className="mb-3 text-xs text-muted">Paste this into defaultStoreId in the n8n Config node.</p>
        <div className="flex gap-2">
          <input className="input font-mono text-xs" readOnly value={store.id} />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(store.id);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check size={16} strokeWidth={1.75} /> : <Copy size={16} strokeWidth={1.75} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-semibold">Agent connections</h2>
        <ul className="mb-3 space-y-1.5">
          {HOOKS.map((h) => (
            <li key={h.path} className="flex flex-wrap justify-between gap-2">
              <code className="text-xs">{h.path}</code>
              <span className="text-xs text-muted">{h.by}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs">
          N8N_BASE_URL:{" "}
          {n8nConfigured ? (
            <span className="text-green-700">set</span>
          ) : (
            <span className="text-amber-800">not set (courier payments will fail)</span>
          )}
        </p>
        <p className="mt-2 text-xs text-muted">
          If new orders do not move, check that the n8n workflow is active and the Vault secrets are set.
        </p>
      </section>
    </div>
  );
}
