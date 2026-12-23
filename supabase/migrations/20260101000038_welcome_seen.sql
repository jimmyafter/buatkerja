-- 038 New customers see three welcome screens once. Everyone who already exists has seen them.
alter table public.profiles add column welcome_seen_at timestamptz;
update public.profiles set welcome_seen_at = now();
