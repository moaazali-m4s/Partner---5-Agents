import { BookOpen, CircleAlert } from "lucide-react";
import { agentName, describeEvent } from "@/lib/agents";
import { clockTime } from "@/lib/orders";

export type TimelineItem = {
  id: string;
  at: string;
  agent: string;
  title: string;
  text?: string | null;
  objection?: { type: string; usedKnowledge: boolean; titles?: string[] };
};

export function eventToItem(e: {
  id: string;
  agent: string;
  event_type: string;
  detail: Record<string, unknown> | null;
  created_at: string;
}): TimelineItem {
  const d = e.detail || {};
  const { title, text } = describeEvent(e);
  const reasons = Array.isArray(d.risk_reasons) && d.risk_reasons.length ? `Reasons: ${d.risk_reasons.join("; ")}` : null;
  return {
    id: e.id,
    at: e.created_at,
    agent: e.agent,
    title: e.event_type === "intake_review" && d.risk_level ? `${title}: ${d.risk_level} risk` : title,
    text: [text, reasons].filter(Boolean).join(" ") || null,
    objection:
      e.agent === "objection" && (e.event_type === "objection_answered" || e.event_type === "escalated")
        ? {
            type: String(d.objection_type ?? "other"),
            usedKnowledge: !!d.used_knowledge,
            titles: Array.isArray(d.knowledge_titles) ? (d.knowledge_titles as string[]) : undefined,
          }
        : undefined,
  };
}

export default function Timeline({ items }: { items: TimelineItem[] }) {
  if (!items.length) {
    return <p className="p-6 text-center text-xs text-muted">No agent activity yet. The agents start when the order is saved.</p>;
  }
  return (
    <ol className="relative px-5 py-4">
      {items.map((it, i) => (
        <li key={it.id} className="relative pb-5 pl-6 last:pb-0">
          {i < items.length - 1 && <span className="absolute top-3 left-[5px] h-full w-px bg-border" />}
          <span className="absolute top-1.5 left-0 h-[11px] w-[11px] rounded-full border-2 border-green-600 bg-white" />
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs font-medium">{agentName(it.agent)}</span>
            <span className="text-xs text-muted">{clockTime(it.at)}</span>
          </div>
          <p className="font-medium">{it.title}</p>
          {it.text && <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted">{it.text}</p>}
          {it.objection && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">{it.objection.type}</span>
              {it.objection.usedKnowledge ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-green-700">
                  <BookOpen size={12} strokeWidth={1.75} /> Used knowledge
                  {it.objection.titles?.length ? `: ${it.objection.titles.join(", ")}` : ""}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                  <CircleAlert size={12} strokeWidth={1.75} /> No matching knowledge
                </span>
              )}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
