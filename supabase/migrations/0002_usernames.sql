-- Kullanıcı adları: benzersiz olsun ve kullanıcı adı + şifreyle giriş yapılabilsin.
-- 0001_init.sql'den sonra SQL Editor'da bir kez çalıştırılır.
begin;

-- ---------------------------------------------------------------------------
-- 1) Profiller: her hesabın tek ve benzersiz kullanıcı adı
-- ---------------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "kendi profilim" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

-- Dışarıdan (API'den) hiç ulaşılamayan bölüm
create schema if not exists private;
revoke all on schema private from public;

-- Hesap açılınca profil de kendiliğinden oluşur. Ad başkasındaysa hesap hiç açılmaz.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ->> 'username' is not null then
    insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data ->> 'username');
  end if;
  return new;
end $$;
create trigger mapsake_create_profile after insert on auth.users
  for each row execute function private.create_profile();

-- Hesap oluşturma ekranı için: bu ad boşta mı?
create function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where username = lower(p_username));
$$;

-- ---------------------------------------------------------------------------
-- 2) Kullanıcı adıyla giriş
-- ---------------------------------------------------------------------------
-- Supabase girişi e-postayla yapar. Bu fonksiyon kullanıcı adının e-postasını YALNIZCA şifre doğruysa
-- verir; böylece kimse bir kullanıcı adından e-posta adresi öğrenemez.
-- Şifre deneme yanılmasını yavaşlatmak için 15 dakikada en fazla 10 hatalı deneme.
create table private.login_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now()
);
alter table private.login_attempts enable row level security; -- kural yok: dışarıdan kimse okuyamaz
create index login_attempts_idx on private.login_attempts (user_id, at);

create function public.email_for_login(p_username text, p_password text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  account record;
begin
  select u.id, u.email, u.encrypted_password into account
  from public.profiles p join auth.users u on u.id = p.id
  where p.username = lower(p_username);

  if not found or length(p_password) > 200 then
    return null;
  end if;

  delete from private.login_attempts
  where user_id = account.id and at < now() - interval '15 minutes';
  if (select count(*) from private.login_attempts where user_id = account.id) >= 10 then
    raise exception 'too_many_attempts';
  end if;

  if account.encrypted_password = extensions.crypt(p_password, account.encrypted_password) then
    delete from private.login_attempts where user_id = account.id;
    return account.email;
  end if;

  insert into private.login_attempts (user_id) values (account.id);
  return null;
end $$;

revoke execute on function public.username_available(text) from public;
revoke execute on function public.email_for_login(text, text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.email_for_login(text, text) to anon, authenticated;

commit;
