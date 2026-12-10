"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Receipt,
  Settings,
  X,
} from "lucide-react";
import { useApp } from "./Providers";
import QuickTest from "./QuickTest";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/orders", label: "Orders", icon: Package },
  { href: "/simulator", label: "WhatsApp Simulator", icon: MessageCircle },
  { href: "/knowledge", label: "Knowledge", icon: BookOpen },
  { href: "/settlements", label: "Settlements", icon: Receipt },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const { store, email, supabase } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <div className="flex items-center justify-between border-b border-border px-4 py-3 md:hidden">
        <StoreName name={store.name} />
        <button className="btn btn-secondary h-8 px-2" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X size={16} /> : <Menu size={16} />}
        </button>
      </div>

      <aside
        className={`${open ? "flex" : "hidden"} fixed inset-y-0 left-0 z-20 w-64 flex-col border-r border-border bg-white md:flex`}
      >
        <div className="px-4 pt-5 pb-4">
          <StoreName name={store.name} />
        </div>
        <nav className="px-2">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${
                  active ? "bg-green-50 font-medium text-green-700" : "text-text hover:bg-green-50"
                }`}
              >
                <Icon size={16} strokeWidth={1.75} className={active ? "text-green-600" : "text-muted"} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mx-4 my-3 border-t border-border" />
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          <QuickTest onAction={() => setOpen(false)} />
        </div>
        <div className="border-t border-border px-4 py-3">
          <div className="truncate text-xs text-muted">{email}</div>
          <button onClick={logout} className="mt-1 flex items-center gap-1.5 text-xs text-text hover:text-green-700">
            <LogOut size={14} strokeWidth={1.75} /> Log out
          </button>
        </div>
      </aside>
    </>
  );
}

function StoreName({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="h-2 w-2 rounded-full bg-green-600" />
      <span className="font-semibold">{name}</span>
    </div>
  );
}
