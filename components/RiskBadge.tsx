import { Pill } from "./StatusBadge";

const MAP = {
  low: { label: "Low risk", cls: "bg-gray-100 text-gray-600" },
  medium: { label: "Medium risk", cls: "bg-amber-100 text-amber-800" },
  high: { label: "High risk", cls: "bg-red-100 text-red-800" },
};

export default function RiskBadge({ level }: { level: string | null }) {
  if (!level || !(level in MAP)) return <span className="text-xs text-muted">Not reviewed</span>;
  const r = MAP[level as keyof typeof MAP];
  return <Pill cls={r.cls}>{r.label}</Pill>;
}
