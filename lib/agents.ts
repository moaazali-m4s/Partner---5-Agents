export type AgentKey = "intake" | "designer" | "objection" | "address" | "settlement" | "followup" | "system";

export const AGENTS: { key: AgentKey; name: string; job: string }[] = [
  { key: "intake", name: "Order Intake", job: "Reviews each order, scores risk, picks the language." },
  { key: "designer", name: "Reply Designer", job: "Writes the confirmation in your brand voice." },
  { key: "objection", name: "Objection Handler", job: "Answers doubts from your knowledge base." },
  { key: "address", name: "Address Agent", job: "Collects a complete delivery address." },
  { key: "settlement", name: "Settlement Agent", job: "Checks courier payments and explains charges." },
];

export const AGENT_NAMES: Record<string, string> = {
  intake: "Order Intake Agent",
  designer: "Reply Designer",
  objection: "Objection Handler",
  address: "Address Agent",
  settlement: "Settlement Agent",
  followup: "Follow-up",
  system: "System",
};

export function agentName(key: string | null | undefined) {
  return (key && AGENT_NAMES[key]) || "Agent";
}

// Plain sentence for an agent_events row, used by the feed, cards and timeline.
export function describeEvent(e: { agent: string; event_type: string; detail: Record<string, unknown> | null }) {
  const d = e.detail || {};
  const text = typeof d.summary === "string" ? d.summary : typeof d.note === "string" ? d.note : null;
  const labels: Record<string, string> = {
    intake_review: "Reviewed the order",
    confirmation_designed: "Sent the order confirmation",
    order_confirmed: "Customer confirmed the order",
    order_cancelled: "Customer cancelled the order",
    objection_answered: "Answered a customer question",
    escalated: "Handed the order to a human",
    address_requested: "Asked for missing address details",
    address_verified: "Address verified",
    settlement_matched: "Courier payment matched",
    settlement_mismatch: "Courier payment did not match",
    followup_sent: "Sent a reminder",
    already_processed: "Replied that the order is already processed",
    fulfilled: "Marked fulfilled",
    delivered: "Marked delivered",
  };
  return { title: labels[e.event_type] || e.event_type.replaceAll("_", " "), text };
}
