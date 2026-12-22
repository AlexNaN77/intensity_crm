-- Quita los outfits del CRM y sus resultados. No toca productos, códigos ni pedidos.
-- Antes de correrlo, guarda una copia: los outfits no se pueden recuperar.
begin;
drop view if exists public.outfits_resumen;
drop function if exists public.registrar_outfit(text, text, uuid, uuid), public.outfits_tienda(), public.ver_outfit(text);
drop table if exists public.outfit_pedidos, public.outfit_eventos, public.outfits;
drop function if exists public.outfits_revisa();
notify pgrst, 'reload schema';
commit;
