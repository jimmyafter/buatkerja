-- ============================================================================
-- 034 Email notifications (step 1)
-- Each saved notification is also emailed by the `send-notifications` Edge
-- Function (service role). Per-person on/off, delivery status per row, new
-- events (payment received, new request, quote approved/declined, job to
-- check, invoice due soon/overdue) and an admin "Messages sent" list.
-- ============================================================================

create table public.notification_prefs (
  user_id       uuid primary key references public.profiles(id) on delete cascade,
  email_enabled boolean not null default true,
  updated_at    timestamptz not null default now()
);
alter table public.notification_prefs enable row level security;
grant select, insert, update on public.notification_prefs to authenticated;
create policy prefs_own_select on public.notification_prefs for select to authenticated
  using (user_id = (select auth.uid()));
create policy prefs_own_insert on public.notification_prefs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy prefs_own_update on public.notification_prefs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.notifications
  add column email_status   text not null default 'pending'
    check (email_status in ('pending', 'sent', 'skipped', 'failed')),
  add column email_sent_at  timestamptz,
  add column email_attempts int  not null default 0,
  add column email_error    text;
-- notes saved before this feature are never emailed
update public.notifications set email_status = 'skipped';
create index notifications_pending_email on public.notifications (created_at)
  where email_status = 'pending';

-- users may still change only read_at
create or replace function private.notifications_guard() returns trigger
language plpgsql as $$
begin
  if private.is_direct_client() and
     (new.user_id, new.type, new.title, new.body, new.entity_type, new.entity_id, new.push_sent_at, new.created_at,
      new.email_status, new.email_sent_at, new.email_attempts, new.email_error)
     is distinct from
     (old.user_id, old.type, old.title, old.body, old.entity_type, old.entity_id, old.push_sent_at, old.created_at,
      old.email_status, old.email_sent_at, old.email_attempts, old.email_error) then
    raise exception 'only read_at can be changed';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Sender helpers: service role only
-- ---------------------------------------------------------------------------
create function public.claim_email_batch(p_limit int default 20)
returns table (id uuid, email text, full_name text, role text, type text, title text, body text,
               entity_type text, entity_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  -- people who should not get email: Pros (WhatsApp later), inactive, or switched off
  update public.notifications n set email_status = 'skipped'
    from public.profiles p
    left join public.notification_prefs np on np.user_id = p.id
   where n.user_id = p.id and n.email_status = 'pending'
     and (p.role = 'worker' or not p.is_active or coalesce(np.email_enabled, true) = false);
  update public.notifications set email_status = 'failed'
   where email_status = 'pending' and email_attempts >= 3;
  return query
  with c as (
    select n.id from public.notifications n
     where n.email_status = 'pending' and n.email_attempts < 3
     order by n.created_at limit p_limit for update skip locked)
  update public.notifications n set email_attempts = n.email_attempts + 1
    from c, public.profiles p
   where n.id = c.id and p.id = n.user_id
  returning n.id, p.email, p.full_name, p.role::text, n.type, n.title, n.body, n.entity_type, n.entity_id;
end $$;

create function public.mark_email_result(p_id uuid, p_ok boolean, p_error text default null)
returns void language sql security definer set search_path = '' as $$
  update public.notifications
     set email_status = case when p_ok then 'sent'
                             when email_attempts >= 3 then 'failed' else 'pending' end,
         email_sent_at = case when p_ok then now() else email_sent_at end,
         email_error   = case when p_ok then null else left(p_error, 300) end
   where id = p_id;
$$;
revoke all on function public.claim_email_batch(int) from public, anon, authenticated;
revoke all on function public.mark_email_result(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.claim_email_batch(int) to service_role;
grant execute on function public.mark_email_result(uuid, boolean, text) to service_role;

-- ---------------------------------------------------------------------------
-- Admin "Messages sent" list (office staff only)
-- ---------------------------------------------------------------------------
create function public.admin_messages_sent(p_limit int default 100)
returns table (id uuid, created_at timestamptz, recipient_name text, recipient_email text, recipient_role text,
               type text, title text, email_status text, email_sent_at timestamptz, email_error text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_back_office() then raise exception 'not allowed'; end if;
  return query
  select n.id, n.created_at, p.full_name, p.email, p.role::text, n.type, n.title,
         n.email_status, n.email_sent_at, n.email_error
    from public.notifications n join public.profiles p on p.id = n.user_id
   order by n.created_at desc limit least(coalesce(p_limit, 100), 500);
end $$;
grant execute on function public.admin_messages_sent(int) to authenticated;

-- ---------------------------------------------------------------------------
-- New events
-- ---------------------------------------------------------------------------
create function private.notify_staff(p_roles public.app_role[], p_type text, p_title text, p_body text,
                                     p_entity_type text, p_entity_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, type, title, body, entity_type, entity_id)
  select p.id, p_type, p_title, p_body, p_entity_type, p_entity_id
    from public.profiles p where p.is_active and p.role = any (p_roles);
end $$;

-- payment received -> customer
create function private.notify_payment_received() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_no text;
begin
  select invoice_no into v_no from public.invoices where id = new.invoice_id;
  perform private.notify_account(new.account_id, 'payment_received', 'Payment received',
    'We received RM ' || to_char(new.amount, 'FM999,999,990.00') || ' for invoice ' || coalesce(v_no, '') || '. Thank you.',
    'invoice', new.invoice_id);
  return new;
end $$;
create trigger notify_payment_received after insert on public.payments
  for each row execute function private.notify_payment_received();

-- new request -> office
create function private.notify_new_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'submitted' and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    perform private.notify_staff(array['ops_admin', 'super_admin']::public.app_role[], 'new_request',
      'New request: ' || new.title, 'A customer request needs a look.', 'service_request', new.id);
  end if;
  return new;
end $$;
create trigger notify_new_request after insert or update of status on public.service_requests
  for each row execute function private.notify_new_request();

-- customer approves or declines a quotation -> office
create function private.notify_quote_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q record;
begin
  if new.status in ('approved', 'rejected') and old.status is distinct from new.status then
    select qt.quote_no, qt.request_id into q from public.quotations qt where qt.id = new.quotation_id;
    perform private.notify_staff(array['ops_admin', 'super_admin']::public.app_role[],
      case when new.status = 'approved' then 'quote_approved' else 'quote_declined' end,
      case when new.status = 'approved' then 'Customer approved ' || q.quote_no
           else 'Customer declined ' || q.quote_no end,
      'Open the request to follow up.', 'service_request', q.request_id);
  end if;
  return new;
end $$;
create trigger notify_quote_decision after update of status on public.quotation_versions
  for each row execute function private.notify_quote_decision();

-- job waiting to be checked -> office and supervisors
create function private.notify_job_to_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending_verification' and old.status is distinct from 'pending_verification' then
    perform private.notify_staff(array['ops_admin', 'super_admin', 'supervisor']::public.app_role[],
      'job_to_check', 'Job ' || new.job_no || ' is ready to check',
      'The Pro has finished. Please check the work.', 'job', new.id);
  end if;
  return new;
end $$;
create trigger notify_job_to_check after update of status on public.jobs
  for each row execute function private.notify_job_to_check();

-- invoice reminders: due in 2 days, and overdue (repeat weekly). Run daily.
create function private.send_invoice_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare i record; n int := 0; v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  for i in
    select inv.id, inv.account_id, inv.invoice_no, inv.due_date, inv.total - inv.amount_paid as owing
      from public.invoices inv
     where inv.status in ('issued', 'partially_paid') and inv.due_date is not null
       and (inv.due_date - v_today) in (2) loop
    if not exists (select 1 from public.notifications x where x.entity_id = i.id and x.type = 'invoice_due_soon') then
      perform private.notify_account(i.account_id, 'invoice_due_soon', 'Invoice due soon',
        'Invoice ' || i.invoice_no || ' (RM ' || to_char(i.owing, 'FM999,999,990.00') || ') is due on '
        || to_char(i.due_date, 'DD Mon YYYY') || '.', 'invoice', i.id);
      n := n + 1;
    end if;
  end loop;
  for i in
    select inv.id, inv.account_id, inv.invoice_no, inv.due_date, inv.total - inv.amount_paid as owing
      from public.invoices inv
     where inv.status in ('issued', 'partially_paid') and inv.due_date is not null
       and inv.due_date < v_today loop
    if not exists (select 1 from public.notifications x where x.entity_id = i.id and x.type = 'invoice_overdue'
                      and x.created_at > now() - interval '7 days') then
      perform private.notify_account(i.account_id, 'invoice_overdue', 'Invoice overdue',
        'Invoice ' || i.invoice_no || ' (RM ' || to_char(i.owing, 'FM999,999,990.00') || ') was due on '
        || to_char(i.due_date, 'DD Mon YYYY') || '. Please pay when you can.', 'invoice', i.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function private.send_invoice_reminders() from public, anon, authenticated;
