-- =====================================================================
-- Álbum 5 anos — schema completo do Supabase
-- Rodar UMA vez no SQL Editor do projeto (Dashboard > SQL Editor > New query)
-- =====================================================================

-- ---------- Membros (só as duas pessoas do álbum) ----------
create table if not exists public.members (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role         text not null check (role in ('owner', 'partner')),
  last_seen_at timestamptz
);
alter table public.members add column if not exists last_seen_at timestamptz;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

-- ---------- Álbum (linha única) ----------
create table if not exists public.album (
  id            int primary key default 1 check (id = 1),
  settings      jsonb not null default '{}'::jsonb,
  bow_untied_at timestamptz,
  updated_at    timestamptz not null default now()
);
insert into public.album (id) values (1) on conflict do nothing;

-- ---------- Páginas ----------
create table if not exists public.pages (
  id         uuid primary key default gen_random_uuid(),
  position   double precision not null,
  bg_color   text,
  created_at timestamptz not null default now()
);
create index if not exists pages_position_idx on public.pages (position);

-- ---------- Elementos (fotos, textos e adesivos) ----------
create table if not exists public.elements (
  id         uuid primary key default gen_random_uuid(),
  page_id    uuid not null references public.pages(id) on delete cascade,
  kind       text not null constraint elements_kind_check check (kind in ('photo', 'text', 'sticker')),
  x          real not null,
  y          real not null,
  w          real not null,
  h          real not null,
  rotation   real not null default 0,
  z          int  not null default 0,
  props      jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() -- quem criou (não muda nos updates)
);
alter table public.elements add column if not exists created_at timestamptz not null default now();
-- reexecutável: garante que a regra de tipos inclui 'sticker' mesmo em bancos criados antes
alter table public.elements drop constraint if exists elements_kind_check;
alter table public.elements add constraint elements_kind_check check (kind in ('photo', 'text', 'sticker'));
create index if not exists elements_page_idx on public.elements (page_id);

-- ---------- RLS: só membros leem/escrevem ----------
alter table public.members  enable row level security;
alter table public.album    enable row level security;
alter table public.pages    enable row level security;
alter table public.elements enable row level security;

-- Permissões explícitas (projetos novos podem vir sem "Grant API access to new tables automatically").
-- Quem não é membro continua sem ver nada por causa do RLS acima.
grant usage on schema public to authenticated;
revoke all on public.members, public.album, public.pages, public.elements from anon;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.album, public.pages, public.elements to authenticated;
grant execute on function public.is_member() to authenticated;

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (public.is_member());

drop policy if exists album_all on public.album;
create policy album_all on public.album for all to authenticated
  using (public.is_member()) with check (public.is_member());

drop policy if exists pages_all on public.pages;
create policy pages_all on public.pages for all to authenticated
  using (public.is_member()) with check (public.is_member());

drop policy if exists elements_all on public.elements;
create policy elements_all on public.elements for all to authenticated
  using (public.is_member()) with check (public.is_member());

-- ---------- Desbloqueio automático de páginas ----------
-- Ordem exibida: [página especial] + páginas de conteúdo (p1..pn).
-- Pares abertos: (especial, p1), (p2, p3), (p4, p5)...
-- Quando o último par tem pelo menos 1 elemento em cada página, cria mais 2.
create or replace function public.ensure_trailing_spread() returns void
language plpgsql security definer set search_path = public as $$
declare
  n          int;
  maxpos     double precision;
  incomplete int;
begin
  perform pg_advisory_xact_lock(20211211);
  select count(*), coalesce(max(position), 0) into n, maxpos from pages;

  if n = 0 then
    insert into pages (position) values (1);
    return;
  end if;

  if n % 2 = 0 then -- paridade quebrada: completa o par
    insert into pages (position) values (maxpos + 1);
    return;
  end if;

  select count(*) into incomplete
  from (select id from pages order by position desc limit (case when n = 1 then 1 else 2 end)) last_pages
  where not exists (select 1 from elements e where e.page_id = last_pages.id);

  if incomplete = 0 then
    insert into pages (position) values (maxpos + 1), (maxpos + 2);
  end if;
end $$;

create or replace function public.trg_ensure_trailing_spread() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.ensure_trailing_spread();
  return null;
end $$;

drop trigger if exists elements_unlock on public.elements;
create trigger elements_unlock after insert on public.elements
  for each statement execute function public.trg_ensure_trailing_spread();

select public.ensure_trailing_spread(); -- cria a 1ª página

-- ---------- Novidades: devolve a última visita anterior e marca a visita atual ----------
create or replace function public.touch_last_seen() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare prev timestamptz;
begin
  select last_seen_at into prev from members where user_id = auth.uid();
  update members set last_seen_at = now() where user_id = auth.uid();
  return prev;
end $$;
revoke execute on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;

-- ---------- Keep-alive (GitHub Actions chama a cada ~6 dias) ----------
create or replace function public.ping() returns text
language sql stable as $$ select 'pong'::text $$;
grant execute on function public.ping() to anon, authenticated;

-- ---------- Realtime ----------
do $$ begin
  alter publication supabase_realtime add table public.album, public.pages, public.elements;
exception when duplicate_object then null; end $$;

-- ---------- Storage (fotos, bucket privado) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 8388608, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists photos_read on storage.objects;
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_member());

drop policy if exists photos_insert on storage.objects;
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member());

drop policy if exists photos_delete on storage.objects;
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.is_member());
