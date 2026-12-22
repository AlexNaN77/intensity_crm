-- Intensity · solo la cuenta de Alejandro edita el catálogo.
-- Antes, cualquier cuenta con sesión podía cambiar productos, drops, tipos, configuración y fotos.
-- La lectura pública sigue igual. Necesita es_admin_intensity() de 01-codigos.sql.
-- Se puede correr varias veces. Para volver atrás: 02-permisos-deshacer.sql.
begin;

alter policy "dueno escribe productos" on public.products
  using ((select public.es_admin_intensity())) with check ((select public.es_admin_intensity()));
alter policy "dueno administra drops" on public.drops
  using ((select public.es_admin_intensity())) with check ((select public.es_admin_intensity()));
alter policy "dueno administra tipos" on public.garment_types
  using ((select public.es_admin_intensity())) with check ((select public.es_admin_intensity()));
alter policy "dueno edita config" on public.page_config
  using ((select public.es_admin_intensity())) with check ((select public.es_admin_intensity()));

alter policy "subir fotos dueno" on storage.objects
  with check (bucket_id = 'product-photos' and (select public.es_admin_intensity()));
alter policy "borrar fotos dueno" on storage.objects
  using (bucket_id = 'product-photos' and (select public.es_admin_intensity()));

-- Segunda llave: los visitantes no necesitan permiso de escritura, y nadie de la web necesita vaciar tablas.
revoke insert, update, delete, truncate, references, trigger
  on public.products, public.drops, public.garment_types, public.page_config from anon;
revoke truncate, references, trigger
  on public.products, public.drops, public.garment_types, public.page_config from authenticated;

commit;
