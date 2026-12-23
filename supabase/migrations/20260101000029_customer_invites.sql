-- ============================================================================
-- 029 Quotations for customers without an account
-- ============================================================================
-- Office staff create the account, property and request on the customer's behalf (no sign-in yet), build the
-- quotation as usual, then make a private link. The customer opens it, signs up, and the new sign-in becomes the
-- owner of that account, so the quotation is already in their portal. Only a hash of the link token is stored.

create table public.customer_invites (
  id         uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  account_id uuid not null references public.customer_accounts(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  claimed_by uuid references public.profiles(id),
  claimed_at timestamptz,
  revoked_at timestamptz
);
create index customer_invites_account_idx on public.customer_invites (account_id);
alter table public.customer_invites enable row level security;
grant select on public.customer_invites to authenticated;
create policy customer_invites_select on public.customer_invites for select to authenticated
  using ((select private.is_ops()));

-- 1. Staff create a request for a customer who has no account yet
create function public.create_assisted_request(
  p_name text, p_phone text, p_category_id uuid, p_title text, p_description text,
  p_address1 text, p_city text, p_state public.my_state, p_postcode text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_acc uuid; v_prop uuid; v_req uuid;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  if length(btrim(coalesce(p_name, ''))) < 2 then raise exception 'enter the customer''s name'; end if;
  if p_phone is null or p_phone !~ '^\+?[0-9 -]{8,16}$' then raise exception 'enter a valid mobile number'; end if;
  if not exists (select 1 from public.service_categories where id = p_category_id and is_active) then
    raise exception 'choose the type of job';
  end if;
  insert into public.customer_accounts (account_type, display_name, created_by)
  values ('individual', btrim(p_name), v_uid) returning id into v_acc;
  insert into public.properties (account_id, label, address_line1, city, state, postcode)
  values (v_acc, 'Home', btrim(p_address1), btrim(p_city), p_state, btrim(p_postcode)) returning id into v_prop;
  insert into public.service_requests
    (account_id, property_id, category_id, title, description, contact_name, contact_phone, status, submitted_by, submitted_at)
  values (v_acc, v_prop, p_category_id, btrim(p_title), coalesce(p_description, ''), btrim(p_name), btrim(p_phone),
          'under_review', v_uid, now())
  returning id into v_req;
  return v_req;
end $$;

-- 2. Staff make (or re-make) the private link. The older open link for that account stops working.
create function public.create_customer_invite(p_request_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into r from public.service_requests where id = p_request_id;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.customer_members where account_id = r.account_id) then
    raise exception 'this customer already has an account';
  end if;
  update public.customer_invites set revoked_at = now()
   where account_id = r.account_id and claimed_at is null and revoked_at is null;
  insert into public.customer_invites (token_hash, account_id, request_id, created_by)
  values (private.token_hash(v_token), r.account_id, r.id, (select auth.uid()));
  return v_token;
end $$;

-- 3. What the link page shows before sign-up (callable without signing in)
create function public.check_customer_invite(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare i public.customer_invites; v_state text; v_q uuid; v_ver public.quotation_versions; v_quote text; v_title text;
        v_name text; v_phone text; v_items jsonb;
begin
  select * into i from public.customer_invites where token_hash = private.token_hash(p_token);
  if not found then return null; end if;
  select q.id, q.quote_no into v_q, v_quote from public.quotations q where q.request_id = i.request_id;
  if i.claimed_at is not null then
    return jsonb_build_object('state', 'used', 'quotation_id', v_q);
  end if;
  if i.revoked_at is not null or i.expires_at <= now() then
    return jsonb_build_object('state', 'expired');
  end if;
  select sr.title, sr.contact_name, sr.contact_phone into v_title, v_name, v_phone
    from public.service_requests sr where sr.id = i.request_id;
  select * into v_ver from public.quotation_versions
   where quotation_id = v_q and status <> 'draft' order by version_no desc limit 1;
  if v_ver.id is not null then
    select coalesce(jsonb_agg(jsonb_build_object('description', description, 'unit', unit, 'quantity', quantity,
             'unit_price', unit_price, 'line_total', line_total) order by position), '[]'::jsonb)
      into v_items from public.quotation_items where version_id = v_ver.id;
  end if;
  return jsonb_build_object('state', 'valid', 'quotation_id', v_q, 'quote_no', v_quote, 'title', v_title,
    'name', v_name, 'phone', v_phone, 'total', v_ver.total, 'items', coalesce(v_items, '[]'::jsonb));
end $$;

-- shared by sign-up and by an existing customer opening the link
create function private.claim_customer_invite(p_token text, p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.customer_invites; v_q uuid;
begin
  select * into i from public.customer_invites
   where token_hash = private.token_hash(p_token) and claimed_at is null and revoked_at is null and expires_at > now()
   for update;
  if not found then return null; end if;
  if exists (select 1 from public.customer_members where user_id = p_user) then
    raise exception 'you already belong to a customer account';
  end if;
  insert into public.customer_members (account_id, user_id, member_role) values (i.account_id, p_user, 'owner');
  update public.customer_invites set claimed_by = p_user, claimed_at = now() where id = i.id;
  select id into v_q from public.quotations where request_id = i.request_id;
  return v_q;
end $$;

-- 4. A customer who is already signed in opens the link: add the quotation to their account
create function public.claim_customer_invite(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform private.require_role(array['customer']::public.app_role[]);
  v := private.claim_customer_invite(p_token, (select auth.uid()));
  if v is null then raise exception 'this link is no longer valid'; end if;
  return v;
end $$;

revoke all on function public.create_assisted_request(text, text, uuid, text, text, text, text, public.my_state, text) from public, anon;
revoke all on function public.create_customer_invite(uuid) from public, anon;
revoke all on function public.check_customer_invite(text) from public;
revoke all on function public.claim_customer_invite(text) from public, anon;
revoke all on function private.claim_customer_invite(text, uuid) from public, anon, authenticated;
grant execute on function public.create_assisted_request(text, text, uuid, text, text, text, text, public.my_state, text) to authenticated;
grant execute on function public.create_customer_invite(uuid) to authenticated;
grant execute on function public.check_customer_invite(text) to anon, authenticated;
grant execute on function public.claim_customer_invite(text) to authenticated;

-- 5. Sign-up: a worker invite token OR a customer invite token in the sign-up data
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := nullif(btrim(new.raw_user_meta_data ->> 'phone'), '');
  v_token text := nullif(btrim(new.raw_user_meta_data ->> 'invite_token'), '');
  v_ctoken text := nullif(btrim(new.raw_user_meta_data ->> 'customer_invite_token'), '');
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
  elsif v_ctoken is not null then
    perform private.claim_customer_invite(v_ctoken, new.id);
  end if;
  return new;
end $$;
