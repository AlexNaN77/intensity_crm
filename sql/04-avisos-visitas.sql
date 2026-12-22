-- Intensity · «Avísame cuando haya mi talla» y visitas de la tienda.
-- Solo agrega: tres tablas y cuatro funciones. No cambia productos, códigos, pedidos ni outfits.
-- Necesita 01-codigos.sql. Se puede correr varias veces. Para quitarlo: 04-avisos-visitas-deshacer.sql.
begin;

-- ---------------------------------------------------------------------------
-- 1. AVISOS: alguien quiere una talla que no hay
-- ---------------------------------------------------------------------------
create table if not exists public.avisos (
  id         bigint generated always as identity primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  talla      text not null,               -- U = prenda de una sola talla
  telefono   text,                        -- solo números y con lada del país; null = ya se borró
  nombre     text not null default '',
  creado     timestamptz not null default now(),
  avisado    timestamptz,                 -- cuándo le escribió Alejandro
  constraint avisos_talla    check (talla in ('S', 'M', 'L', 'XL', 'U')),
  constraint avisos_telefono check (telefono ~ '^[1-9][0-9]{10,14}$'),
  constraint avisos_nombre   check (length(nombre) <= 30)
);
-- La misma persona no se anota dos veces para lo mismo.
create unique index if not exists avisos_uno on public.avisos (product_id, talla, telefono) where avisado is null;
create index if not exists avisos_creado   on public.avisos (creado);
create index if not exists avisos_telefono on public.avisos (telefono) where avisado is null;

create or replace function public.existencia(p_stock jsonb, p_talla text)
returns integer language sql immutable set search_path = '' as $$
  select coalesce(sum(greatest(0, case when x.value ~ '^\d{1,6}$' then x.value::int else 0 end)), 0)::int
    from jsonb_each_text(case when jsonb_typeof(p_stock) = 'object' then p_stock else '{}'::jsonb end) x
   where p_talla = 'U' or x.key = p_talla
$$;

create or replace function public.pedir_aviso(p_producto bigint, p_talla text, p_telefono text, p_nombre text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_talla text := upper(btrim(coalesce(p_talla, '')));
  v_tel   text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
  v_nombre text := left(btrim(regexp_replace(coalesce(p_nombre, ''), '[^[:alnum:]áéíóúüñÁÉÍÓÚÜÑ .''-]', '', 'g')), 30);
  v_stock jsonb;
begin
  if v_talla not in ('S', 'M', 'L', 'XL', 'U') then
    return jsonb_build_object('ok', false, 'motivo', 'talla');
  end if;
  v_tel := case
    when v_tel ~ '^[1-9][0-9]{9}$'    then '52' || v_tel              -- diez números: México
    when v_tel ~ '^521[1-9][0-9]{9}$' then '52' || right(v_tel, 10)   -- como lo escribía WhatsApp antes
    when v_tel ~ '^[1-9][0-9]{10,14}$' then v_tel
  end;
  if v_tel is null then
    return jsonb_build_object('ok', false, 'motivo', 'telefono');
  end if;

  select p.stock into v_stock from public.products p where p.id = p_producto and p.status = 'available';
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'prenda');
  end if;
  if public.existencia(v_stock, v_talla) > 0 then
    return jsonb_build_object('ok', true, 'estado', 'hay');
  end if;

  -- Freno contra bots: 300 por hora en total y 25 pendientes por número.
  if (select count(*) from (select 1 from public.avisos a where a.creado > now() - interval '1 hour' limit 300) x) >= 300
     or (select count(*) from (select 1 from public.avisos a where a.telefono = v_tel and a.avisado is null limit 25) x) >= 25 then
    return jsonb_build_object('ok', false, 'motivo', 'freno');
  end if;

  insert into public.avisos as a (product_id, talla, telefono, nombre) values (p_producto, v_talla, v_tel, v_nombre)
  on conflict (product_id, talla, telefono) where avisado is null
  do update set nombre = case when excluded.nombre <> '' then excluded.nombre else a.nombre end;

  -- El número no se queda para siempre: se borra 30 días después de avisar, o al año si nunca hubo.
  update public.avisos set telefono = null, nombre = ''
   where telefono is not null and (avisado < now() - interval '30 days' or creado < now() - interval '1 year');

  -- Responde igual si ya estaba anotado: así nadie averigua qué pidió otro número.
  return jsonb_build_object('ok', true, 'estado', 'anotado');
end $$;

-- ---------------------------------------------------------------------------
-- 2. VISITAS: una fila por persona y por día, sin nombre, sin teléfono y sin IP
-- ---------------------------------------------------------------------------
create table if not exists public.visitas (
  dia       date not null,
  visitante uuid not null,                -- número al azar que vive en su navegador
  llego     text not null default 'directo',
  equipo    text not null default 'celular',
  talla     text,                         -- la que puso en «Mi talla»
  vio       boolean not null default false,
  carrito   boolean not null default false,
  pedido    boolean not null default false,
  creado    timestamptz not null default now(),
  primary key (dia, visitante),
  constraint visitas_llego  check (llego in ('instagram', 'facebook', 'tiktok', 'whatsapp', 'google', 'influencer', 'outfit', 'regalo', 'tutorial', 'directo', 'otro')),
  constraint visitas_equipo check (equipo in ('celular', 'compu')),
  constraint visitas_talla  check (talla in ('S', 'M', 'L', 'XL'))
);
create index if not exists visitas_creado on public.visitas (creado);

create table if not exists public.visitas_prendas (
  dia        date not null,
  product_id bigint not null references public.products(id) on delete cascade,
  visitante  uuid not null,
  carrito    boolean not null default false,
  primary key (dia, product_id, visitante),
  foreign key (dia, visitante) references public.visitas (dia, visitante) on delete cascade
);
create index if not exists visitas_prendas_producto  on public.visitas_prendas (product_id);
create index if not exists visitas_prendas_visitante on public.visitas_prendas (dia, visitante);

create or replace function public.contar_visita(
  p_visitante uuid, p_que text, p_llego text default 'directo', p_equipo text default 'celular',
  p_producto bigint default null, p_talla text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_dia date := (now() at time zone 'America/Mexico_City')::date;
begin
  if p_visitante is null or p_que is null or p_que not in ('entra', 've', 'carrito', 'pedido', 'talla') then return; end if;

  if not exists (select 1 from public.visitas v where v.dia = v_dia and v.visitante = p_visitante) then
    -- Freno contra bots: hasta 5,000 personas nuevas por hora.
    if (select count(*) from (select 1 from public.visitas v where v.creado > now() - interval '1 hour' limit 5000) x) >= 5000 then return; end if;
    insert into public.visitas (dia, visitante, llego, equipo) values (v_dia, p_visitante,
      case when p_llego in ('instagram', 'facebook', 'tiktok', 'whatsapp', 'google', 'influencer', 'outfit', 'regalo', 'tutorial', 'otro') then p_llego else 'directo' end,
      case when p_equipo = 'compu' then 'compu' else 'celular' end)
    on conflict do nothing;
  end if;
  if p_que = 'entra' then return; end if;

  update public.visitas v
     set vio     = v.vio     or p_que = 've' or (p_que = 'carrito' and p_producto is not null),
         carrito = v.carrito or p_que = 'carrito',
         pedido  = v.pedido  or p_que = 'pedido',
         talla   = case when p_que = 'talla' and p_talla in ('S', 'M', 'L', 'XL') then p_talla else v.talla end
   where v.dia = v_dia and v.visitante = p_visitante;

  -- Cada persona cuenta una vez por prenda y por día, hasta 80 prendas.
  if p_que in ('ve', 'carrito') and p_producto is not null
     and exists (select 1 from public.products p where p.id = p_producto)
     and (select count(*) from public.visitas_prendas x where x.dia = v_dia and x.visitante = p_visitante) < 80 then
    insert into public.visitas_prendas as x (dia, product_id, visitante, carrito) values (v_dia, p_producto, p_visitante, p_que = 'carrito')
    on conflict (dia, product_id, visitante) do update set carrito = x.carrito or excluded.carrito
     where excluded.carrito and not x.carrito;
  end if;
end $$;

-- Todo lo que pinta la pestaña Visitas, en una sola consulta. Respeta los permisos de quien pregunta.
create or replace function public.visitas_resumen(p_dias integer default 30)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with r as (
    select h.hoy, h.hoy - (h.n - 1) as desde, h.hoy - (2 * h.n - 1) as antes, h.hoy - h.n as antes_fin
      from (select (now() at time zone 'America/Mexico_City')::date as hoy, least(365, greatest(1, coalesce(p_dias, 30))) as n) h
  ), v as (
    select x.* from public.visitas x, r where x.dia between r.desde and r.hoy
  ), suma as (
    select count(distinct visitante)::int                          as personas,
           count(distinct visitante) filter (where vio)::int       as vieron,
           count(distinct visitante) filter (where carrito)::int   as carritos,
           count(distinct visitante) filter (where pedido)::int    as pedidos
      from v
  )
  select jsonb_build_object(
    'hoy',      (select count(*)::int from public.visitas x, r where x.dia = r.hoy),
    'ayer',     (select count(*)::int from public.visitas x, r where x.dia = r.hoy - 1),
    -- Para comparar parejo: ayer, pero solo hasta esta misma hora.
    'ayer_a_esta_hora', (select count(*)::int from public.visitas x, r where x.dia = r.hoy - 1 and x.creado <= now() - interval '1 day'),
    'empezo',   (select min(x.dia) from public.visitas x),
    'periodo',  (select to_jsonb(suma) from suma),
    'antes',    (select count(distinct x.visitante)::int from public.visitas x, r where x.dia between r.antes and r.antes_fin),
    'dias',     (select jsonb_agg(jsonb_build_object('dia', d::date, 'personas', coalesce(q.n, 0)) order by d)
                   from r, generate_series(r.desde, r.hoy, interval '1 day') d
                   left join (select dia, count(*)::int n from v group by dia) q on q.dia = d::date),
    'llegan',   coalesce((select jsonb_agg(jsonb_build_object('de', q.llego, 'personas', q.n) order by q.n desc, q.llego)
                   from (select llego, count(distinct visitante)::int n from v group by llego) q), '[]'::jsonb),
    'equipos',  coalesce((select jsonb_object_agg(q.equipo, q.n) from (select equipo, count(distinct visitante)::int n from v group by equipo) q), '{}'::jsonb),
    'tallas',   coalesce((select jsonb_object_agg(q.talla, q.n) from (select talla, count(distinct visitante)::int n from v where talla is not null group by talla) q), '{}'::jsonb),
    'prendas',  coalesce((select jsonb_agg(jsonb_build_object('id', q.product_id, 'personas', q.n, 'carritos', q.c) order by q.n desc, q.c desc, q.product_id)
                   from (select p.product_id, count(distinct p.visitante)::int n, (count(distinct p.visitante) filter (where p.carrito))::int c
                           from public.visitas_prendas p, r where p.dia between r.desde and r.hoy
                          group by p.product_id order by 2 desc, 3 desc, 1 limit 40) q), '[]'::jsonb)
  )
$$;

-- ---------------------------------------------------------------------------
-- 3. PERMISOS: la tienda solo puede llamar pedir_aviso y contar_visita
-- ---------------------------------------------------------------------------
alter table public.avisos          enable row level security;
alter table public.visitas         enable row level security;
alter table public.visitas_prendas enable row level security;

revoke all on public.avisos, public.visitas, public.visitas_prendas from public, anon, authenticated;
revoke all on sequence public.avisos_id_seq from public, anon, authenticated;
grant select, delete on public.avisos to authenticated;
grant update (avisado) on public.avisos to authenticated;
grant select on public.visitas, public.visitas_prendas to authenticated;

drop policy if exists "admin intensity avisos" on public.avisos;
create policy "admin intensity avisos" on public.avisos for all to authenticated
  using ((select public.es_admin_intensity())) with check ((select public.es_admin_intensity()));
drop policy if exists "admin intensity visitas" on public.visitas;
create policy "admin intensity visitas" on public.visitas for select to authenticated
  using ((select public.es_admin_intensity()));
drop policy if exists "admin intensity visitas prendas" on public.visitas_prendas;
create policy "admin intensity visitas prendas" on public.visitas_prendas for select to authenticated
  using ((select public.es_admin_intensity()));

revoke all on function public.existencia(jsonb, text), public.pedir_aviso(bigint, text, text, text),
  public.contar_visita(uuid, text, text, text, bigint, text), public.visitas_resumen(integer) from public, anon, authenticated;
grant execute on function public.pedir_aviso(bigint, text, text, text),
  public.contar_visita(uuid, text, text, text, bigint, text) to anon, authenticated;
grant execute on function public.visitas_resumen(integer) to authenticated;

notify pgrst, 'reload schema';
commit;
