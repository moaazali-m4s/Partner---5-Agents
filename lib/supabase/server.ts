import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server components cannot set cookies; middleware refreshes the session instead.
          }
        },
      },
    }
  );
}

export type Store = {
  id: string;
  owner_id: string;
  name: string;
  brand_voice: string;
};

// Every owner has exactly one store. Create it on first visit.
export async function getUserAndStore() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, store: null };

  let { data: store } = await supabase.from("stores").select("*").eq("owner_id", user.id).maybeSingle();
  if (!store) {
    const created = await supabase.from("stores").insert({ owner_id: user.id }).select("*").single();
    store = created.data;
  }
  return { supabase, user, store: store as Store | null };
}
