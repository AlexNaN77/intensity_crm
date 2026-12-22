-- Quita lo de 04-avisos-visitas.sql. Se pierden los avisos pendientes y la cuenta de visitas; lo demás queda igual.
begin;
drop function if exists public.visitas_resumen(integer);
drop function if exists public.contar_visita(uuid, text, text, text, bigint, text);
drop function if exists public.pedir_aviso(bigint, text, text, text);
drop function if exists public.existencia(jsonb, text);
drop table if exists public.visitas_prendas;
drop table if exists public.visitas;
drop table if exists public.avisos;
notify pgrst, 'reload schema';
commit;
