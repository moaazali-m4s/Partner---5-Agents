"use client";

import { useEffect, useRef } from "react";
import { useApp } from "@/components/Providers";

// Calls `reload` on mount and again (debounced) whenever any of the given tables change for this store.
export function useLive(name: string, tables: string[], reload: () => void) {
  const { supabase, store } = useApp();
  const ref = useRef(reload);
  ref.current = reload;

  useEffect(() => {
    ref.current();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const ch = supabase.channel(`live-${name}`);
    for (const table of tables) {
      ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `store_id=eq.${store.id}` }, () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => ref.current(), 250);
      });
    }
    ch.subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, store.id, name, tables.join(",")]);
}
