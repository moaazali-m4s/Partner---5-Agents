# Nightshift

Nightshift handles Shopify orders for stores in Pakistan and India, even at 1 AM. Five AI agents review each order, confirm it with the customer on WhatsApp, answer their doubts from the store's own policies, collect a full address and check the courier's payment. The only human work left is packing the parcel.

## The five agents

| Agent | What it does |
|---|---|
| Order Intake Agent | Reviews every new order, scores the risk, notes why and picks the customer's language. |
| Reply Designer | Writes the order confirmation in the store's brand voice, with Confirm and Cancel buttons. |
| Objection Handler | Answers doubts ("price is too high", "can I return it?") only from the store's knowledge base, then asks again. Hands off to a human when the knowledge base has no answer. |
| Address Agent | After confirmation, collects house number, area and city in a short chat and updates the order. |
| Settlement Agent | When the courier pays, checks every charge and explains the money to the owner. |

All agents work in Roman Urdu, Hindi and English.

## Architecture

```
Quick test / Shopify
   |  insert row into `orders`
   v
Supabase Postgres  --trigger + pg_net-->  n8n /webhook/order-created
   |                                        Intake Agent -> Reply Designer
   |  Realtime                              writes messages + events back to Supabase
   v
Dashboard + WhatsApp simulator (live)

Customer types in simulator
   |  insert row into `messages`
   v
Supabase Postgres  --trigger + pg_net-->  n8n /webhook/customer-message
                                            Confirm / Cancel -> update order
                                            Doubt            -> Objection Handler (OpenAI embedding + match_knowledge)
                                            Confirmed        -> Address Agent

Courier payment  --Next.js /api/simulate/payment-->  n8n /webhook/courier-payment -> Settlement Agent
```

- Frontend: Next.js (App Router), TypeScript, Tailwind, deployed on Vercel
- Data, auth, realtime, vectors, triggers, storage, cron: Supabase
- Agent orchestration: n8n (`n8n/nightshift-workflow.json`)
- AI: OpenAI (chat `gpt-4.1-mini`, embeddings `text-embedding-3-small` at 768 dimensions), both configurable

The browser never calls n8n. Saving an order or a customer message in Postgres is what starts the agents.

## Supabase features used

| Feature | Where |
|---|---|
| **pgvector** | `knowledge_base.embedding` and `match_knowledge()`. The Objection Handler embeds the customer's question and answers only from the matching entries. Edit a policy on the Knowledge page and the next answer changes. |
| **Database triggers + pg_net + Vault** | `notify_n8n()` posts every new order and customer message to n8n. The n8n URL and shared secret live in Vault, not in code. |
| Realtime | Orders, chat, activity feed and agent cards update without refresh. |
| Row Level Security | Each owner sees only their own store, orders, chats and knowledge. |
| Auth | Email and password login; a store is created on first login. |
| Storage | Courier invoices in the private `invoices` bucket, opened with signed URLs. |
| pg_cron | Orders that ignore two reminders for 45 minutes move to "Needs a human". |

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

### Environment variables

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (publishable) key |
| `N8N_BASE_URL` | e.g. `https://yourname.app.n8n.cloud`, no trailing slash |
| `N8N_WEBHOOK_SECRET` | Long random string, same as the Vault secret and the n8n Config node |
| `OPENAI_API_KEY` | Server only, used to embed knowledge entries |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` (must match `embeddingModel` in n8n) |

### Database

1. In Supabase, Authentication > Providers > Email: turn off "Confirm email".
2. Run `supabase/schema.sql` in the SQL editor.
3. Copy `supabase/secrets.sql.example` to `supabase/secrets.sql` (gitignored), fill in the n8n URL and the webhook secret, and run it once.

### n8n

1. Create a workflow, choose Import from file, select `n8n/nightshift-workflow.json`.
2. Open the **Config** node and fill in `supabaseUrl`, `supabaseKey` (service role key), `openaiKey`, `chatModel`, `embeddingModel`, `webhookSecret`, `defaultStoreId` (copy it from the Settings page) and `followupMinutes` (`1` for a quick demo).
3. Activate the workflow. Triggers use the production `/webhook/` URLs.

Every agent is a Code node that calls Supabase REST and the OpenAI API directly. The Message Router loops between the Objection Handler and the Address Agent until one of them finishes the turn, and every flow ends in the same write chain: Result, Patch Order, Insert Message, Log Event, Insert Settlement.

## What is simulated

| Simulated | To make it real |
|---|---|
| WhatsApp (the in-app simulator) | A WhatsApp Business API provider: its inbound webhook inserts into `messages`; the agents' outbound messages are sent by a small worker that reads new agent rows. The agents do not change. |
| Shopify orders (Quick test) | A Shopify `orders/create` webhook route that inserts into `orders`. Write-back of status and address to Shopify (`shopify_sync_status`). |
| Courier payment (Quick test) | The courier's settlement webhook or a daily CSV import posting to `/webhook/courier-payment`. |
