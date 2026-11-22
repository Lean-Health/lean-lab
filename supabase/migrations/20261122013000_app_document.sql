-- Cloud copy of the demo workflow.
-- The existing cases, specimens, blocks, slides, pathologists and doctors tables stay as they are.
-- Nothing here is readable through the public API: anon and authenticated have no grants and no policy.
-- The runtime role is created without a login secret. Set that secret outside this file.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'lean_runtime') then
    create role lean_runtime nologin;
  end if;
end $$;

create table public.app_document (
  id text primary key,
  body jsonb not null,
  updated_at timestamptz not null default now(),
  constraint app_document_id_main check (id = 'main')
);

create table public.app_files (
  path text primary key,
  bytes bytea not null,
  content_type text not null,
  created_at timestamptz not null default now(),
  constraint app_files_size check (octet_length(bytes) <= 10485760),
  constraint app_files_path_safe check (
    path ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,240}$'
    and path !~ '\.\.'
  )
);

alter table public.app_document enable row level security;
alter table public.app_files enable row level security;
alter table public.app_document force row level security;
alter table public.app_files force row level security;

revoke all on table public.app_document from public, anon, authenticated;
revoke all on table public.app_files from public, anon, authenticated;

grant connect on database postgres to lean_runtime;
grant usage on schema public to lean_runtime;
grant select, insert, update, delete on public.app_document to lean_runtime;
grant select, insert, update, delete on public.app_files to lean_runtime;

create policy app_document_runtime
  on public.app_document
  for all
  to lean_runtime
  using (true)
  with check (true);

create policy app_files_runtime
  on public.app_files
  for all
  to lean_runtime
  using (true)
  with check (true);

comment on table public.app_document is
  'Private workflow document for the Vercel demo. Existing case tables are not migrated into this row.';
comment on table public.app_files is
  'Private gross photos and uploads. Served only through the signed file route.';
