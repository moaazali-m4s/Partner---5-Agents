import { Inbox, MapPin, MessageSquareText, PenLine, Wallet } from "lucide-react";
import { AGENTS, describeEvent } from "@/lib/agents";
import { timeAgo } from "@/lib/orders";

export type EventRow = {
  id: string;
  order_id: string;
  agent: string;
  event_type: string;
  detail: Record<string, unknown> | null;
  created_at: string;
  orders?: { order_number: string | null } | null;
};

const ICONS = { intake: Inbox, designer: PenLine, objection: MessageSquareText, address: MapPin, settlement: Wallet } as const;

export default function AgentCards({ todayEvents }: { todayEvents: EventRow[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {AGENTS.map((a) => {
        const mine = todayEvents.filter((e) => e.agent === a.key);
        const latest = mine[0];
        const Icon = ICONS[a.key as keyof typeof ICONS];
        return (
          <div key={a.key} className={`card p-4 ${latest ? "border-green-200" : ""}`}>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-50">
                <Icon size={16} strokeWidth={1.75} className="text-green-600" />
              </span>
              <span className="font-semibold">{a.name}</span>
            </div>
            <p className="mt-2 text-xs text-muted">{a.job}</p>
            <div className="mt-3 text-xl font-semibold">{mine.length}</div>
            <div className="text-xs text-muted">actions today</div>
            <p className="mt-2 truncate text-xs" title={latest ? describeEvent(latest).title : undefined}>
              {latest ? (
                <>
                  {describeEvent(latest).title} <span className="text-muted">· {timeAgo(latest.created_at)}</span>
                </>
              ) : (
                <span className="text-muted">Waiting for work</span>
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}
