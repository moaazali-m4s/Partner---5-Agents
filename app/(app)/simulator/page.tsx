import ChatSimulator from "@/components/ChatSimulator";

export default function SimulatorPage() {
  return (
    <div>
      <h1 className="text-xl font-semibold">WhatsApp Simulator</h1>
      <p className="mb-5 text-xs text-muted">
        You are the customer. Each message you send is saved in Supabase, and a database trigger starts the agents.
      </p>
      <ChatSimulator />
    </div>
  );
}
