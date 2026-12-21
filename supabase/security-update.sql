-- MAX PAGE · security update (letters for login attempts + comment anti-spam)
-- Safe to run more than once.

-- 1) Private log of admin login attempts (only the admin-guard edge function writes, with the secret key)
create table if not exists public.security_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('wrong_password','not_admin','blocked','admin_ok')),
  ip text,
  country text,
  region text,
  city text,
  isp text,
  user_agent text,
  language text,
  timezone text,
  screen text,
  email_tried text,
  details jsonb not null default '{}'::jsonb
);
create index if not exists security_events_ip_time on public.security_events (ip, created_at desc);
create index if not exists security_events_time on public.security_events (created_at desc);
alter table public.security_events enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'security_events'
                 and policyname = 'admin reads security events') then
    create policy "admin reads security events" on public.security_events
      for select to authenticated
      using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'security_events'
                 and policyname = 'admin deletes security events') then
    create policy "admin deletes security events" on public.security_events
      for delete to authenticated
      using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
  end if;
end $$;

revoke all on public.security_events from anon, authenticated;
grant select, delete on public.security_events to authenticated;
grant all on public.security_events to service_role;
grant select on public.admin_users to service_role;

-- 2) Comment anti-spam: per-visitor limit (hashed IP, never stored raw), duplicates, global flood cap
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_salt (
  id boolean primary key default true check (id),
  salt text not null default encode(extensions.gen_random_bytes(16), 'hex')
);
insert into private.app_salt default values on conflict do nothing;

alter table public.comments add column if not exists ip_hash text;
create index if not exists comments_ip_time on public.comments (ip_hash, created_at desc);
create index if not exists comments_time on public.comments (created_at desc);

create or replace function private.comments_antispam()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hdrs json;
  client_ip text;
  recent int;
  total int;
begin
  begin
    hdrs := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    hdrs := null;
  end;
  client_ip := coalesce(
    nullif(hdrs->>'cf-connecting-ip', ''),
    nullif(trim(split_part(hdrs->>'x-forwarded-for', ',', 1)), ''),
    nullif(hdrs->>'x-real-ip', '')
  );

  new.created_at := now();
  new.message := trim(new.message);

  if client_ip is not null then
    new.ip_hash := encode(extensions.digest(client_ip || (select salt from private.app_salt), 'sha256'), 'hex');
    select count(*) into recent from public.comments
      where ip_hash = new.ip_hash and created_at > now() - interval '10 minutes';
    if recent >= 3 then
      raise exception 'Demasiados mensajes seguidos. Espera unos minutos.' using errcode = 'P0001';
    end if;
  end if;

  if exists (select 1 from public.comments
             where lower(message) = lower(new.message) and created_at > now() - interval '1 hour') then
    raise exception 'Este mensaje ya se recibió.' using errcode = 'P0001';
  end if;

  select count(*) into total from public.comments where created_at > now() - interval '10 minutes';
  if total >= 30 then
    raise exception 'Ahora mismo hay demasiados mensajes. Inténtalo más tarde.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;
revoke execute on function private.comments_antispam() from public, anon, authenticated;

create or replace trigger comments_antispam before insert on public.comments
  for each row execute function private.comments_antispam();
