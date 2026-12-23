-- ============================================================================
-- 025 Keep the mobile number given at registration on the profile
-- ============================================================================
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_phone text := nullif(btrim(new.raw_user_meta_data ->> 'phone'), '');
begin
  if v_phone is not null and v_phone !~ '^\+?[0-9 -]{8,16}$' then v_phone := null; end if;
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''), v_phone);
  return new;
end $$;
