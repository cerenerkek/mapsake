-- Kilitli anılar: kilit bilgisi yedeğe de girsin ki yeni telefonda anı kilitli gelsin.
-- Supabase panelinde SQL Editor'a yapıştırılıp bir kez çalıştırılır. Var olan anılara dokunmaz (hepsi kilitsiz).
alter table public.memories add column if not exists is_locked boolean not null default false;
notify pgrst, 'reload schema';
