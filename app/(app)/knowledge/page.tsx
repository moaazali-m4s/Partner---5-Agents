"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useApp } from "@/components/Providers";

type Entry = { id: string; title: string; category: string | null; content: string };
const EMPTY = { id: "", title: "", category: "", content: "" };

export default function KnowledgePage() {
  const { store, supabase } = useApp();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState<"save" | "delete" | "seed" | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);

  async function load() {
    const { data } = await supabase
      .from("knowledge_base")
      .select("id, title, category, content")
      .eq("store_id", store.id)
      .order("created_at");
    setEntries(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function call(kind: "save" | "delete" | "seed", init: RequestInit, url = "/api/knowledge") {
    setBusy(kind);
    setNote(null);
    try {
      const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Request failed");
      await load();
      return json;
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "Request failed", error: true });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const json = await call("save", {
      method: "POST",
      body: JSON.stringify({ id: form.id || undefined, title: form.title, category: form.category, content: form.content }),
    });
    if (json) {
      setForm({ id: json.id, title: json.title, category: json.category ?? "", content: json.content });
      setNote({ text: "Saved and embedded. The Objection Handler uses it from the next message." });
    }
  }

  async function remove() {
    if (!form.id) return;
    const json = await call("delete", { method: "DELETE" }, `/api/knowledge?id=${form.id}`);
    if (json) {
      setForm(EMPTY);
      setNote({ text: "Entry deleted." });
    }
  }

  async function seed() {
    const json = await call("seed", { method: "POST", body: JSON.stringify({ seed: true }) });
    if (json) setNote({ text: `${json.count} starter policies loaded.` });
  }

  return (
    <div>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Knowledge</h1>
          <p className="text-xs text-muted">The Objection Handler answers only from these entries.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => setForm(EMPTY)}>
          <Plus size={16} strokeWidth={1.75} /> New entry
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="card divide-y divide-border">
          {loading && <p className="p-4 text-xs text-muted">Loading entries...</p>}
          {!loading && entries.length === 0 && (
            <div className="p-6 text-center">
              <p className="mb-3">No entries yet. Load the starter policies to give the agents something to answer from.</p>
              <button className="btn btn-primary" onClick={seed} disabled={busy === "seed"}>
                {busy === "seed" ? "Loading..." : "Load starter policies"}
              </button>
            </div>
          )}
          {entries.map((e) => (
            <button
              key={e.id}
              onClick={() => {
                setForm({ id: e.id, title: e.title, category: e.category ?? "", content: e.content });
                setNote(null);
              }}
              className={`block w-full px-4 py-3 text-left hover:bg-green-50 ${form.id === e.id ? "bg-green-50" : ""}`}
            >
              <div className="flex items-center gap-2">
                <span className="font-medium">{e.title}</span>
                {e.category && <span className="text-xs text-muted">{e.category}</span>}
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{e.content}</p>
            </button>
          ))}
        </div>

        <div className="card h-fit p-5">
          <h2 className="mb-4 text-sm font-semibold">{form.id ? "Edit entry" : "New entry"}</h2>
          <label className="mb-1 block text-xs font-medium">Title</label>
          <input className="input mb-3" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <label className="mb-1 block text-xs font-medium">Category</label>
          <input
            className="input mb-3"
            placeholder="delivery, payment, returns..."
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <label className="mb-1 block text-xs font-medium">Content</label>
          <textarea
            className="input"
            rows={7}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />
          <div className="mt-4 flex items-center gap-2">
            <button className="btn btn-primary" onClick={save} disabled={!!busy || !form.title.trim() || !form.content.trim()}>
              {busy === "save" ? "Saving..." : "Save"}
            </button>
            {form.id && (
              <button className="btn btn-secondary" onClick={remove} disabled={!!busy}>
                {busy === "delete" ? "Deleting..." : "Delete"}
              </button>
            )}
          </div>
          {note && <p className={`mt-3 text-xs ${note.error ? "text-red-800" : "text-green-700"}`}>{note.text}</p>}
        </div>
      </div>
    </div>
  );
}
