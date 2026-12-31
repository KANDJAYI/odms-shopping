-- ============================================================================
-- ODM'S SHOPPING — Migration 005 : avis des clients
-- À exécuter UNE FOIS dans Supabase > SQL Editor, après la 004.
-- Relançable sans risque. Ne supprime aucune donnée.
-- ============================================================================
begin;

-- ─── 1. Un avis par article et par commande ─────────────────────────────────
alter table public.reviews add column if not exists author_name text;
create unique index if not exists reviews_order_product on public.reviews (order_id, product_id);
create index if not exists idx_reviews_product on public.reviews (product_id) where is_approved;

-- ─── 2. Personne n'écrit directement dans la table ──────────────────────────
-- Avant, un client pouvait créer un avis déjà validé, sans avoir rien acheté.
drop policy if exists "Créer un avis" on public.reviews;
-- Le public passe par product_reviews(), qui ne montre ni compte ni commande.
drop policy if exists "Lecture publique avis approuvés" on public.reviews;
drop policy if exists "Lire ses avis" on public.reviews;
create policy "Lire ses avis" on public.reviews
  for select using (user_id = auth.uid() or public.is_admin());

-- ─── 3. La note de chaque produit, tenue à jour toute seule ─────────────────
alter table public.products
  add column if not exists rating numeric(2,1),
  add column if not exists review_count int not null default 0;

create or replace function public.refresh_product_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_product uuid;
begin
  foreach v_product in array array_remove(array[
    case when tg_op <> 'DELETE' then new.product_id end,
    case when tg_op <> 'INSERT' then old.product_id end], null)
  loop
    update products p set rating = r.mean, review_count = r.n
      from (select round(avg(rating), 1) mean, count(*)::int n from reviews where product_id = v_product and is_approved) r
      where p.id = v_product and (p.rating, p.review_count) is distinct from (r.mean, r.n);
  end loop;
  return null;
end $$;
revoke all on function public.refresh_product_rating() from public, anon, authenticated;
drop trigger if exists refresh_product_rating on public.reviews;
create trigger refresh_product_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_product_rating();

update public.products p set rating = r.mean, review_count = r.n
  from (select product_id, round(avg(rating), 1) mean, count(*)::int n from public.reviews where is_approved group by product_id) r
  where p.id = r.product_id;

-- ─── 4. Donner son avis : seulement pour sa propre commande, livrée ─────────
create or replace function public.review_order_id(p_number text, p_contact text)
returns uuid language sql stable security definer set search_path = public as $$
  select o.id from orders o
  where o.order_number = upper(btrim(p_number)) and o.order_status = 'delivered'
    and (coalesce(o.user_id = auth.uid(), false)
      or (btrim(coalesce(p_contact, '')) <> '' and coalesce(lower(o.customer_email) = lower(btrim(p_contact)), false))
      or (length(regexp_replace(coalesce(p_contact, ''), '[^0-9]', '', 'g')) >= 8
        and right(regexp_replace(o.customer_phone, '[^0-9]', '', 'g'), 8) = right(regexp_replace(p_contact, '[^0-9]', '', 'g'), 8)));
$$;
revoke all on function public.review_order_id(text, text) from public, anon, authenticated;

create or replace function public.order_reviews(p_number text, p_contact text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('product_id', i.product_id, 'name', i.product_name, 'image', i.product_image_url,
    'rating', r.rating, 'comment', r.comment, 'is_approved', r.is_approved) order by i.product_name), '[]'::jsonb)
  from (select distinct on (order_id, product_id) * from order_items
        where order_id = public.review_order_id(p_number, p_contact) and product_id is not null order by order_id, product_id, created_at) i
  left join reviews r on r.order_id = i.order_id and r.product_id = i.product_id;
$$;

create or replace function public.submit_review(p_number text, p_contact text, p_product uuid, p_rating int, p_comment text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype; v_name text; v_comment text := nullif(left(btrim(coalesce(p_comment, '')), 600), '');
begin
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choisissez une note de 1 à 5 étoiles.'; end if;
  select * into v_order from orders where id = public.review_order_id(p_number, p_contact);
  if not found or not exists (select 1 from order_items where order_id = v_order.id and product_id = p_product) then
    raise exception 'Vous pourrez donner votre avis quand la commande sera livrée.';
  end if;
  if exists (select 1 from profiles where id = v_order.user_id and is_active = false) then
    raise exception 'Ce compte est bloqué. Écrivez-nous sur WhatsApp.';
  end if;
  -- « Marie Obame » devient « Marie O. » : le nom complet n'est jamais publié.
  v_name := regexp_replace(btrim(v_order.customer_name), '\s+', ' ', 'g');
  v_name := initcap(split_part(v_name, ' ', 1)) || case when v_name like '% %' then ' ' || upper(left(split_part(v_name, ' ', 2), 1)) || '.' else '' end;

  insert into reviews (user_id, product_id, order_id, rating, comment, author_name, is_approved)
    values (v_order.user_id, p_product, v_order.id, p_rating, v_comment, v_name, false)
  on conflict (order_id, product_id) do update
    set rating = excluded.rating, comment = excluded.comment, author_name = excluded.author_name, is_approved = false, created_at = now()
    where (reviews.rating, reviews.comment) is distinct from (excluded.rating, excluded.comment);
  return true;
end $$;

-- ─── 5. Les avis validés d'un produit, visibles par tous ────────────────────
create or replace function public.product_reviews(p_product uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'counts', (select jsonb_agg((select count(*) from reviews where product_id = p_product and is_approved and rating = s) order by s) from generate_series(1, 5) s),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'author', coalesce(author_name, 'Client'), 'rating', rating, 'comment', comment,
        'created_at', created_at, 'verified', order_id is not null) order by created_at desc)
      from (select * from reviews where product_id = p_product and is_approved order by (comment is null), created_at desc limit 30) r), '[]'::jsonb));
$$;

do $$ declare f text; begin
  foreach f in array array['order_reviews(text, text)', 'submit_review(text, text, uuid, int, text)', 'product_reviews(uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

commit;
