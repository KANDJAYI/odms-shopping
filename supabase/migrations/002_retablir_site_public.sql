-- ============================================================================
-- ODM'S SHOPPING — Correctif 002 : compatibilité avec le site déjà en ligne
-- À exécuter dans Supabase > SQL Editor. Relançable, ne supprime aucune donnée.
-- ============================================================================
begin;

-- 1. Inscription Google : nom, prénom et photo de profil à nouveau enregistrés.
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

-- 2. Photos et vidéos : limites d'origine du site en ligne.
update storage.buckets set file_size_limit = 52428800, allowed_mime_types = null where id = 'products';
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = null where id in ('categories', 'brands');

-- 3. TEMPORAIRE : le site en ligne enregistre ses commandes directement.
--    À retirer (relancer 001) dès que la nouvelle version le remplace.
drop policy if exists "Créer une commande" on public.orders;
create policy "Créer une commande" on public.orders
  for insert with check (user_id = auth.uid() or user_id is null);

commit;
