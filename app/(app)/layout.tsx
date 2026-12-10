import { redirect } from "next/navigation";
import { getUserAndStore } from "@/lib/supabase/server";
import { Providers } from "@/components/Providers";
import Sidebar from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, store } = await getUserAndStore();
  if (!user) redirect("/login");
  if (!store) {
    return (
      <main className="p-6 text-sm">
        Could not load your store. Check that <code>supabase/schema.sql</code> has been run.
      </main>
    );
  }

  return (
    <Providers store={store} email={user.email ?? ""}>
      <div className="min-h-screen md:pl-64">
        <Sidebar />
        <main className="p-6">{children}</main>
      </div>
    </Providers>
  );
}
