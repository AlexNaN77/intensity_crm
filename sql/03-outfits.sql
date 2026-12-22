-- Intensity · outfits que Alejandro arma en el CRM y comparte con un enlace.
-- Solo agrega: tres tablas, una vista y tres funciones. No cambia productos, códigos ni pedidos.
-- Necesita 01-codigos.sql. Se puede correr varias veces. Para quitarlo: 03-outfits-deshacer.sql.
begin;

create table if not exists public.outfits (
  id          bigint generated always as identity primary key,
  enlace      text not null unique,          -- intensitywear.store/fit/{enlace}
  nombre      text not null,
  mensaje     text not null default '',
  prendas     bigint[] not null,             -- ids de products, en el orden en que cuelgan
  codigo_id   bigint references public.codigos(id) on delete set null,
  estado      text not null default 'borrador',
  en_tienda   boolean not null default true, -- también sale en la portada de la tienda
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  publicado   timestamptz,
  constraint outfits_enlace  check (enlace ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(enlace) between 2 and 40),
  constraint outfits_nombre  check (length(btrim(nombre)) between 2 and 40),
  constraint outfits_mensaje check (length(mensaje) <= 140),
  constraint outfits_prendas check (cardinality(prendas) between 1 and 6 and array_position(prendas, null) is null),
  constraint outfits_estado  check (estado in ('borrador', 'publicado', 'pausado'))
);

-- Una persona cuenta una sola vez por acción. El visitante es un número al azar, no dice quién es.
create table if not exists public.outfit_eventos (
  outfit_id bigint not null references public.outfits(id) on delete cascade,
  tipo      text not null check (tipo in ('visita', 'guardado', 'carrito')),
  visitante uuid not null,
  creado    timestamptz not null default now(),
  primary key (outfit_id, tipo, visitante)
);
create index if not exists outfit_eventos_creado on public.outfit_eventos (creado);

-- Un pedido se le cuenta a un solo outfit. Las ventas salen de aquí, no de los eventos.
create table if not exists public.outfit_pedidos (
  pedido_id bigint primary key references public.pedidos(id) on delete cascade,
  outfit_id bigint not null references public.outfits(id) on delete restrict,
  creado    timestamptz not null default now()
);
create index if not exists outfit_pedidos_outfit on public.outfit_pedidos (outfit_id);

create or replace function public.outfits_revisa()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.nombre := btrim(new.nombre);
  new.mensaje := btrim(new.mensaje);
  new.actualizado := now();
  if cardinality(new.prendas) <> (select count(distinct x) from unnest(new.prendas) x) then
    raise exception 'El outfit tiene una prenda repetida.' using errcode = '23514';
  end if;
  if (tg_op = 'INSERT' or new.prendas is distinct from old.prendas)
     and exists (select 1 from unnest(new.prendas) x where not exists (select 1 from public.products p where p.id = x)) then
    raise exception 'Una de las prendas ya no existe.' using errcode = '23503';
  end if;
  if tg_op = 'UPDATE' and old.publicado is not null then
    -- Lo que ya se compartió no se rompe.
    if new.enlace <> old.enlace then
      raise exception 'Este enlace ya se compartió, no se puede cambiar.' using errcode = '23514';
    end if;
    new.publicado := old.publicado;
  else
    new.publicado := case when new.estado = 'publicado' then now() end;
  end if;
  return new;
end $$;
drop trigger if exists outfits_revisa on public.outfits;
create trigger outfits_revisa before insert or update on public.outfits
  for each row execute function public.outfits_revisa();

-- Lo que ve quien abre el enlace. Si el código ya venció o está en pausa, no se menciona.
create or replace function public.ver_outfit(p_enlace text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enlace', o.enlace, 'nombre', o.nombre, 'mensaje', o.mensaje,
                            'prendas', to_jsonb(o.prendas), 'codigo', c.codigo)
    from public.outfits o
    left join public.codigos c on c.id = o.codigo_id and c.activo
     and (c.inicia  is null or c.inicia  <= (now() at time zone 'America/Mexico_City')::date)
     and (c.termina is null or c.termina >= (now() at time zone 'America/Mexico_City')::date)
   where o.enlace = lower(btrim(p_enlace)) and o.estado = 'publicado'
$$;

create or replace function public.outfits_tienda()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('enlace', x.enlace, 'nombre', x.nombre, 'mensaje', x.mensaje,
                                               'prendas', to_jsonb(x.prendas)) order by x.publicado desc), '[]'::jsonb)
    from (select * from public.outfits o where o.estado = 'publicado' and o.en_tienda
           order by o.publicado desc limit 12) x
$$;

create or replace function public.registrar_outfit(p_enlace text, p_tipo text, p_visitante uuid, p_llave uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
  v_prendas bigint[];
begin
  select o.id, o.prendas into v_id, v_prendas
    from public.outfits o where o.enlace = p_enlace and o.publicado is not null;
  if v_id is null then return; end if;

  -- El pedido lo reconoce por su llave y solo cuenta si lleva una prenda del outfit.
  if p_tipo = 'pedido' then
    insert into public.outfit_pedidos (pedido_id, outfit_id)
    select p.id, v_id from public.pedidos p
     where p.llave_unica = p_llave and p.creado > now() - interval '1 day'
       and exists (select 1 from jsonb_array_elements(p.items) r where (r->>'id')::bigint = any (v_prendas))
    on conflict do nothing;
    return;
  end if;

  if p_visitante is null or p_tipo is null or p_tipo not in ('visita', 'guardado', 'carrito') then return; end if;
  -- Freno contra bots: hasta 3,000 registros por hora.
  if (select count(*) from (select 1 from public.outfit_eventos e
                             where e.creado > now() - interval '1 hour' limit 3000) x) >= 3000 then return; end if;
  insert into public.outfit_eventos (outfit_id, tipo, visitante) values (v_id, p_tipo, p_visitante)
  on conflict do nothing;
end $$;

create or replace view public.outfits_resumen with (security_invoker = true) as
select o.id, o.enlace, o.nombre, o.mensaje, o.prendas, o.codigo_id, c.codigo, o.estado, o.en_tienda,
       o.creado, o.actualizado, o.publicado,
       e.visitas, e.guardados, e.carritos, p.pedidos, p.confirmados, p.vendido
  from public.outfits o
  left join public.codigos c on c.id = o.codigo_id
  cross join lateral (
    select count(*) filter (where x.tipo = 'visita')::int   as visitas,
           count(*) filter (where x.tipo = 'guardado')::int as guardados,
           count(*) filter (where x.tipo = 'carrito')::int  as carritos
      from public.outfit_eventos x where x.outfit_id = o.id) e
  cross join lateral (
    select count(*)::int                                                     as pedidos,
           count(*) filter (where q.estado = 'confirmado')::int              as confirmados,
           coalesce(sum(q.total) filter (where q.estado = 'confirmado'), 0)  as vendido
      from public.outfit_pedidos y join public.pedidos q on q.id = y.pedido_id where y.outfit_id = o.id) p;

alter table public.outfits        enable row level security;
alter table public.outfit_eventos enable row level security;
alter table public.outfit_pedidos enable row level security;

revoke all on public.outfits, public.outfit_eventos, public.outfit_pedidos, public.outfits_resumen from public, anon, authenticated;
revoke all on sequence public.outfits_id_seq from public, anon, authenticated;
grant select, insert, update, delete on public.outfits to authenticated;
grant select on public.outfit_eventos, public.outfit_pedidos, public.outfits_resumen to authenticated;

drop policy if exists "admin intensity outfits" on public.outfits;
create policy "admin intensity outfits" on public.outfits for all to authenticated
  using ((select public.es_admin_intensity())) with check ((select public.es_admin_intensity()));
drop policy if exists "admin intensity outfit eventos" on public.outfit_eventos;
create policy "admin intensity outfit eventos" on public.outfit_eventos for select to authenticated
  using ((select public.es_admin_intensity()));
drop policy if exists "admin intensity outfit pedidos" on public.outfit_pedidos;
create policy "admin intensity outfit pedidos" on public.outfit_pedidos for select to authenticated
  using ((select public.es_admin_intensity()));

revoke all on function public.outfits_revisa(), public.ver_outfit(text), public.outfits_tienda(),
  public.registrar_outfit(text, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.ver_outfit(text), public.outfits_tienda(),
  public.registrar_outfit(text, text, uuid, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
