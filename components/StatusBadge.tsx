import { Check } from "lucide-react";

const MAP: Record<string, { label: string; cls: string; check?: boolean }> = {
  new: { label: "New", cls: "bg-gray-100 text-gray-600" },
  confirmation_sent: { label: "Awaiting confirmation", cls: "bg-gray-100 text-gray-600" },
  address_pending: { label: "Collecting address", cls: "bg-green-100 text-green-700" },
  address_verified: { label: "Address verified", cls: "bg-green-100 text-green-700", check: true },
  fulfilled: { label: "Fulfilled", cls: "bg-green-100 text-green-700" },
  delivered: { label: "Delivered", cls: "bg-green-100 text-green-700" },
  settled: { label: "Settled", cls: "bg-green-50 text-green-600 border border-green-200" },
  needs_human: { label: "Needs a human", cls: "bg-amber-100 text-amber-800" },
  payment_mismatch: { label: "Payment mismatch", cls: "bg-amber-100 text-amber-800" },
  cancelled: { label: "Cancelled", cls: "bg-red-100 text-red-800" },
  matched: { label: "Matched", cls: "bg-green-50 text-green-600 border border-green-200" },
  mismatch: { label: "Mismatch", cls: "bg-amber-100 text-amber-800" },
};

export function Pill({ cls, children }: { cls: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}>
      {children}
    </span>
  );
}

export default function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] || { label: status, cls: "bg-gray-100 text-gray-600" };
  return (
    <Pill cls={s.cls}>
      {s.check && <Check size={12} strokeWidth={2} />}
      {s.label}
    </Pill>
  );
}
