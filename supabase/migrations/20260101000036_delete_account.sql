-- ============================================================================
-- 036 Customers delete their own account.
-- Removed: login, name, email, phone, unused addresses, messages, settings.
-- Kept without a name ("Deleted customer"): invoices, payments, finished jobs
-- and the addresses of past jobs, because company accounting records must be
-- kept for years. Blocked while a job is open, a visit is booked or an invoice
-- is unpaid. Accounts shared with other people: the person only leaves.
-- ============================================================================
create table public.account_deletions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  account_id  uuid,
  deleted_at  timestamptz not null default now(),
  left_only   boolean not null default false
);
alter table public.account_deletions enable row level security;
grant select on public.account_deletions to authenticated;
create policy account_deletions_staff on public.account_deletions for select to authenticated
  using (private.is_back_office());

create function public.delete_my_account(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.app_role;
  v_blockers text[] := '{}';
  a record;
  v_open int;
  v_other int;
  v_ghost text;
begin
  if v_uid is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select role into v_role from public.profiles where id = v_uid;
  if v_role is distinct from 'customer' then
    raise exception 'only customers can delete their own account. Please contact the office' using errcode = '42501';
  end if;
  if p_confirm is distinct from 'DELETE' then raise exception 'type DELETE to confirm'; end if;

  -- 1. anything that stops us (accounts only this person belongs to)
  for a in select cm.account_id from public.customer_members cm where cm.user_id = v_uid loop
    select count(*) into v_other from public.customer_members where account_id = a.account_id and user_id <> v_uid;
    continue when v_other > 0;
    select count(*) into v_open from public.jobs j
      where j.account_id = a.account_id and j.status not in ('verified', 'cancelled');
    if v_open > 0 then v_blockers := v_blockers || (v_open || ' job(s) still open'); end if;
    select count(*) into v_open from public.service_requests r
      where r.account_id = a.account_id and r.status in ('booked', 'in_progress');
    if v_open > 0 then v_blockers := v_blockers || (v_open || ' booked visit(s) waiting'); end if;
    select count(*) into v_open from public.invoices i
      where i.account_id = a.account_id and i.status in ('issued', 'partially_paid');
    if v_open > 0 then v_blockers := v_blockers || (v_open || ' unpaid invoice(s)'); end if;
  end loop;
  if cardinality(v_blockers) > 0 then
    return jsonb_build_object('ok', false, 'blockers', to_jsonb(v_blockers));
  end if;

  -- 2. go
  for a in select cm.account_id from public.customer_members cm where cm.user_id = v_uid loop
    select count(*) into v_other from public.customer_members where account_id = a.account_id and user_id <> v_uid;
    delete from public.customer_members where account_id = a.account_id and user_id = v_uid;
    insert into public.account_deletions (user_id, account_id, left_only) values (v_uid, a.account_id, v_other > 0);
    continue when v_other > 0;
    -- requests that were not booked yet are cancelled
    update public.service_requests set status = 'cancelled', cancelled_reason = 'Account deleted by customer',
           contact_name = null, contact_phone = null
     where account_id = a.account_id and status in ('draft', 'submitted', 'under_review', 'info_requested', 'quoted', 'approved');
    update public.service_requests set contact_name = null, contact_phone = null where account_id = a.account_id;
    delete from public.customer_invites where account_id = a.account_id;
    delete from public.properties p where p.account_id = a.account_id
      and not exists (select 1 from public.service_requests r where r.property_id = p.id);
    update public.properties set access_notes = null, label = 'Past job address' where account_id = a.account_id;
    update public.customer_accounts
       set display_name = 'Deleted customer', account_type = 'individual', company_name = null,
           ssm_registration_no = null, billing_address = null, billing_email = null
     where id = a.account_id;
  end loop;
  if not exists (select 1 from public.account_deletions where user_id = v_uid) then
    insert into public.account_deletions (user_id) values (v_uid);
  end if;

  delete from public.notifications where user_id = v_uid;
  delete from public.device_tokens where user_id = v_uid;
  delete from public.notification_prefs where user_id = v_uid;

  -- 3. the person: no name, no email, cannot sign in again
  v_ghost := 'deleted-' || v_uid || '@deleted.invalid';
  update public.profiles set full_name = 'Deleted customer', email = v_ghost, phone = null, is_active = false
   where id = v_uid;
  update auth.users set email = v_ghost, phone = null, encrypted_password = null,
         raw_user_meta_data = '{}'::jsonb, banned_until = 'infinity'
   where id = v_uid;
  delete from auth.identities where user_id = v_uid;
  delete from auth.sessions where user_id = v_uid;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
