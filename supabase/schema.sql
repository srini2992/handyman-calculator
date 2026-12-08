-- Supabase schema for cloud sync (used when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set).
-- Run in the Supabase SQL editor. Every table is private to its owner via row-level security.

create table if not exists public.projects (
  id          uuid primary key,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  family_id   uuid not null,
  name        text not null,
  status      text not null check (status in ('Lead','Quoted','Won','In progress','Done')),
  archived    boolean not null default false,
  data        jsonb not null,               -- the full Project object (inputs, overrides, labor, business, change orders)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists projects_owner_idx on public.projects(owner_id, updated_at desc);

create table if not exists public.catalog_items (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key      text not null,
  data     jsonb not null,                  -- CatalogItem
  primary key (owner_id, key)
);

create table if not exists public.app_settings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data     jsonb not null                   -- labor settings, theme
);

create table if not exists public.photos (
  id         uuid primary key,
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  caption    text not null default '',
  path       text not null,                 -- object path in the private 'project-photos' storage bucket
  created_at timestamptz not null default now()
);

alter table public.projects      enable row level security;
alter table public.catalog_items enable row level security;
alter table public.app_settings  enable row level security;
alter table public.photos        enable row level security;

create policy "own projects"  on public.projects      for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own catalog"   on public.catalog_items for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own settings"  on public.app_settings  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own photos"    on public.photos        for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Private storage bucket for photos, readable only by the owner (path prefix = user id).
insert into storage.buckets (id, name, public) values ('project-photos', 'project-photos', false) on conflict do nothing;
create policy "own photo objects" on storage.objects for all
  using (bucket_id = 'project-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'project-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Disable public sign-ups in Authentication settings and create only your own user: this is an internal tool.
