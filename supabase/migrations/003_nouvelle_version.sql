-- ============================================================================
-- ODM'S SHOPPING — Migration 003 : mise en ligne de la nouvelle version
-- À exécuter dans Supabase > SQL Editor AU MOMENT où elle remplace l'ancien site.
-- Relançable, ne supprime aucune donnée.
-- ============================================================================
begin;

-- 1. L'ancien administrateur enregistrait « "2500" » avec des guillemets : le tarif
--    de livraison réglé était alors ignoré et la commande refusée.
create or replace function public.setting_numeric(p_key text, p_default numeric)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  select btrim(value #>> '{}', '" ') into v from public.settings where key = p_key;
  return coalesce(nullif(v, '')::numeric, p_default);
exception when others then return p_default;
end $$;
revoke all on function public.setting_numeric(text, numeric) from public, anon, authenticated;

-- 2. Fin de la création directe de commandes : tout passe par create_order.
drop policy if exists "Créer une commande" on public.orders;

commit;
