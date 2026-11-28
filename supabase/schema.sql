-- Nimi portfolio: database setup (already applied to the Supabase project as
-- migrations "portfolio_schema" and "storage_admin_select"). Kept here as the reference.

-- Who is the admin
create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select coalesce(lower(auth.jwt() ->> 'email') = 'victoradoji4@gmail.com', false) $$;

-- Block every sign-up except the admin email
create or replace function public.only_admin_signup()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) <> 'victoradoji4@gmail.com' then
    raise exception 'Sign-ups are closed';
  end if;
  return new;
end $$;
revoke execute on function public.only_admin_signup() from public, anon, authenticated;
drop trigger if exists only_admin_signup on auth.users;
create trigger only_admin_signup before insert on auth.users
  for each row execute function public.only_admin_signup();

-- Settings: key -> json value
create table public.settings (key text primary key, value jsonb not null default '""'::jsonb, updated_at timestamptz not null default now());

create table public.about_paragraphs (id uuid primary key default gen_random_uuid(), body text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.what_items (id uuid primary key default gen_random_uuid(), title text not null default '', body text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.stats (id uuid primary key default gen_random_uuid(), label text not null default '', value numeric not null default 0, suffix text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.threads (id uuid primary key default gen_random_uuid(), topic text not null default '', takeaway text not null default '', link text not null default '', button text not null default 'Read', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.motion_items (id uuid primary key default gen_random_uuid(), title text not null default '', image_path text, video_path text, link text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.videos (id uuid primary key default gen_random_uuid(), title text not null default '', length text not null default '', image_path text, video_path text, link text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.builds (id uuid primary key default gen_random_uuid(), kind text not null default '', title text not null default '', body text not null default '', image_path text, link text not null default '', button text not null default 'View project', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.projects (id uuid primary key default gen_random_uuid(), name text not null default '', logo_path text, sort_order int not null default 0, created_at timestamptz not null default now());
create table public.project_posts (id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade, title text not null default '', url text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());
create index project_posts_project_idx on public.project_posts(project_id, sort_order);
create table public.now_items (id uuid primary key default gen_random_uuid(), title text not null default '', status text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());
create table public.contact_links (id uuid primary key default gen_random_uuid(), label text not null default '', value text not null default '', href text not null default '', sort_order int not null default 0, created_at timestamptz not null default now());

-- RLS: everyone reads, only the admin writes
do $$
declare t text;
begin
  foreach t in array array['settings','about_paragraphs','what_items','stats','threads','motion_items','videos','builds','projects','project_posts','now_items','contact_links'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Storage buckets: public read (via public URLs), admin-only write
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('images', 'images', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif','image/avif']),
  ('videos', 'videos', true, 52428800, array['video/mp4','video/webm','video/quicktime']),
  ('logos',  'logos',  true, 5242880,  array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "portfolio admin select" on storage.objects for select to authenticated
  using (bucket_id in ('images','videos','logos') and (select public.is_admin()));
create policy "portfolio admin insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('images','videos','logos') and (select public.is_admin()));
create policy "portfolio admin update" on storage.objects for update to authenticated
  using (bucket_id in ('images','videos','logos') and (select public.is_admin()))
  with check (bucket_id in ('images','videos','logos') and (select public.is_admin()));
create policy "portfolio admin delete" on storage.objects for delete to authenticated
  using (bucket_id in ('images','videos','logos') and (select public.is_admin()));
