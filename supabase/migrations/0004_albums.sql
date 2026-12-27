-- Seyahat albümü: anının hangi albümde olduğu (boş = albümde değil). Yeni telefonda albümler de geri gelsin.
-- Supabase panelinde SQL Editor'a yapıştırılıp bir kez çalıştırılır. Var olan anılara dokunmaz.
alter table public.memories add column if not exists album text;
notify pgrst, 'reload schema';
