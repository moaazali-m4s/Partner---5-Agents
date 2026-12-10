import { NextResponse } from "next/server";
import { getUserAndStore } from "@/lib/supabase/server";
import { STARTER_KNOWLEDGE } from "@/lib/quicktest";

type Entry = { title: string; category: string; content: string };

const docText = (e: Entry) => `${e.title}\n${e.content}`;

// Must use the same model and dimensions as the Objection Handler's query embedding in n8n.
async function embed(entries: Entry[]): Promise<number[][]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      requests: entries.map((e) => ({
        model: `models/${model}`,
        content: { parts: [{ text: docText(e) }] },
        taskType: "RETRIEVAL_DOCUMENT",
        outputDimensionality: 768,
      })),
    }),
  });
  if (!res.ok) throw new Error(`Gemini embedding failed (${res.status})`);
  const json = (await res.json()) as { embeddings: { values: number[] }[] };
  return json.embeddings.map((e) => e.values);
}

export async function POST(req: Request) {
  const { supabase, user, store } = await getUserAndStore();
  if (!user || !store) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Partial<Entry> & { id?: string; seed?: boolean };

  try {
    if (body.seed) {
      const vectors = await embed(STARTER_KNOWLEDGE);
      const rows = STARTER_KNOWLEDGE.map((e, i) => ({ ...e, store_id: store.id, embedding: JSON.stringify(vectors[i]) }));
      const { error } = await supabase.from("knowledge_base").insert(rows);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, count: rows.length });
    }

    const entry = { title: (body.title || "").trim(), category: (body.category || "").trim(), content: (body.content || "").trim() };
    if (!entry.title || !entry.content) return NextResponse.json({ error: "Title and content are required" }, { status: 400 });
    const [vector] = await embed([entry]);
    const row = { ...entry, store_id: store.id, embedding: JSON.stringify(vector) };

    const query = body.id
      ? supabase.from("knowledge_base").update(row).eq("id", body.id).eq("store_id", store.id)
      : supabase.from("knowledge_base").insert(row);
    const { data, error } = await query.select("id, title, category, content, created_at").single();
    if (error) throw new Error(error.message);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Save failed" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { supabase, user, store } = await getUserAndStore();
  if (!user || !store) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const { error } = await supabase.from("knowledge_base").delete().eq("id", id).eq("store_id", store.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
