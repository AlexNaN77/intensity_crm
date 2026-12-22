-- ============================================================================
-- INTENSITY · códigos de descuento y pedidos de la tienda
-- Proyecto: rgqgztvnvovjedpxwzks. Se puede correr varias veces sin daño.
-- Solo agrega: no cambia products, drops, garment_types ni page_config.
-- Para quitarlo todo: 99-deshacer.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. QUIÉN ADMINISTRA
-- Si Alejandro cambia de cuenta, cambia SOLO este id
-- (Supabase > Authentication > Users > User UID) y vuelve a correr el archivo.
-- ---------------------------------------------------------------------------
create or replace function public.es_admin_intensity()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) = '42b1edca-6266-4c4d-b0bc-16efb4b972a8'::uuid,
    false
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. TABLAS
-- ---------------------------------------------------------------------------
create table if not exists public.codigos (
  id         bigint generated always as identity primary key,
  codigo     text not null unique,
  influencer text not null,
  tipo       text not null,
  valor      numeric(10,2) not null,
  limite     integer,              -- null = sin límite
  inicia     date,                 -- null = desde ya
  termina    date,                 -- null = sin fin; incluye ese día completo
  minimo     numeric(10,2),        -- null = sin compra mínima
  activo     boolean not null default true,
  creado     timestamptz not null default now(),
  constraint codigos_formato     check (codigo ~ '^[A-Z0-9_-]{3,24}$'),
  constraint codigos_influencer  check (char_length(btrim(influencer)) between 1 and 80),
  constraint codigos_valor       check (
    (tipo = 'porcentaje' and valor between 1 and 100)
    or (tipo = 'fijo' and valor > 0 and valor <= 100000)
  ),
  constraint codigos_limite      check (limite is null or limite > 0),
  constraint codigos_minimo      check (minimo is null or minimo > 0),
  constraint codigos_fechas      check (inicia is null or termina is null or termina >= inicia)
);

-- A qué prendas aplica: 'todas', 'sin_rebaja' (precio normal) o 'con_rebaja'.
-- Una prenda está rebajada cuando su precio anterior (old) es mayor al actual.
alter table public.codigos add column if not exists aplica text not null default 'todas';
alter table public.codigos drop constraint if exists codigos_aplica;
alter table public.codigos add  constraint codigos_aplica
  check (aplica in ('todas', 'sin_rebaja', 'con_rebaja'));

create table if not exists public.pedidos (
  id          bigint generated always as identity primary key,
  folio       text not null unique,
  codigo_id   bigint references public.codigos(id) on delete restrict,
  codigo      text,                -- copia: el pedido conserva el código que usó
  items       jsonb not null,      -- [{id, nombre, talla, cantidad, precio, rebajada}]
  subtotal    numeric(12,2) not null,
  descuento   numeric(12,2) not null default 0,
  total       numeric(12,2) not null,
  canal       text not null,
  estado      text not null default 'pendiente',
  llave_unica uuid not null unique,
  creado      timestamptz not null default now(),
  vence       timestamptz not null default now() + interval '48 hours',
  resuelto    timestamptz,
  constraint pedidos_canal   check (canal in ('whatsapp', 'instagram')),
  constraint pedidos_estado  check (estado in ('pendiente', 'confirmado', 'cancelado')),
  constraint pedidos_montos  check (
    subtotal >= 0 and descuento >= 0 and descuento <= subtotal and total = subtotal - descuento
  ),
  constraint pedidos_codigo  check ((codigo_id is null) = (codigo is null))
);

create index if not exists pedidos_codigo_estado on public.pedidos (codigo_id, estado);
create index if not exists pedidos_creado        on public.pedidos (creado desc);

-- ---------------------------------------------------------------------------
-- 3. FUNCIONES INTERNAS (nadie las llama desde fuera)
-- ---------------------------------------------------------------------------

-- Canjes ocupados = confirmados + pendientes que no han vencido.
-- El vencimiento se calcula aquí, por eso no hace falta ninguna tarea programada.
create or replace function public.intensity_canjes(p_codigo_id bigint)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from public.pedidos p
  where p.codigo_id = p_codigo_id
    and (p.estado = 'confirmado' or (p.estado = 'pendiente' and p.vence > now()));
$$;

-- Convierte lo que manda la tienda (id, talla, cantidad) en renglones con el
-- nombre y el precio de la base. Cualquier precio que venga del navegador se ignora.
create or replace function public.intensity_renglones(p_items jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_item      jsonb;
  v_fila      record;
  v_prod      record;
  v_stock     integer;
  v_renglones jsonb := '[]'::jsonb;
  v_subtotal  numeric := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 50 then
    return jsonb_build_object('ok', false, 'motivo', 'carrito_invalido');
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object'
       or coalesce(v_item->>'id', '')       !~ '^[0-9]{1,15}$'
       or coalesce(v_item->>'cantidad', '') !~ '^[0-9]{1,2}$'
       or coalesce(v_item->>'talla', '')    not in ('S', 'M', 'L', 'XL')
       or (v_item->>'cantidad')::integer not between 1 and 20 then
      return jsonb_build_object('ok', false, 'motivo', 'carrito_invalido');
    end if;
  end loop;

  -- Renglones repetidos de la misma prenda y talla se suman antes de revisar.
  for v_fila in
    select (value->>'id')::bigint as id, value->>'talla' as talla,
           sum((value->>'cantidad')::integer)::integer as cantidad, min(ordinality) as orden
    from jsonb_array_elements(p_items) with ordinality
    group by 1, 2
    order by 4
  loop
    -- Mismas reglas que usa la tienda para mostrar una prenda.
    select p.id, p.name, p.price, p.stock, coalesce(p.old, 0) > p.price as rebajada into v_prod
    from public.products p
    where p.id = v_fila.id
      and coalesce(p.status, 'available') = 'available'
      and p.price > 0
      and not exists (select 1 from public.garment_types t where t.id = p.garment_type_id and not t.active)
      and not exists (select 1 from public.drops d where d.id = p.drop_id and not d.active);

    if not found then
      return jsonb_build_object('ok', false, 'motivo', 'prenda_no_disponible',
                                'id', v_fila.id, 'talla', v_fila.talla);
    end if;

    v_stock := case when coalesce(v_prod.stock->>v_fila.talla, '') ~ '^[0-9]{1,6}$'
                    then (v_prod.stock->>v_fila.talla)::integer else 0 end;

    if v_fila.cantidad > v_stock then
      return jsonb_build_object('ok', false, 'motivo', 'talla_sin_existencias',
                                'id', v_fila.id, 'talla', v_fila.talla, 'quedan', v_stock);
    end if;

    v_subtotal  := v_subtotal + round(v_prod.price, 2) * v_fila.cantidad;
    v_renglones := v_renglones || jsonb_build_object(
      'id', v_prod.id, 'nombre', v_prod.name, 'talla', v_fila.talla,
      'cantidad', v_fila.cantidad, 'precio', round(v_prod.price, 2),
      'rebajada', v_prod.rebajada);
  end loop;

  return jsonb_build_object('ok', true, 'items', v_renglones, 'subtotal', round(v_subtotal, 2));
end;
$$;

-- Decide si un código aplica y cuánto descuenta. Única fuente de esas reglas:
-- la usan cotizar() y crear_pedido(). El descuento y la compra mínima cuentan
-- solo las prendas a las que aplica el código.
drop function if exists public.intensity_descuento(public.codigos, numeric);
create or replace function public.intensity_descuento(p_codigo public.codigos, p_items jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy  date := (now() at time zone 'America/Mexico_City')::date;
  v_base numeric;
begin
  if p_codigo.id is null then
    return jsonb_build_object('motivo', 'no_existe');
  elsif not p_codigo.activo then
    return jsonb_build_object('motivo', 'pausado');
  elsif p_codigo.inicia is not null and v_hoy < p_codigo.inicia then
    return jsonb_build_object('motivo', 'aun_no', 'inicia', p_codigo.inicia);
  elsif p_codigo.termina is not null and v_hoy > p_codigo.termina then
    return jsonb_build_object('motivo', 'vencido');
  elsif p_codigo.limite is not null and public.intensity_canjes(p_codigo.id) >= p_codigo.limite then
    return jsonb_build_object('motivo', 'agotado');
  end if;

  select coalesce(sum((i->>'precio')::numeric * (i->>'cantidad')::integer), 0) into v_base
  from jsonb_array_elements(p_items) i
  where p_codigo.aplica = 'todas'
     or (p_codigo.aplica = 'con_rebaja') = (i->>'rebajada')::boolean;

  if v_base = 0 then
    return jsonb_build_object('motivo', 'sin_prendas', 'aplica', p_codigo.aplica);
  elsif p_codigo.minimo is not null and v_base < p_codigo.minimo then
    return jsonb_build_object('motivo', 'minimo', 'aplica', p_codigo.aplica,
                              'minimo', p_codigo.minimo, 'falta', p_codigo.minimo - v_base);
  end if;

  return jsonb_build_object('aplica', p_codigo.aplica, 'base', v_base, 'descuento', least(
    v_base,
    case p_codigo.tipo when 'porcentaje' then round(v_base * p_codigo.valor / 100, 2)
                       else p_codigo.valor end
  ));
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. LO ÚNICO QUE PUEDE LLAMAR LA TIENDA
-- ---------------------------------------------------------------------------

-- Calcula sin gastar nada. Si el código falla, devuelve el total sin descuento
-- y el motivo en codigo_motivo.
create or replace function public.cotizar(items jsonb, codigo text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base   jsonb := public.intensity_renglones(cotizar.items);
  v_texto  text  := upper(btrim(coalesce(cotizar.codigo, '')));
  v_codigo public.codigos;
  v_desc   jsonb := '{}'::jsonb;
  v_sub    numeric;
  v_monto  numeric := 0;
begin
  if not (v_base->>'ok')::boolean then
    return v_base;
  end if;
  v_sub := (v_base->>'subtotal')::numeric;

  if v_texto <> '' then
    select c.* into v_codigo from public.codigos c where c.codigo = v_texto;
    v_desc  := public.intensity_descuento(v_codigo, v_base->'items');
    v_monto := coalesce((v_desc->>'descuento')::numeric, 0);
  end if;

  return jsonb_build_object(
    'ok', true, 'subtotal', v_sub, 'descuento', v_monto, 'total', v_sub - v_monto,
    'codigo', case when v_desc ? 'descuento' then v_codigo.codigo end,
    'codigo_motivo', v_desc->>'motivo',
    'minimo', v_desc->'minimo', 'falta', v_desc->'falta', 'inicia', v_desc->'inicia',
    'aplica', v_desc->>'aplica', 'base', v_desc->'base'
  );
end;
$$;

-- Recalcula todo, aparta el canje y devuelve el folio.
-- La misma llave_unica siempre devuelve el mismo pedido.
create or replace function public.crear_pedido(
  items jsonb, codigo text, canal text, llave_unica uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_base   jsonb;
  v_texto  text := upper(btrim(coalesce(crear_pedido.codigo, '')));
  v_codigo public.codigos;
  v_desc   jsonb;
  v_sub    numeric;
  v_monto  numeric := 0;
  v_pedido public.pedidos;
  v_folio  text;
  v_letras constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
begin
  if crear_pedido.llave_unica is null
     or coalesce(crear_pedido.canal, '') not in ('whatsapp', 'instagram') then
    return jsonb_build_object('ok', false, 'motivo', 'pedido_invalido');
  end if;

  -- Doble toque: el segundo espera al primero y recibe el mismo pedido.
  perform pg_advisory_xact_lock(hashtextextended(crear_pedido.llave_unica::text, 0));
  select p.* into v_pedido from public.pedidos p where p.llave_unica = crear_pedido.llave_unica;

  if not found then
    -- Freno a pedidos en masa. Si se activa, la tienda sigue vendiendo sin folio.
    if (select count(*) from public.pedidos p where p.creado > now() - interval '1 hour') >= 300 then
      raise exception 'demasiados_pedidos';
    end if;

    v_base := public.intensity_renglones(crear_pedido.items);
    if not (v_base->>'ok')::boolean then
      return v_base;
    end if;
    v_sub := (v_base->>'subtotal')::numeric;

    if v_texto <> '' then
      -- Candado sobre el código: dos personas no pueden tomar el último canje.
      select c.* into v_codigo from public.codigos c where c.codigo = v_texto for update;
      v_desc := public.intensity_descuento(v_codigo, v_base->'items');
      if v_desc ? 'motivo' then
        return jsonb_build_object('ok', false, 'motivo', 'codigo',
          'codigo_motivo', v_desc->>'motivo', 'minimo', v_desc->'minimo', 'falta', v_desc->'falta',
          'inicia', v_desc->'inicia', 'aplica', v_desc->>'aplica', 'subtotal', v_sub, 'descuento', 0, 'total', v_sub);
      end if;
      v_monto := (v_desc->>'descuento')::numeric;
    end if;

    for intento in 1..8 loop
      select 'IN-' || string_agg(substr(v_letras, 1 + floor(random() * length(v_letras))::integer, 1), '')
        into v_folio from generate_series(1, 5);
      insert into public.pedidos
        (folio, codigo_id, codigo, items, subtotal, descuento, total, canal, llave_unica)
      values
        (v_folio, v_codigo.id, v_codigo.codigo, v_base->'items', v_sub, v_monto, v_sub - v_monto,
         crear_pedido.canal, crear_pedido.llave_unica)
      on conflict (folio) do nothing
      returning * into v_pedido;
      exit when v_pedido.id is not null;
    end loop;

    if v_pedido.id is null then
      raise exception 'folio_no_disponible';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true, 'folio', v_pedido.folio, 'estado', v_pedido.estado, 'codigo', v_pedido.codigo,
    'items', v_pedido.items, 'subtotal', v_pedido.subtotal, 'descuento', v_pedido.descuento,
    'total', v_pedido.total, 'vence', v_pedido.vence
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. LO QUE USA EL CRM
-- ---------------------------------------------------------------------------

-- Confirmar un pedido que ya no tenía su canje apartado (vencido o cancelado)
-- vuelve a revisar el límite. Con forzar = true se confirma aunque esté lleno.
create or replace function public.confirmar_pedido(pedido_id bigint, forzar boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pedido public.pedidos;
  v_codigo public.codigos;
  v_usados bigint;
begin
  if not public.es_admin_intensity() then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  -- Mismo orden de candados que crear_pedido: primero el código.
  select c.* into v_codigo from public.codigos c
   where c.id = (select p.codigo_id from public.pedidos p where p.id = confirmar_pedido.pedido_id)
   for update;
  select p.* into v_pedido from public.pedidos p where p.id = confirmar_pedido.pedido_id for update;

  if v_pedido.id is null then
    return jsonb_build_object('ok', false, 'motivo', 'no_existe');
  end if;

  if v_pedido.estado <> 'confirmado' then
    if v_codigo.limite is not null and not coalesce(confirmar_pedido.forzar, false)
       and (v_pedido.estado = 'cancelado' or v_pedido.vence <= now()) then
      v_usados := public.intensity_canjes(v_codigo.id);
      if v_usados >= v_codigo.limite then
        return jsonb_build_object('ok', false, 'motivo', 'agotado', 'codigo', v_codigo.codigo,
                                  'usados', v_usados, 'limite', v_codigo.limite);
      end if;
    end if;
    update public.pedidos p set estado = 'confirmado', resuelto = now() where p.id = v_pedido.id;
  end if;

  return jsonb_build_object('ok', true, 'estado', 'confirmado');
end;
$$;

create or replace function public.cancelar_pedido(pedido_id bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_intensity() then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;

  update public.pedidos p set estado = 'cancelado', resuelto = now()
   where p.id = cancelar_pedido.pedido_id and p.estado <> 'cancelado';

  if not exists (select 1 from public.pedidos p where p.id = cancelar_pedido.pedido_id) then
    return jsonb_build_object('ok', false, 'motivo', 'no_existe');
  end if;
  return jsonb_build_object('ok', true, 'estado', 'cancelado');
end;
$$;

-- Cada código con sus canjes y su venta confirmada.
-- security_invoker: respeta los permisos de quien consulta.
create or replace view public.codigos_resumen
with (security_invoker = true) as
select c.id, c.codigo, c.influencer, c.tipo, c.valor, c.limite, c.inicia, c.termina,
       c.minimo, c.activo, c.creado,
       count(p.id)                                                                  as pedidos,
       count(p.id) filter (where p.estado = 'confirmado')                           as confirmados,
       count(p.id) filter (where p.estado = 'pendiente' and p.vence > now())        as apartados,
       coalesce(sum(p.total) filter (where p.estado = 'confirmado'), 0)             as vendido,
       coalesce(sum(p.descuento) filter (where p.estado = 'confirmado'), 0)         as descontado,
       c.aplica
from public.codigos c
left join public.pedidos p on p.codigo_id = c.id
group by c.id;

-- ---------------------------------------------------------------------------
-- 6. PERMISOS
-- Supabase regala permisos a anon y authenticated en todo lo nuevo, así que
-- primero se quita todo y luego se da solo lo necesario.
-- ---------------------------------------------------------------------------
alter table public.codigos enable row level security;
alter table public.pedidos enable row level security;

revoke all on public.codigos, public.pedidos, public.codigos_resumen from public, anon, authenticated;
revoke all on sequence public.codigos_id_seq, public.pedidos_id_seq   from public, anon, authenticated;

grant select, insert, update, delete on public.codigos         to authenticated;
grant select                         on public.pedidos         to authenticated;
grant select                         on public.codigos_resumen to authenticated;

drop policy if exists "admin intensity codigos" on public.codigos;
create policy "admin intensity codigos" on public.codigos
  for all to authenticated
  using ((select public.es_admin_intensity()))
  with check ((select public.es_admin_intensity()));

drop policy if exists "admin intensity pedidos" on public.pedidos;
create policy "admin intensity pedidos" on public.pedidos
  for select to authenticated
  using ((select public.es_admin_intensity()));

revoke all on function
  public.es_admin_intensity(),
  public.intensity_canjes(bigint),
  public.intensity_renglones(jsonb),
  public.intensity_descuento(public.codigos, jsonb),
  public.cotizar(jsonb, text),
  public.crear_pedido(jsonb, text, text, uuid),
  public.confirmar_pedido(bigint, boolean),
  public.cancelar_pedido(bigint)
from public, anon, authenticated;

grant execute on function public.cotizar(jsonb, text)                   to anon, authenticated;
grant execute on function public.crear_pedido(jsonb, text, text, uuid)  to anon, authenticated;
grant execute on function public.es_admin_intensity()                   to authenticated;
grant execute on function public.confirmar_pedido(bigint, boolean)      to authenticated;
grant execute on function public.cancelar_pedido(bigint)                to authenticated;

-- Que la API vea las funciones nuevas de inmediato.
notify pgrst, 'reload schema';
