-- ============================================================================
-- ODM'S SHOPPING — Migration 004 : livreurs et suivi en direct
-- À exécuter UNE FOIS dans Supabase > SQL Editor, après la 003.
-- Relançable sans risque. Ne supprime aucune donnée.
-- ============================================================================
begin;

-- ─── 1. Les livreurs ────────────────────────────────────────────────────────
create table if not exists public.delivery_agents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.delivery_agents
  add column if not exists name text not null default 'Livreur',
  add column if not exists phone text not null default '',
  add column if not exists vehicle text not null default 'moto',
  add column if not exists is_active boolean not null default true,
  -- Lien secret du livreur : 64 caractères tirés au hasard, remplaçable à tout moment.
  add column if not exists token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  add column if not exists online boolean not null default false,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists accuracy real,
  add column if not exists heading real,
  add column if not exists speed real,
  add column if not exists seen_at timestamptz;
create unique index if not exists delivery_agents_token on public.delivery_agents (token);

alter table public.delivery_agents enable row level security;
drop policy if exists "Admin gère les livreurs" on public.delivery_agents;
create policy "Admin gère les livreurs" on public.delivery_agents
  for all using (public.is_admin()) with check (public.is_admin());

-- ─── 2. La commande sait qui la livre ───────────────────────────────────────
alter table public.orders
  add column if not exists delivery_agent_id uuid references public.delivery_agents(id) on delete set null,
  add column if not exists delivery_issue text;
create index if not exists idx_orders_delivery_agent on public.orders (delivery_agent_id) where delivery_agent_id is not null;

-- ─── 3. La page du livreur : son lien ouvre ses courses, et rien d'autre ────
create or replace function public.courier_id(p_token text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from delivery_agents where length(p_token) >= 32 and token = p_token and is_active;
$$;
revoke all on function public.courier_id(text) from public, anon, authenticated;

create or replace function public.courier_home(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_id uuid := public.courier_id(p_token);
begin
  if v_id is null then return null; end if;
  return jsonb_build_object(
    'courier', (select jsonb_build_object('name', name, 'vehicle', vehicle, 'online', online) from delivery_agents where id = v_id),
    'orders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'order_number', o.order_number, 'order_status', o.order_status, 'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
        'delivery_city', o.delivery_city, 'delivery_district', o.delivery_district, 'delivery_address_details', o.delivery_address_details,
        'delivery_landmark', o.delivery_landmark, 'delivery_latitude', o.delivery_latitude, 'delivery_longitude', o.delivery_longitude,
        'customer_note', o.customer_note, 'payment_method', o.payment_method, 'payment_status', o.payment_status, 'total_amount', o.total_amount,
        'delivery_issue', o.delivery_issue, 'created_at', o.created_at,
        'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'product_name', i.product_name, 'product_image_url', i.product_image_url,
                                   'color', i.color, 'size', i.size, 'quantity', i.quantity)) from order_items i where i.order_id = o.id), '[]'::jsonb)
      ) order by o.created_at)
      from orders o where o.delivery_agent_id = v_id
        and (o.order_status in ('confirmed', 'preparing', 'shipped', 'out_for_delivery')
          or (o.order_status = 'delivered' and exists (select 1 from order_tracking t where t.order_id = o.id and t.status = 'delivered'
              and t.created_at >= date_trunc('day', now() at time zone 'Africa/Libreville') at time zone 'Africa/Libreville')))), '[]'::jsonb));
end $$;

create or replace function public.courier_ping(p_token text, p_lat double precision, p_lng double precision,
  p_accuracy real default null, p_heading real default null, p_speed real default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid := public.courier_id(p_token);
begin
  if v_id is null or p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then return false; end if;
  update delivery_agents set latitude = p_lat, longitude = p_lng, accuracy = p_accuracy, heading = p_heading, speed = p_speed,
    online = true, seen_at = now() where id = v_id;
  return true;
end $$;

-- Fin de tournée : sa position est effacée.
create or replace function public.courier_stop(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid := public.courier_id(p_token);
begin
  if v_id is null then return false; end if;
  update delivery_agents set online = false, latitude = null, longitude = null, accuracy = null, heading = null, speed = null, seen_at = now() where id = v_id;
  return true;
end $$;

create or replace function public.courier_update(p_token text, p_order uuid, p_action text, p_note text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid := public.courier_id(p_token); v_status text;
begin
  if v_id is null then return false; end if;
  select order_status into v_status from orders where id = p_order and delivery_agent_id = v_id for update;
  if not found or v_status not in ('confirmed', 'preparing', 'shipped', 'out_for_delivery') then return false; end if;

  if p_action = 'start' then
    update orders set order_status = 'out_for_delivery', delivery_issue = null, updated_at = now() where id = p_order;
    if v_status <> 'out_for_delivery' then
      insert into order_tracking (order_id, status, message) values (p_order, 'out_for_delivery', 'Votre livreur est en route.');
    end if;
  elsif p_action = 'delivered' then
    update orders set order_status = 'delivered', delivery_issue = null, updated_at = now() where id = p_order;
    insert into order_tracking (order_id, status, message) values (p_order, 'delivered', 'Votre commande a été livrée avec succès.');
  elsif p_action = 'issue' and nullif(btrim(p_note), '') is not null then
    update orders set delivery_issue = left(btrim(p_note), 200), updated_at = now() where id = p_order;
  else return false;
  end if;
  return true;
end $$;

-- ─── 4. Le client : suivi en direct et position partagée ────────────────────
-- Même contrôle qu'avant (numéro ET contact). Le livreur n'est visible que
-- pendant la livraison, par son prénom, et si sa position a moins de 10 minutes.
create or replace function public.track_order(p_number text, p_contact text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_order orders%rowtype; v_contact text := lower(btrim(coalesce(p_contact, '')));
        v_digits text := regexp_replace(coalesce(p_contact, ''), '[^0-9]', '', 'g');
begin
  select * into v_order from orders where order_number = upper(btrim(p_number));
  if not found then return null; end if;
  if not (
    coalesce(v_order.user_id = auth.uid(), false) or public.is_admin()
    -- Sans email enregistré, la comparaison doit donner « faux », jamais « inconnu ».
    or (v_contact <> '' and coalesce(lower(v_order.customer_email) = v_contact, false))
    or (length(v_digits) >= 8 and right(regexp_replace(v_order.customer_phone, '[^0-9]', '', 'g'), 8) = right(v_digits, 8))
  ) then return null; end if;

  return (to_jsonb(v_order) - 'admin_note' - 'user_id' - 'delivery_agent_id' - 'delivery_issue') || jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at) from order_items i where i.order_id = v_order.id), '[]'::jsonb),
    'tracking', coalesce((select jsonb_agg(jsonb_build_object('status', t.status, 'message', t.message, 'created_at', t.created_at) order by t.created_at)
                          from order_tracking t where t.order_id = v_order.id), '[]'::jsonb),
    'courier', (select jsonb_build_object('name', split_part(btrim(a.name), ' ', 1), 'vehicle', a.vehicle)
                  || case when a.online and a.seen_at > now() - interval '10 minutes'
                          then jsonb_build_object('latitude', a.latitude, 'longitude', a.longitude, 'heading', a.heading, 'seen_at', a.seen_at)
                          else '{}'::jsonb end
                from delivery_agents a where a.id = v_order.delivery_agent_id and a.is_active and v_order.order_status = 'out_for_delivery'));
end $$;

create or replace function public.share_position(p_number text, p_contact text, p_lat double precision, p_lng double precision)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  -- Au Gabon uniquement, et seulement avec le droit de suivre cette commande.
  if p_lat is null or p_lng is null or p_lat not between -4.2 and 2.5 or p_lng not between 8.4 and 14.7 then return false; end if;
  if public.track_order(p_number, p_contact) is null then return false; end if;
  update orders set delivery_latitude = p_lat, delivery_longitude = p_lng, updated_at = now()
    where order_number = upper(btrim(p_number)) and order_status not in ('delivered', 'cancelled', 'returned');
  return found;
end $$;

do $$ declare f text; begin
  foreach f in array array['courier_home(text)', 'courier_ping(text, double precision, double precision, real, real, real)', 'courier_stop(text)',
    'courier_update(text, uuid, text, text)', 'track_order(text, text)', 'share_position(text, text, double precision, double precision)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

-- ─── 5. Mises à jour instantanées sur l'écran de l'administrateur ───────────
do $$ declare t text; begin
  foreach t in array array['delivery_agents', 'orders'] loop
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
      and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;
