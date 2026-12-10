create extension if not exists pgcrypto;
create extension if not exists vector with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Stores: one per owner. brand_voice is read by the agents.
create table stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'My Store',
  brand_voice text not null default 'Polite and brief. Address the customer as Sir or Madam.',
  shopify_domain text,
  created_at timestamptz not null default now()
);

-- Orders
create table orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  shopify_order_id text,
  order_number text,
  customer_name text,
  customer_phone text,
  product_name text,
  item_number text,
  quantity int not null default 1,
  total_amount numeric(12,2) not null default 0,
  currency text not null default 'PKR',
  address_raw jsonb,
  house_number text,
  street text,
  block text,
  area text,
  landmark text,
  city text,
  address_score int not null default 0,
  risk_level text check (risk_level in ('low','medium','high')),
  risk_reasons jsonb,
  preferred_language text,
  status text not null default 'new' check (status in (
    'new','confirmation_sent','address_pending','address_verified',
    'needs_human','cancelled','fulfilled','delivered',
    'settled','payment_mismatch'
  )),
  shopify_sync_status text not null default 'pending',
  followup_count int not null default 0,
  confirmed_at timestamptz,
  address_verified_at timestamptz,
  cancelled_at timestamptz,
  fulfilled_at timestamptz,
  delivered_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_store_created on orders(store_id, created_at desc);
create index orders_status_updated on orders(status, updated_at);

-- Chat messages (customer chat plus internal notes)
create table messages (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  role text not null check (role in ('customer','agent','system')),
  agent text check (agent in ('designer','address','objection','settlement','followup')),
  visibility text not null default 'customer' check (visibility in ('customer','internal')),
  body text not null,
  button_id text,
  buttons jsonb,
  created_at timestamptz not null default now()
);
create index messages_order_created on messages(order_id, created_at);

-- Agent activity log (feeds the timeline and the agent cards)
create table agent_events (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  agent text not null,   -- intake, designer, address, objection, settlement, followup, system
  event_type text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index events_order_created on agent_events(order_id, created_at);

-- Courier settlements
create table settlements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  invoice_number text,
  invoice_date date,
  gross_amount numeric(12,2),
  charges jsonb,
  total_charges numeric(12,2),
  net_expected numeric(12,2),
  net_received numeric(12,2),
  difference numeric(12,2),
  status text check (status in ('matched','mismatch')),
  summary text,
  invoice_path text,
  received_at timestamptz,
  created_at timestamptz not null default now()
);

-- Knowledge base: the store's own policies and answers, searchable by meaning
create table knowledge_base (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  title text not null,
  category text,
  content text not null,
  embedding extensions.vector(768),
  created_at timestamptz not null default now()
);
create index knowledge_embedding_idx on knowledge_base
  using hnsw (embedding extensions.vector_cosine_ops);

create or replace function match_knowledge(
  query_embedding extensions.vector(768),
  match_store uuid,
  match_count int default 4,
  match_threshold float default 0.45
)
returns table (id uuid, title text, category text, content text, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select k.id, k.title, k.category, k.content,
         1 - (k.embedding <=> query_embedding) as similarity
  from knowledge_base k
  where k.store_id = match_store
    and k.embedding is not null
    and 1 - (k.embedding <=> query_embedding) > match_threshold
  order by k.embedding <=> query_embedding
  limit match_count;
$$;

-- Row level security: an owner only sees and edits their own store
alter table stores enable row level security;
alter table orders enable row level security;
alter table messages enable row level security;
alter table agent_events enable row level security;
alter table settlements enable row level security;
alter table knowledge_base enable row level security;

create policy "owner manages own store" on stores
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owner reads orders" on orders
  for select using (store_id in (select id from stores where owner_id = auth.uid()));
create policy "owner inserts orders" on orders
  for insert with check (store_id in (select id from stores where owner_id = auth.uid()));
create policy "owner updates orders" on orders
  for update using (store_id in (select id from stores where owner_id = auth.uid()));

create policy "owner reads messages" on messages
  for select using (store_id in (select id from stores where owner_id = auth.uid()));
create policy "owner sends customer messages" on messages
  for insert with check (role = 'customer'
    and store_id in (select id from stores where owner_id = auth.uid()));

create policy "owner reads events" on agent_events
  for select using (store_id in (select id from stores where owner_id = auth.uid()));
create policy "owner reads settlements" on settlements
  for select using (store_id in (select id from stores where owner_id = auth.uid()));
create policy "owner updates settlements" on settlements
  for update using (store_id in (select id from stores where owner_id = auth.uid()));

create policy "owner manages knowledge" on knowledge_base
  for all using (store_id in (select id from stores where owner_id = auth.uid()))
  with check (store_id in (select id from stores where owner_id = auth.uid()));

-- Newer Supabase projects do not grant table access to the API roles automatically.
-- RLS above still limits each owner to their own rows; n8n uses service_role.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant execute on function match_knowledge(extensions.vector, uuid, int, float) to authenticated, service_role;

-- Realtime
alter publication supabase_realtime add table orders, messages, agent_events, settlements;

-- Triggers: saving data starts the agents.
-- The n8n URL and shared secret are read from Vault (see supabase/secrets.sql).
create or replace function notify_n8n() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  base text;
  secret text;
  hook_path text;
begin
  select decrypted_secret into base from vault.decrypted_secrets where name = 'n8n_base_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'webhook_secret';
  if base is null then return new; end if;
  if tg_table_name = 'orders' then hook_path := '/webhook/order-created';
  else hook_path := '/webhook/customer-message';
  end if;
  perform net.http_post(
    url := base || hook_path,
    body := jsonb_build_object('type', tg_op, 'table', tg_table_name, 'record', to_jsonb(new)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', coalesce(secret, '')),
    timeout_milliseconds := 5000
  );
  return new;
end $$;

create trigger orders_start_agents after insert on orders
  for each row when (new.status = 'new') execute function notify_n8n();
create trigger messages_start_agents after insert on messages
  for each row when (new.role = 'customer') execute function notify_n8n();

-- Storage bucket for courier invoices (private)
insert into storage.buckets (id, name, public) values ('invoices', 'invoices', false)
on conflict (id) do nothing;
create policy "owner reads own invoices" on storage.objects
  for select using (bucket_id = 'invoices' and (storage.foldername(name))[1] in (
    select id::text from stores where owner_id = auth.uid()));
create policy "owner uploads own invoices" on storage.objects
  for insert with check (bucket_id = 'invoices' and (storage.foldername(name))[1] in (
    select id::text from stores where owner_id = auth.uid()));

-- Cron: orders that ignored two follow-ups and 45 minutes go to a human
select cron.schedule(
  'escalate-silent-orders', '*/10 * * * *',
  $$ update orders set status = 'needs_human', updated_at = now()
     where status in ('confirmation_sent','address_pending')
       and followup_count >= 2
       and updated_at < now() - interval '45 minutes' $$
);
