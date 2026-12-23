-- ============================================================================
-- 026 Worker invites: a one-time link that turns a new sign-up into an approved worker
-- ============================================================================
-- An office admin creates an invite and shares the link. The worker registers with their own email and
-- password; the database (not the browser) then sets their role from the invite. The token is random, single use,
-- expires after 7 days, and only its hash is stored.

create table public.worker_invites (
  id           uuid primary key default gen_random_uuid(),
  token_hash   text not null unique,
  full_name    text not null check (length(btrim(full_name)) >= 2),
  phone        text check (phone is null or phone ~ '^\+?[0-9 -]{8,16}$'),
  worker_type  public.worker_type not null,
  partner_id   uuid references public.outsource_partners(id),
  category_ids uuid[] not null default '{}',
  created_by   uuid not null references public.profiles(id),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default (now() + interval '7 days'),
  used_at      timestamptz,
  used_by      uuid references public.profiles(id),
  revoked_at   timestamptz,
  check ((worker_type = 'outsourced') = (partner_id is not null))
);
alter table public.worker_invites enable row level security;
grant select on public.worker_invites to authenticated;
create policy worker_invites_select on public.worker_invites for select to authenticated
  using ((select private.is_ops()));

create function private.token_hash(p_token text) returns text
language sql immutable as $$ select encode(sha256(convert_to(p_token, 'utf8')), 'hex') $$;

-- Returns the token ONCE; only its hash is kept.
create function public.create_worker_invite(
  p_full_name text, p_phone text, p_worker_type public.worker_type,
  p_partner_id uuid default null, p_category_ids uuid[] default '{}'
) returns text language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  if p_worker_type = 'outsourced' and not exists (select 1 from public.outsource_partners where id = p_partner_id) then
    raise exception 'choose the outsourcing partner';
  end if;
  insert into public.worker_invites (token_hash, full_name, phone, worker_type, partner_id, category_ids, created_by)
  values (private.token_hash(v_token), btrim(p_full_name), nullif(btrim(p_phone), ''), p_worker_type,
          case when p_worker_type = 'outsourced' then p_partner_id end, coalesce(p_category_ids, '{}'),
          (select auth.uid()));
  return v_token;
end $$;

create function public.revoke_worker_invite(p_invite_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  update public.worker_invites set revoked_at = now()
   where id = p_invite_id and used_at is null and revoked_at is null;
  if not found then raise exception 'invite not found or already used'; end if;
end $$;

-- Used by the join page before sign-up: is this link still good, and who is it for?
create function public.check_worker_invite(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('full_name', i.full_name, 'phone', i.phone, 'worker_type', i.worker_type)
    from public.worker_invites i
   where i.token_hash = private.token_hash(p_token)
     and i.used_at is null and i.revoked_at is null and i.expires_at > now()
$$;

revoke all on function public.create_worker_invite(text, text, public.worker_type, uuid, uuid[]) from public, anon;
revoke all on function public.revoke_worker_invite(uuid) from public, anon;
revoke all on function public.check_worker_invite(text) from public;
grant execute on function public.create_worker_invite(text, text, public.worker_type, uuid, uuid[]) to authenticated;
grant execute on function public.revoke_worker_invite(uuid) to authenticated;
grant execute on function public.check_worker_invite(text) to anon, authenticated;

-- A new sign-up with a valid invite token becomes a worker. Role comes from the invite row, never from the browser.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := nullif(btrim(new.raw_user_meta_data ->> 'phone'), '');
  v_token text := nullif(btrim(new.raw_user_meta_data ->> 'invite_token'), '');
  inv public.worker_invites;
begin
  if v_phone is not null and v_phone !~ '^\+?[0-9 -]{8,16}$' then v_phone := null; end if;
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''), v_phone);

  if v_token is not null then
    select * into inv from public.worker_invites
     where token_hash = private.token_hash(v_token)
       and used_at is null and revoked_at is null and expires_at > now()
     for update;
    if found then
      update public.profiles
         set role = 'worker',
             full_name = coalesce(nullif(btrim(full_name), ''), inv.full_name),
             phone = coalesce(phone, inv.phone)
       where id = new.id;
      insert into public.workers (profile_id, worker_type, partner_id, approval_status, approved_by, approved_at)
      values (new.id, inv.worker_type, inv.partner_id, 'approved', inv.created_by, now());
      insert into public.worker_categories (worker_id, category_id)
        select w.id, c from public.workers w, unnest(inv.category_ids) c where w.profile_id = new.id
        on conflict do nothing;
      update public.worker_invites set used_at = now(), used_by = new.id where id = inv.id;
    end if;
  end if;
  return new;
end $$;
