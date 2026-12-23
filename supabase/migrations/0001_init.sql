-- Mapsake bulut şeması. Supabase panelinde SQL Editor'a yapıştırılıp bir kez çalıştırılır.
-- begin/commit: bir satır bile hata verirse hiçbir şey yarım kalmaz.
begin;

-- ---------------------------------------------------------------------------
-- 1) Tablolar
-- ---------------------------------------------------------------------------
-- Telefondaki tabloların bulut karşılığı. id'leri telefon üretir (UUID), böylece internetsiz
-- eklenen anı buluta çıkınca kimliği değişmez.
-- Etiket ve kişiler burada ayrı tablo değil, doğrudan anının içinde metin listesi: yedek için yeterli.

create table public.memories (
  id              uuid primary key,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title           text not null,
  note            text,
  happened_at     timestamptz not null,
  latitude        double precision,
  longitude       double precision,
  place_name      text,
  location_source text check (location_source in ('exif', 'device', 'manual')),
  emotion         text,
  tags            text[] not null default '{}',
  people          text[] not null default '{}',
  created_at      timestamptz not null,
  updated_at      timestamptz not null,
  deleted_at      timestamptz,
  unique (id, user_id)
);
create index memories_user_happened_idx on public.memories (user_id, happened_at desc);

create table public.photos (
  id           uuid primary key,
  memory_id    uuid not null,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path text not null, -- dosyanın 'photos' deposundaki yeri: <user_id>/<photo_id>.jpg
  width        integer,
  height       integer,
  sort_order   integer not null default 0,
  taken_at     timestamptz,
  created_at   timestamptz not null,
  -- Fotoğraf yalnızca aynı kullanıcının anısına bağlanabilir
  foreign key (memory_id, user_id) references public.memories (id, user_id) on delete cascade
);
create index photos_memory_idx on public.photos (memory_id, user_id);
create index photos_user_idx on public.photos (user_id);

-- ---------------------------------------------------------------------------
-- 2) Güvenlik: herkes yalnızca kendi kayıtlarını görür ve değiştirir (Row Level Security)
-- ---------------------------------------------------------------------------
alter table public.memories enable row level security;
alter table public.photos   enable row level security;

create policy "kendi anilarim" on public.memories
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "kendi fotograflarim" on public.photos
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Tablolara yalnızca giriş yapmış kullanıcılar erişir; giriş yapmamış (anon) hiç erişemez
revoke all on public.memories, public.photos from anon;
grant select, insert, update, delete on public.memories, public.photos to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Fotoğraf dosyaları için özel (herkese kapalı) depo
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 20971520, array['image/jpeg']); -- en fazla 20 MB, yalnızca JPEG

-- Dosya yolunun ilk klasörü kullanıcının kimliği olmalı: <user_id>/<photo_id>.jpg
create policy "kendi fotograf dosyalarim" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
