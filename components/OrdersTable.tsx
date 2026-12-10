"use client";

import Link from "next/link";
import StatusBadge from "./StatusBadge";
import RiskBadge from "./RiskBadge";
import { formatMoney, timeAgo, type Order } from "@/lib/orders";

export default function OrdersTable({ orders, compact }: { orders: Order[]; compact?: boolean }) {
  if (!orders.length) {
    return <p className="p-6 text-center text-xs text-muted">No orders yet. Use Quick test to send one.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-border text-xs text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Order</th>
            <th className="px-4 py-2 font-medium">Customer</th>
            {!compact && <th className="px-4 py-2 font-medium">Product</th>}
            <th className="px-4 py-2 font-medium">Total</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Risk</th>
            {!compact && <th className="px-4 py-2 font-medium">Address</th>}
            <th className="px-4 py-2 font-medium">Created</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {orders.map((o) => (
            <tr key={o.id} className="hover:bg-green-50">
              <td className="px-4 py-2.5 font-medium">
                <Link href={`/orders/${o.id}`} className="text-green-700 hover:underline">
                  {o.order_number}
                </Link>
              </td>
              <td className="px-4 py-2.5 whitespace-nowrap">{o.customer_name}</td>
              {!compact && <td className="px-4 py-2.5">{o.product_name}</td>}
              <td className="px-4 py-2.5 whitespace-nowrap">{formatMoney(o.total_amount, o.currency)}</td>
              <td className="px-4 py-2.5">
                <StatusBadge status={o.status} />
              </td>
              <td className="px-4 py-2.5">
                <RiskBadge level={o.risk_level} />
              </td>
              {!compact && <td className="px-4 py-2.5">{o.address_score}/100</td>}
              <td className="px-4 py-2.5 whitespace-nowrap text-xs text-muted">{timeAgo(o.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
