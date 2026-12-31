-- ============================================================================
-- ODM'S SHOPPING — Migration 001 : sécurité + commandes
-- À exécuter UNE FOIS dans Supabase > SQL Editor, après supabase-schema.sql.
-- Le script peut être relancé sans risque. Il ne supprime aucune donnée.
-- ============================================================================
begin;

-- ─── 1. Profils : un client ne peut plus changer son propre rôle ────────────
create or replace function public.is_super_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'super_admin');
$$;

create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  -- auth.uid() est vide dans le SQL Editor et côté service_role : autorisé.
  if auth.uid() is null then return new; end if;
  if new.role is distinct from old.role and not public.is_super_admin() then
    raise exception 'Seul un super administrateur peut changer un rôle.' using errcode = '42501';
  end if;
  if new.is_active is distinct from old.is_active and not public.is_admin() then
    raise exception 'Action réservée aux administrateurs.' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- L'insertion d'un profil passe par le trigger d'inscription uniquement :
-- un admin simple ne doit pas pouvoir créer un super_admin par insertion.
drop policy if exists "Admin tout" on public.profiles;
drop policy if exists "Admin modifie les profils" on public.profiles;
create policy "Admin modifie les profils" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- Le téléphone saisi à l'inscription est maintenant conservé.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, first_name, last_name, phone, avatar_url)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'first_name', new.raw_user_meta_data->>'given_name',
             split_part(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), ' ', 1)),
    coalesce(new.raw_user_meta_data->>'last_name', new.raw_user_meta_data->>'family_name'),
    nullif(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  );
  return new;
end $$;

-- ─── 2. Commandes : création uniquement par la fonction create_order ────────
-- Le navigateur n'envoie que des identifiants et des quantités ; les prix, la
-- livraison, le stock et le statut de paiement sont décidés ici.
drop policy if exists "Créer une commande" on public.orders;

create or replace function public.setting_numeric(p_key text, p_default numeric)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  select btrim(value #>> '{}', '" ') into v from public.settings where key = p_key;
  return coalesce(nullif(v, '')::numeric, p_default);
exception when others then return p_default;
end $$;
revoke all on function public.setting_numeric(text, numeric) from public, anon, authenticated;

create or replace function public.create_order(p_customer jsonb, p_address jsonb, p_payment jsonb, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order uuid; v_number text; v_line record; v_product products%rowtype; v_variant product_variants%rowtype;
  v_unit numeric; v_subtotal numeric := 0; v_fee numeric; v_method text := p_payment->>'method';
  v_name text := btrim(coalesce(p_customer->>'name', ''));
  v_phone text := regexp_replace(coalesce(p_customer->>'phone', ''), '[^0-9+]', '', 'g');
  v_lines jsonb := '[]'::jsonb; v_try int := 0;
begin
  if length(v_name) < 2 or length(v_name) > 160 then raise exception 'Nom invalide.' using errcode = 'P0001'; end if;
  if length(v_phone) < 8 or length(v_phone) > 20 then raise exception 'Numéro de téléphone invalide.' using errcode = 'P0001'; end if;
  if coalesce(btrim(p_address->>'city'), '') = '' or coalesce(btrim(p_address->>'district'), '') = '' then
    raise exception 'Adresse de livraison incomplète.' using errcode = 'P0001'; end if;
  if v_method is null or v_method not in ('cash_on_delivery', 'airtel_money', 'moov_money') then
    raise exception 'Moyen de paiement invalide.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Votre panier est vide ou trop grand.' using errcode = 'P0001'; end if;

  -- Lignes regroupées et triées : même ordre de verrouillage pour tous.
  for v_line in
    select (i->>'product_id')::uuid as product_id, nullif(i->>'variant_id', '')::uuid as variant_id,
           sum((i->>'quantity')::int)::int as quantity, min((i->>'quantity')::int) as min_quantity
    from jsonb_array_elements(p_items) i group by 1, 2 order by 1, 2
  loop
    if v_line.min_quantity < 1 or v_line.quantity > 100 then raise exception 'Quantité invalide.' using errcode = 'P0001'; end if;

    select * into v_product from products where id = v_line.product_id and status = 'active' for update;
    if not found then raise exception 'Un article de votre panier n''est plus disponible.' using errcode = 'P0001'; end if;
    v_unit := v_product.current_price;
    v_variant := null;

    if v_line.variant_id is not null then
      select * into v_variant from product_variants
        where id = v_line.variant_id and product_id = v_product.id for update;
      if not found then raise exception 'L''option choisie pour « % » n''existe plus.', v_product.name using errcode = 'P0001'; end if;
      if v_variant.stock_quantity < v_line.quantity then
        raise exception 'Stock insuffisant pour « % » : % disponible(s).', v_product.name, v_variant.stock_quantity using errcode = 'P0001'; end if;
      v_unit := v_unit + v_variant.price_adjustment;
      update product_variants set stock_quantity = stock_quantity - v_line.quantity where id = v_variant.id;
    else
      if exists (select 1 from product_variants where product_id = v_product.id) then
        raise exception 'Choisissez une taille ou une couleur pour « % ».', v_product.name using errcode = 'P0001'; end if;
      if v_product.stock_quantity < v_line.quantity then
        raise exception 'Stock insuffisant pour « % » : % disponible(s).', v_product.name, v_product.stock_quantity using errcode = 'P0001'; end if;
    end if;

    v_unit := greatest(v_unit, 0);
    update products set stock_quantity = greatest(stock_quantity - v_line.quantity, 0) where id = v_product.id;
    v_subtotal := v_subtotal + v_unit * v_line.quantity;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id, 'variant_id', v_variant.id, 'name', v_product.name, 'image', v_product.main_image_url,
      'color', v_variant.color, 'size', v_variant.size, 'unit', v_unit, 'quantity', v_line.quantity);
  end loop;

  v_fee := case when v_subtotal >= setting_numeric('free_delivery_threshold', 100000) then 0
                else setting_numeric('delivery_fee', 2000) end;

  -- Le client ne doit jamais payer un autre montant que celui affiché.
  if (p_payment->>'expected_total') is not null and (p_payment->>'expected_total')::numeric <> v_subtotal + v_fee then
    raise exception 'Un prix a changé depuis votre visite. Vérifiez votre panier puis confirmez à nouveau.' using errcode = 'P0001'; end if;

  -- Numéro unique : on retire tant qu'il existe déjà.
  loop
    v_try := v_try + 1;
    v_number := 'ODMS-' || to_char(now(), 'YYYY') || '-' || lpad(floor(random() * 1000000)::int::text, 6, '0');
    begin
      insert into orders (user_id, order_number, customer_name, customer_email, customer_phone, delivery_city,
        delivery_district, delivery_address_details, delivery_landmark, payment_method, payment_status, order_status,
        subtotal, delivery_fee, discount_amount, total_amount, customer_note, estimated_delivery_date)
      values (auth.uid(), v_number, v_name, nullif(lower(btrim(p_customer->>'email')), ''), v_phone,
        left(btrim(p_address->>'city'), 120), left(btrim(p_address->>'district'), 120), left(p_address->>'details', 500),
        nullif(left(p_address->>'landmark', 300), ''), v_method,
        case when v_method = 'cash_on_delivery' then 'cash_on_delivery' else 'pending' end, 'pending',
        v_subtotal, v_fee, 0, v_subtotal + v_fee, nullif(left(p_customer->>'note', 1000), ''), current_date + 2)
      returning id into v_order;
      exit;
    exception when unique_violation then
      if v_try >= 10 then raise; end if;
    end;
  end loop;

  insert into order_items (order_id, product_id, variant_id, product_name, product_image_url, color, size, unit_price, quantity, total_price)
  select v_order, (l->>'product_id')::uuid, (l->>'variant_id')::uuid, l->>'name', l->>'image', l->>'color', l->>'size',
         (l->>'unit')::numeric, (l->>'quantity')::int, (l->>'unit')::numeric * (l->>'quantity')::int
  from jsonb_array_elements(v_lines) l;

  insert into payments (order_id, method, status, amount, reference)
  values (v_order, v_method, case when v_method = 'cash_on_delivery' then 'cash_on_delivery' else 'pending' end,
          v_subtotal + v_fee, nullif(left(p_payment->>'phone', 40), ''));
  insert into order_tracking (order_id, status, message)
  values (v_order, 'pending', 'Commande reçue et en attente de confirmation.');

  return jsonb_build_object('order_number', v_number, 'total', v_subtotal + v_fee);
end $$;
revoke all on function public.create_order(jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function public.create_order(jsonb, jsonb, jsonb, jsonb) to anon, authenticated;

-- Annulation / retour : le stock revient. Réactivation : il est repris.
create or replace function public.sync_stock_on_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_was boolean := old.order_status in ('cancelled', 'returned');
        v_is boolean := new.order_status in ('cancelled', 'returned'); v_sign int; v_item record;
begin
  if v_was = v_is then return new; end if;
  v_sign := case when v_is then 1 else -1 end;
  for v_item in select product_id, variant_id, quantity from order_items where order_id = new.id order by product_id, variant_id loop
    update products set stock_quantity = greatest(stock_quantity + v_sign * v_item.quantity, 0) where id = v_item.product_id;
    update product_variants set stock_quantity = greatest(stock_quantity + v_sign * v_item.quantity, 0) where id = v_item.variant_id;
  end loop;
  return new;
end $$;
drop trigger if exists sync_stock_on_status on public.orders;
create trigger sync_stock_on_status after update of order_status on public.orders
  for each row execute function public.sync_stock_on_status();

-- ─── 3. Suivi de commande sans compte ───────────────────────────────────────
-- Il faut le numéro ET le téléphone (ou l'email) de la commande.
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

  return (to_jsonb(v_order) - 'admin_note' - 'user_id') || jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at) from order_items i where i.order_id = v_order.id), '[]'::jsonb),
    'tracking', coalesce((select jsonb_agg(jsonb_build_object('status', t.status, 'message', t.message, 'created_at', t.created_at) order by t.created_at)
                          from order_tracking t where t.order_id = v_order.id), '[]'::jsonb));
end $$;
revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ─── 4. Images et options : rien ne fuit pour les produits non publiés ──────
drop policy if exists "Lecture publique images" on public.product_images;
create policy "Lecture publique images" on public.product_images for select
  using (exists (select 1 from public.products p where p.id = product_id));
drop policy if exists "Lecture publique variants" on public.product_variants;
create policy "Lecture publique variants" on public.product_variants for select
  using (exists (select 1 from public.products p where p.id = product_id));

-- ─── 5. Stockage des images : lecture publique, écriture admin ──────────────
-- « products » accepte aussi les vidéos (50 Mo) ; les autres, des images (5 Mo).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select b, b, true, case when b = 'products' then 52428800 else 5242880 end,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    || case when b = 'products' then array['video/mp4', 'video/webm', 'video/quicktime'] else array[]::text[] end
from unnest(array['products', 'categories', 'brands']) b
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin gère les images boutique" on storage.objects;
create policy "Admin gère les images boutique" on storage.objects for all to authenticated
  using (bucket_id in ('products', 'categories', 'brands') and public.is_admin())
  with check (bucket_id in ('products', 'categories', 'brands') and public.is_admin());

-- ─── 6. Frais de livraison lisibles par la boutique (rien d'autre) ──────────
drop policy if exists "Lecture publique frais de livraison" on public.settings;
create policy "Lecture publique frais de livraison" on public.settings for select
  using (key in ('delivery_fee', 'free_delivery_threshold'));

commit;
