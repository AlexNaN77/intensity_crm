-- Regresa los permisos de antes de 02-permisos.sql. Ojo: vuelve a dejar que cualquier cuenta con sesión edite el catálogo.
begin;
alter policy "dueno escribe productos" on public.products using (true) with check (true);
alter policy "dueno administra drops" on public.drops using (true) with check (true);
alter policy "dueno administra tipos" on public.garment_types using (true) with check (true);
alter policy "dueno edita config" on public.page_config using (true) with check (true);
alter policy "subir fotos dueno" on storage.objects with check (bucket_id = 'product-photos');
alter policy "borrar fotos dueno" on storage.objects using (bucket_id = 'product-photos');
grant all on public.products, public.drops, public.garment_types, public.page_config to anon, authenticated;
commit;
