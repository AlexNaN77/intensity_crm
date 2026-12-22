-- ============================================================================
-- PROPUESTA · NO APLICADA. Decídelo con Alejandro antes de correrlo.
--
-- Hoy cualquiera con la llave pública de la tienda puede leer products.cost,
-- es decir, cuánto le cuesta cada prenda a Alejandro.
--
-- Qué hace: el público solo podrá leer las columnas que la tienda usa.
-- El CRM entra con sesión y sigue viendo todo.
--
-- Antes de correrlo: la tienda nueva ya debe estar publicada (pide columnas
-- sueltas). La versión vieja pide todas (select *) y dejaría de cargar el
-- catálogo en navegadores que la tengan guardada, así que espera unos días.
-- ============================================================================
revoke select on public.products from anon;
grant select (
  id, name, cat, status, price, old, hot, copy, stock, photo, gallery,
  created_at, piece_name, garment_type_id, drop_id, drop_position
) on public.products to anon;

-- Para regresar a como estaba:
-- grant select on public.products to anon;
