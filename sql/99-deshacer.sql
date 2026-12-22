-- Quita todo lo que agregó 01-codigos.sql.
-- OJO: borra los códigos y los pedidos de la tienda para siempre. Expórtalos antes.
-- No toca products, drops, garment_types ni page_config.
-- La tienda sigue vendiendo sin esto: avisa que los códigos no están disponibles.
drop view     if exists public.codigos_resumen;
drop function if exists public.cancelar_pedido(bigint);
drop function if exists public.confirmar_pedido(bigint, boolean);
drop function if exists public.crear_pedido(jsonb, text, text, uuid);
drop function if exists public.cotizar(jsonb, text);
do $$ begin
  if to_regclass('public.codigos') is not null then
    drop function if exists public.intensity_descuento(public.codigos, numeric);
  end if;
end $$;
drop function if exists public.intensity_renglones(jsonb);
drop function if exists public.intensity_canjes(bigint);
drop table    if exists public.pedidos;
drop table    if exists public.codigos;
drop function if exists public.es_admin_intensity();
notify pgrst, 'reload schema';
