import { getUserAndStore } from "@/lib/supabase/server";
import SettingsForm from "./SettingsForm";

export default async function SettingsPage() {
  const { store } = await getUserAndStore();
  if (!store) return null;
  return (
    <div className="max-w-2xl">
      <h1 className="mb-5 text-xl font-semibold">Settings</h1>
      <SettingsForm n8nConfigured={!!process.env.N8N_BASE_URL} />
    </div>
  );
}
