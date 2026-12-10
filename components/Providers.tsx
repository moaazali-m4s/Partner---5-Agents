"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Store } from "@/lib/supabase/server";

type Ctx = {
  store: Store;
  email: string;
  supabase: ReturnType<typeof createClient>;
  draft: string;
  setDraft: (text: string) => void;
};

const AppContext = createContext<Ctx | null>(null);

// One browser client for the whole app so Realtime keeps a single socket.
export function Providers({ store, email, children }: { store: Store; email: string; children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [draft, setDraft] = useState("");
  return <AppContext.Provider value={{ store, email, supabase, draft, setDraft }}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside Providers");
  return ctx;
}
