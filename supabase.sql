-- Lia Sheccid | Inicialización segura e idempotente.
-- Ejecutar como postgres en SQL Editor. No contiene contraseñas ni service-role keys.
begin;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists lia_private;
revoke all on schema lia_private from public, anon, authenticated;
grant usage on schema lia_private to anon, authenticated;

create table if not exists lia_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table lia_private.admins enable row level security;
revoke all on lia_private.admins from public, anon, authenticated;
drop policy if exists lia_admins_deny_clients on lia_private.admins;
create policy lia_admins_deny_clients on lia_private.admins for all to anon, authenticated using (false) with check (false);

create or replace function lia_private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(select 1 from lia_private.admins a where a.user_id=auth.uid())
$$;
revoke all on function lia_private.is_admin() from public, anon, authenticated;
grant execute on function lia_private.is_admin() to authenticated;

create table if not exists public.lia_event (
 id smallint primary key default 1 check(id=1),
 baby text not null check(char_length(baby) between 1 and 80),
 event_date date not null,
 event_time time not null,
 venue text not null default '' check(char_length(venue)<=120),
 address text not null default '' check(char_length(address)<=300),
 map_url text not null default '' check(char_length(map_url)<=2000),
 music text not null default 'music:1' check(char_length(music)<=2000),
 music_title text not null default 'Melodía del bosque' check(char_length(music_title)<=100),
 video text not null default '' check(char_length(video)<=2000),
 video_sound boolean not null default false,
 message text not null default '' check(char_length(message)<=500),
 hero_design text not null default 'esquinas' check(hero_design in ('esquinas','sentados','abrazo','globos')),
 updated_at timestamptz not null default now()
);
alter table public.lia_event
 add column if not exists gift_enabled boolean not null default false,
 add column if not exists gift_card text not null default '' check((gift_card = '' and not gift_enabled) or gift_card ~ '^[0-9]{16}$'),
 add column if not exists gift_recipient text not null default '' check(char_length(gift_recipient) <= 120),
 add column if not exists gift_bank text not null default '' check(char_length(gift_bank) <= 80),
 add column if not exists gift_message text not null default '' check(char_length(gift_message) <= 700);

alter table public.lia_event add column if not exists section_order text[] not null
 default array['cover','countdown','detalles','video-section','gift-section','rsvp','closing']::text[]
 check (array_ndims(section_order) = 1 and cardinality(section_order) = 7 and section_order @>
 array['cover','countdown','detalles','video-section','gift-section','rsvp','closing']::text[]);

insert into public.lia_event(id,baby,event_date,event_time,message) values(1,'Lia Sheccid','2027-01-04','17:00','Una dulce aventura está por comenzar. Acompáñanos a celebrar la llegada de nuestra pequeña, entre flores, miel y mucho amor.') on conflict(id) do nothing;

create table if not exists public.lia_guests (
 id uuid primary key default gen_random_uuid(),
 token text not null unique default encode(extensions.gen_random_bytes(24),'hex') check(token ~ '^[a-f0-9]{48}$'),
 name text not null check(char_length(btrim(name)) between 1 and 120),
 phone text not null default '' check(char_length(phone)<=40),
 passes integer not null default 1 check(passes between 1 and 100),
 status text not null default 'pending' check(status in ('pending','yes','no')),
 attendees integer not null default 0,
 message text not null default '' check(char_length(message)<=500),
 created_at timestamptz not null default now(),
 answered_at timestamptz,
 check((status='yes' and attendees between 1 and passes) or (status in ('no','pending') and attendees=0))
);
alter table public.lia_guests add column if not exists gift_visible boolean not null default true;

alter table public.lia_event enable row level security;
alter table public.lia_guests enable row level security;
revoke all on public.lia_event, public.lia_guests from public, anon, authenticated;
grant select,update on public.lia_event to authenticated;
grant select,insert,update,delete on public.lia_guests to authenticated;

drop policy if exists lia_event_admin_read on public.lia_event;
create policy lia_event_admin_read on public.lia_event for select to authenticated using ((select lia_private.is_admin()));
drop policy if exists lia_event_admin_update on public.lia_event;
create policy lia_event_admin_update on public.lia_event for update to authenticated using ((select lia_private.is_admin())) with check ((select lia_private.is_admin()));
drop policy if exists lia_guest_admin_read on public.lia_guests;
create policy lia_guest_admin_read on public.lia_guests for select to authenticated using ((select lia_private.is_admin()));
drop policy if exists lia_guest_admin_insert on public.lia_guests;
create policy lia_guest_admin_insert on public.lia_guests for insert to authenticated with check ((select lia_private.is_admin()));
drop policy if exists lia_guest_admin_update on public.lia_guests;
create policy lia_guest_admin_update on public.lia_guests for update to authenticated using ((select lia_private.is_admin())) with check ((select lia_private.is_admin()));
drop policy if exists lia_guest_admin_delete on public.lia_guests;
create policy lia_guest_admin_delete on public.lia_guests for delete to authenticated using ((select lia_private.is_admin()));

-- El esquema interno no se expone a PostgREST. Funciones privadas con privilegios
-- restringidos y búsqueda de token exacta; ninguna permite listar ni filtrar invitados.
create or replace function lia_private.invitation(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare g public.lia_guests%rowtype; e public.lia_event%rowtype; payload jsonb;
begin
 select * into e from public.lia_event where id=1;
 payload := jsonb_build_object('baby',e.baby,'event_date',e.event_date,'event_time',e.event_time,
 'music',e.music,'music_title',e.music_title,'video',e.video,'video_sound',e.video_sound,'message',e.message,'hero_design',e.hero_design,'section_order',e.section_order);
 if p_token is null or p_token='' then return jsonb_build_object('valid',false,'generic',true,'event',payload,'guest',null); end if;
 if p_token !~ '^[a-f0-9]{48}$' then return jsonb_build_object('valid',false,'generic',false,'event',payload,'guest',null); end if;
 select * into g from public.lia_guests where token=p_token;
 if not found then return jsonb_build_object('valid',false,'generic',false,'event',payload,'guest',null); end if;
 payload := payload || jsonb_build_object('venue',e.venue,'address',e.address,'map_url',e.map_url);
 if g.gift_visible and e.gift_enabled and e.gift_card ~ '^[0-9]{16}$' then
  payload := payload || jsonb_build_object('gift_enabled',true,'gift_card',e.gift_card,
    'gift_recipient',e.gift_recipient,'gift_bank',e.gift_bank,'gift_message',e.gift_message);
 end if;
 return jsonb_build_object('valid',true,'generic',false,'event',payload,
 'guest',jsonb_build_object('name',g.name,'passes',g.passes,'status',g.status,'attendees',g.attendees,'message',g.message));
end
$$;
create or replace function lia_private.respond(p_token text,p_status text,p_attendees integer,p_message text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.lia_guests%rowtype;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{48}$' then return jsonb_build_object('ok',false,'error','Enlace inválido o desactivado.'); end if;
 if p_status is null or p_status not in ('yes','no') then return jsonb_build_object('ok',false,'error','Respuesta no válida.'); end if;
 if char_length(coalesce(p_message,''))>500 then return jsonb_build_object('ok',false,'error','El mensaje admite hasta 500 caracteres.'); end if;
 update public.lia_guests set status=p_status,attendees=case when p_status='no' then 0 else p_attendees end,
 message=coalesce(p_message,''),answered_at=now()
 where token=p_token and (p_status='no' or p_attendees between 1 and passes)
 returning * into g;
 if not found then return jsonb_build_object('ok',false,'error','Enlace inválido o número de asistentes fuera de los pases asignados.'); end if;
 return jsonb_build_object('ok',true,'guest',jsonb_build_object('name',g.name,'passes',g.passes,'status',g.status,'attendees',g.attendees,'message',g.message));
end
$$;
revoke all on function lia_private.invitation(text),lia_private.respond(text,text,integer,text) from public, anon, authenticated;
grant execute on function lia_private.invitation(text),lia_private.respond(text,text,integer,text) to anon, authenticated;

-- API pública mínima: wrappers invoker, sin SECURITY DEFINER en esquema público.
create or replace function public.lia_invitation(p_token text default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select lia_private.invitation(p_token)
$$;
create or replace function public.lia_respond(p_token text,p_status text,p_attendees integer,p_message text default '')
returns jsonb language sql security invoker set search_path = '' as $$
 select lia_private.respond(p_token,p_status,p_attendees,p_message)
$$;
create or replace function public.lia_is_admin()
returns boolean language sql stable security invoker set search_path = '' as $$
 select lia_private.is_admin()
$$;
revoke all on function public.lia_invitation(text),public.lia_respond(text,text,integer,text),public.lia_is_admin() from public, anon, authenticated;
grant execute on function public.lia_invitation(text),public.lia_respond(text,text,integer,text) to anon, authenticated;
grant execute on function public.lia_is_admin() to authenticated;

-- Multimedia: lectura por URL pública, subida únicamente de organizadores.
-- No se guardan invitados ni datos personales en este bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('lia-media','lia-media',true,26214400,array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-wav','audio/ogg','video/mp4','video/webm'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists lia_media_read_admin on storage.objects;
create policy lia_media_read_admin on storage.objects for select to authenticated using(bucket_id='lia-media' and (select lia_private.is_admin()));
drop policy if exists lia_media_insert_admin on storage.objects;
create policy lia_media_insert_admin on storage.objects for insert to authenticated with check(bucket_id='lia-media' and (select lia_private.is_admin()));
drop policy if exists lia_media_delete_admin on storage.objects;
create policy lia_media_delete_admin on storage.objects for delete to authenticated using(bucket_id='lia-media' and (select lia_private.is_admin()));

-- Gastos y abonos privados del organizador. Los importes están en centavos de MXN.
create table if not exists public.lia_expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  total_cents integer not null check (total_cents between 1 and 1000000000),
  paid_cents integer not null default 0,
  created_at timestamptz not null default now(),
  constraint lia_expenses_balance check (paid_cents between 0 and total_cents)
);
create table if not exists public.lia_expense_payments (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.lia_expenses(id) on delete cascade,
  amount_cents integer not null check (amount_cents between 1 and 1000000000),
  paid_on date,
  method text not null default '' check (char_length(method) <= 40),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists lia_expense_payments_expense_idx on public.lia_expense_payments(expense_id);

alter table public.lia_expenses enable row level security;
alter table public.lia_expense_payments enable row level security;
revoke all on public.lia_expenses, public.lia_expense_payments from public, anon, authenticated;
grant select, delete on public.lia_expenses, public.lia_expense_payments to authenticated;
grant insert(title,total_cents), update(title,total_cents) on public.lia_expenses to authenticated;
grant insert(expense_id,amount_cents,paid_on,method,note) on public.lia_expense_payments to authenticated;

drop policy if exists lia_expenses_admin_all on public.lia_expenses;
create policy lia_expenses_admin_all on public.lia_expenses for all to authenticated
  using ((select lia_private.is_admin())) with check ((select lia_private.is_admin()));
drop policy if exists lia_expense_payments_admin_all on public.lia_expense_payments;
create policy lia_expense_payments_admin_all on public.lia_expense_payments for all to authenticated
  using ((select lia_private.is_admin())) with check ((select lia_private.is_admin()));

-- La actualización del gasto serializa los abonos concurrentes. El saldo se valida en la misma transacción.
create or replace function lia_private.sync_expense_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.lia_expenses set paid_cents=paid_cents+new.amount_cents where id=new.expense_id;
    return new;
  end if;
  update public.lia_expenses set paid_cents=paid_cents-old.amount_cents where id=old.expense_id;
  return old;
end;
$$;
revoke all on function lia_private.sync_expense_payment() from public, anon, authenticated;
drop trigger if exists lia_expense_payment_sync on public.lia_expense_payments;
create trigger lia_expense_payment_sync after insert or delete on public.lia_expense_payments
for each row execute function lia_private.sync_expense_payment();

alter table public.lia_expenses
  add column if not exists category text not null default 'Sin categoría'
  check (char_length(btrim(category)) between 1 and 80);
grant insert(category), update(category) on public.lia_expenses to authenticated;

-- Grupos privados para organizar las invitaciones del evento.
create table if not exists public.lia_guest_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80)
);
create unique index if not exists lia_guest_groups_name_uidx on public.lia_guest_groups(lower(name));
alter table public.lia_guest_groups enable row level security;
revoke all on public.lia_guest_groups from public, anon, authenticated;
grant select, delete on public.lia_guest_groups to authenticated;
grant insert(name), update(name) on public.lia_guest_groups to authenticated;
drop policy if exists lia_guest_groups_admin_all on public.lia_guest_groups;
create policy lia_guest_groups_admin_all on public.lia_guest_groups for all to authenticated
  using ((select lia_private.is_admin())) with check ((select lia_private.is_admin()));

alter table public.lia_guests add column if not exists group_id uuid
  references public.lia_guest_groups(id) on delete set null;
create index if not exists lia_guests_group_idx on public.lia_guests(group_id);

-- Operaciones de selección múltiple dentro del panel autorizado.
create or replace function public.lia_move_guests(p_ids uuid[], p_group_id uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare changed integer;
begin
  if not lia_private.is_admin() then
    raise exception 'Acceso de administrador requerido.' using errcode='42501';
  end if;
  update public.lia_guests set group_id=p_group_id
  where id=any(p_ids);
  get diagnostics changed = row_count;
  return changed;
end;
$$;

create or replace function public.lia_delete_guests(p_ids uuid[])
returns integer language plpgsql security invoker set search_path = '' as $$
declare changed integer;
begin
  if not lia_private.is_admin() then
    raise exception 'Acceso de administrador requerido.' using errcode='42501';
  end if;
  delete from public.lia_guests where id=any(p_ids);
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.lia_move_guests(uuid[],uuid), public.lia_delete_guests(uuid[]) from public, anon, authenticated;
grant execute on function public.lia_move_guests(uuid[],uuid), public.lia_delete_guests(uuid[]) to authenticated;

-- Etiqueta interna de la lista de invitados. Las funciones públicas solo devuelven el nombre.
alter table public.lia_guests
  add column if not exists internal_tag text not null default ''
  check (char_length(internal_tag) <= 80);

-- Autorizar administrador (crear primero el usuario desde Authentication > Users).
-- Cambiar el UUID del ejemplo por el UUID auténtico, y ejecutar sólo esa línea:
-- INSERT INTO lia_private.admins(user_id) VALUES ('00000000-0000-0000-0000-000000000000') ON CONFLICT DO NOTHING;
commit;
