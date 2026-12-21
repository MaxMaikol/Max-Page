-- MAX PAGE: ejecutar en Supabase SQL Editor.
-- 1) Crea una cuenta en Authentication > Users (email + contraseña privada).
-- 2) Copia el UUID de esa cuenta y reemplázalo en el INSERT de abajo.
-- 3) Nunca uses la service_role key en el navegador ni la guardes en GitHub.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tools (
  id text primary key,
  name text not null,
  description text not null,
  category text not null default 'Otros',
  path text not null,
  image_url text,
  published boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id bigint generated always as identity primary key,
  type text not null check (type in ('idea','bug','tool','other')),
  tool_id text,
  message text not null check (char_length(message) between 1 and 1500),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.tools enable row level security;
alter table public.comments enable row level security;

-- Solo el usuario autenticado que figura en admin_users puede consultar su propio permiso.
drop policy if exists "admin can read own admin record" on public.admin_users;
create policy "admin can read own admin record" on public.admin_users
for select to authenticated using (user_id = auth.uid());

-- Catálogo público de herramientas publicadas; solo admin puede escribir.
drop policy if exists "public can read published tools" on public.tools;
create policy "public can read published tools" on public.tools
for select to anon, authenticated using (published = true or exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
drop policy if exists "admin can manage tools" on public.tools;
create policy "admin can manage tools" on public.tools
for all to authenticated using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Visitantes pueden enviar comentarios anónimos; solo admin puede leer y borrar.
drop policy if exists "anyone can submit feedback" on public.comments;
create policy "anyone can submit feedback" on public.comments
for insert to anon, authenticated with check (char_length(message) between 1 and 1500 and type in ('idea','bug','tool','other'));
drop policy if exists "admin can read feedback" on public.comments;
create policy "admin can read feedback" on public.comments
for select to authenticated using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
drop policy if exists "admin can delete feedback" on public.comments;
create policy "admin can delete feedback" on public.comments
for delete to authenticated using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Crear el bucket público 'tools' desde Storage o ejecutar:
insert into storage.buckets (id, name, public) values ('tools','tools',true)
on conflict (id) do update set public = true;

-- Archivos públicos para ejecutar las herramientas; las subidas/borrados requieren admin.
drop policy if exists "public can read tool files" on storage.objects;
create policy "public can read tool files" on storage.objects
for select to anon, authenticated using (bucket_id = 'tools');
drop policy if exists "admin can upload tool files" on storage.objects;
create policy "admin can upload tool files" on storage.objects
for insert to authenticated with check (bucket_id = 'tools' and exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
drop policy if exists "admin can update tool files" on storage.objects;
create policy "admin can update tool files" on storage.objects
for update to authenticated using (bucket_id = 'tools' and exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
with check (bucket_id = 'tools' and exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
drop policy if exists "admin can delete tool files" on storage.objects;
create policy "admin can delete tool files" on storage.objects
for delete to authenticated using (bucket_id = 'tools' and exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Habilita Realtime para la tabla de herramientas si quieres recibir cambios al instante.
-- La presencia online usa Realtime Presence channels; permite conexiones anónimas al proyecto.

-- Catálogo inicial. Los paths relativos funcionan desde la raíz de GitHub Pages.
insert into public.tools (id,name,description,category,path,image_url,published,sort_order)
values
('max-pdf','MAX PDF Mobile','Abre, anota, firma y organiza documentos PDF desde el móvil o el ordenador.','PDF','tools/max-pdf/','assets/tool-covers/max-pdf.svg',true,10),
('cv-builder','בונה קורות חיים','בונה קורות חיים בעברית עם עיצובים, עריכת תוכן וייצוא ל‑PDF.','Utilidades','tools/cv-builder/','assets/tool-covers/cv-builder.svg',true,20)
on conflict (id) do update set name=excluded.name, description=excluded.description, category=excluded.category, path=excluded.path, image_url=excluded.image_url, published=true, sort_order=excluded.sort_order;

-- Después de crear el usuario en Authentication, agrega su UUID así:
-- insert into public.admin_users (user_id) values ('PEGA-AQUI-EL-UUID-DE-TU-USUARIO-AUTH');
