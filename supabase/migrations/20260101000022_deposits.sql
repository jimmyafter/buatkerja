-- ============================================================================
-- 022 Deposits: a quotation can ask for a deposit (percentage or fixed amount). When the booking is confirmed
-- the job is created and a deposit invoice is issued automatically. The final invoice deducts the deposit invoice.
-- Work is never blocked: a missing deposit is only a reminder for the office.
-- ============================================================================

alter table public.quotation_versions
  add column deposit_type  text not null default 'none' check (deposit_type in ('none', 'percent', 'fixed')),
  add column deposit_value numeric(12,2) not null default 0 check (deposit_value >= 0),
  add constraint quotation_deposit_valid check (
    (deposit_type = 'none' and deposit_value = 0)
    or (deposit_type = 'percent' and deposit_value > 0 and deposit_value <= 100)
    or (deposit_type = 'fixed' and deposit_value > 0));

-- the deposit terms freeze once the version is sent
create function private.quotation_deposit_frozen() returns trigger language plpgsql as $$
begin
  if old.status <> 'draft' and (new.deposit_type, new.deposit_value) is distinct from (old.deposit_type, old.deposit_value) then
    raise exception 'the deposit of a sent quotation version cannot change; create a new version';
  end if;
  return new;
end $$;
create trigger quotation_deposit_frozen before update on public.quotation_versions
  for each row execute function private.quotation_deposit_frozen();

-- deposit amount for a version (never more than the total)
create function private.deposit_amount(p_version public.quotation_versions) returns numeric
language sql immutable as $$
  select case p_version.deposit_type
    when 'percent' then round(p_version.total * p_version.deposit_value / 100, 2)
    when 'fixed'   then least(p_version.deposit_value, p_version.total)
    else 0 end
$$;

-- invoices get a kind
alter table public.invoices add column kind text not null default 'final' check (kind in ('final', 'deposit'));
drop index public.invoices_one_live_per_job;
create unique index invoices_one_live_per_job_kind on public.invoices (job_id, kind) where status <> 'void';

create or replace function private.invoices_guard() returns trigger
language plpgsql as $$
declare v_job public.job_status;
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'issued invoices cannot be deleted; void them'; end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    select status into v_job from public.jobs where id = new.job_id;
    if new.kind = 'final' and v_job <> 'verified' then
      raise exception 'invoices can only be raised for supervisor-verified jobs';
    end if;
    new.status := 'draft'; new.invoice_no := null; new.amount_paid := 0;
    new.subtotal := 0; new.tax_amount := 0; new.total := 0;
    return new;
  end if;

  if (new.job_id, new.request_id, new.account_id, new.kind) is distinct from (old.job_id, old.request_id, old.account_id, old.kind) then
    raise exception 'invoice links are immutable';
  end if;
  if old.invoice_no is not null and new.invoice_no is distinct from old.invoice_no then
    raise exception 'invoice number is immutable once issued';
  end if;
  if private.is_direct_client() and
     (new.status, new.invoice_no, new.subtotal, new.tax_amount, new.total, new.amount_paid,
      new.issue_date, new.issued_by, new.void_reason)
     is distinct from
     (old.status, old.invoice_no, old.subtotal, old.tax_amount, old.total, old.amount_paid,
      old.issue_date, old.issued_by, old.void_reason) then
    raise exception 'invoice figures and status are system-managed' using errcode = '42501';
  end if;
  if old.status <> 'draft' and (new.subtotal, new.tax_amount, new.total) is distinct from (old.subtotal, old.tax_amount, old.total) then
    raise exception 'an issued invoice is frozen';
  end if;
  if new.status <> old.status and not (
       (old.status = 'draft'          and new.status = 'issued') or
       (old.status = 'issued'         and new.status in ('partially_paid', 'paid', 'void')) or
       (old.status = 'partially_paid' and new.status in ('issued', 'paid')) or
       (old.status = 'paid'           and new.status in ('issued', 'partially_paid'))) then
    raise exception 'invalid invoice transition % -> %', old.status, new.status;
  end if;
  if new.status = 'void' and old.amount_paid > 0 then
    raise exception 'void the recorded payments before voiding the invoice';
  end if;
  return new;
end $$;

-- only the final invoice moves the request
create or replace function private.invoice_status_propagate() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind <> 'final' then return new; end if;
  if new.status = 'issued' and old.status = 'draft' then
    perform private.set_request_status(new.request_id, 'invoiced');
  elsif new.status = 'paid' then
    perform private.set_request_status(new.request_id, 'closed');
  elsif old.status = 'paid' and new.status <> 'paid' then
    perform private.set_request_status(new.request_id, 'invoiced');
  elsif new.status = 'void' then
    perform private.set_request_status(new.request_id, 'completed');
  end if;
  return new;
end $$;

-- save_quotation_draft now carries the deposit
drop function public.save_quotation_draft(uuid, date, text, text, jsonb);
create function public.save_quotation_draft(
  p_version_id uuid, p_valid_until date, p_scope text, p_terms text, p_items jsonb,
  p_deposit_type text default 'none', p_deposit_value numeric default 0
) returns void language plpgsql security definer set search_path = '' as $$
declare v public.quotation_versions;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into v from public.quotation_versions where id = p_version_id for update;
  if not found then raise exception 'quotation version not found' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then
    raise exception 'only a draft can be edited; create a new version instead';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'add at least one line';
  end if;
  if coalesce(p_deposit_type, 'none') not in ('none', 'percent', 'fixed') then
    raise exception 'unknown deposit type';
  end if;

  update public.quotation_versions
     set valid_until = p_valid_until, scope_summary = coalesce(p_scope, ''), terms = coalesce(p_terms, ''),
         deposit_type = coalesce(p_deposit_type, 'none'),
         deposit_value = case when coalesce(p_deposit_type, 'none') = 'none' then 0 else coalesce(p_deposit_value, 0) end
   where id = v.id;

  delete from public.quotation_items where version_id = v.id;
  insert into public.quotation_items (version_id, position, description, unit, quantity, unit_price, tax_rate)
  select v.id, t.ord::int, btrim(t.item ->> 'description'), coalesce(nullif(btrim(t.item ->> 'unit'), ''), 'unit'),
         (t.item ->> 'quantity')::numeric, (t.item ->> 'unit_price')::numeric, coalesce((t.item ->> 'tax_rate')::numeric, 0)
    from jsonb_array_elements(p_items) with ordinality as t(item, ord);

  -- a deposit larger than the total makes no sense
  if (select deposit_type from public.quotation_versions where id = v.id) = 'fixed'
     and (select deposit_value > total from public.quotation_versions where id = v.id) then
    raise exception 'the deposit cannot be more than the quotation total';
  end if;
end $$;
grant execute on function public.save_quotation_draft(uuid, date, text, text, jsonb, text, numeric) to authenticated;

-- a revision starts with the previous deposit
create or replace function public.create_quotation_revision(p_quotation_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare q public.quotations; prev public.quotation_versions; v_new uuid; v_status public.request_status;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into q from public.quotations where id = p_quotation_id for update;
  if not found then raise exception 'quotation not found' using errcode = 'P0002'; end if;
  select status into v_status from public.service_requests where id = q.request_id;
  if v_status not in ('under_review', 'quoted') then
    raise exception 'quotation can no longer be revised (request is %)', v_status;
  end if;
  select * into prev from public.quotation_versions where quotation_id = q.id order by version_no desc limit 1;
  if prev.status = 'draft' then raise exception 'a draft version already exists'; end if;
  insert into public.quotation_versions (quotation_id, valid_until, scope_summary, terms, created_by, deposit_type, deposit_value)
  values (q.id, private.today_my() + 14, prev.scope_summary, prev.terms, (select auth.uid()), prev.deposit_type, prev.deposit_value)
  returning id into v_new;
  insert into public.quotation_items (version_id, position, description, unit, quantity, unit_price, tax_rate)
  select v_new, position, description, unit, quantity, unit_price, tax_rate
    from public.quotation_items where version_id = prev.id;
  return v_new;
end $$;

-- when a job is created, issue the deposit invoice if the approved quotation asks for one
create function private.issue_deposit_invoice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.quotation_versions; b public.bookings; r public.service_requests;
        v_amount numeric; v_inv uuid; v_no text; v_issue date := private.today_my();
begin
  select * into b from public.bookings where id = new.booking_id;
  select * into v from public.quotation_versions where id = b.quotation_version_id;
  v_amount := private.deposit_amount(v);
  if v_amount <= 0 then return new; end if;
  select * into r from public.service_requests where id = new.request_id;

  insert into public.invoices (job_id, request_id, account_id, kind, created_by)
  values (new.id, new.request_id, new.account_id, 'deposit', b.confirmed_by)
  returning id into v_inv;
  insert into public.invoice_items (invoice_id, position, description, unit, quantity, unit_price, tax_rate, source_type)
  values (v_inv, 1,
          case v.deposit_type when 'percent' then 'Deposit (' || trim(trailing '.' from trim(trailing '0' from v.deposit_value::text)) || '%) for ' || r.title
                              else 'Deposit for ' || r.title end,
          'deposit', 1, v_amount, 0, 'adjustment');
  v_no := private.next_ref('INV');
  update public.invoices
     set status = 'issued', invoice_no = v_no, issue_date = v_issue, due_date = v_issue + 7, issued_by = b.confirmed_by
   where id = v_inv;
  perform private.notify_account(new.account_id, 'invoice_issued', 'Deposit invoice',
          'Invoice ' || v_no || ' is a deposit of RM ' || to_char(v_amount, 'FM999,999,990.00') || ' for your booking.', 'invoice', v_inv);
  return new;
end $$;
create trigger jobs_issue_deposit after insert on public.jobs
  for each row execute function private.issue_deposit_invoice();

-- the final invoice deducts the deposit invoice
create or replace function public.create_invoice_draft(p_job_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare j public.jobs; v_ver uuid; v_inv uuid; v_pos int; d public.invoices;
begin
  perform private.require_role(array['finance_admin','super_admin']::public.app_role[]);
  select * into j from public.jobs where id = p_job_id for update;
  if not found then raise exception 'job not found' using errcode = 'P0002'; end if;
  if j.status <> 'verified' then raise exception 'the job must be verified by the supervisor first'; end if;
  if exists (select 1 from public.change_orders where job_id = j.id and status = 'sent') then
    raise exception 'a change order is still waiting for the customer''s decision';
  end if;
  if exists (select 1 from public.change_order_requests where job_id = j.id and status = 'open') then
    raise exception 'flagged extra work has not been triaged (convert or dismiss it)';
  end if;
  select v.id into v_ver from public.quotation_versions v
    join public.bookings b on b.quotation_version_id = v.id where b.id = j.booking_id;

  insert into public.invoices (job_id, request_id, account_id, created_by)
  values (j.id, j.request_id, j.account_id, (select auth.uid())) returning id into v_inv;

  insert into public.invoice_items (invoice_id, position, description, unit, quantity, unit_price, tax_rate, source_type, source_id)
  select v_inv, qi.position, qi.description, qi.unit, qi.quantity, qi.unit_price, qi.tax_rate, 'quotation_item', qi.id
    from public.quotation_items qi where qi.version_id = v_ver;

  select coalesce(max(position), 0) into v_pos from public.invoice_items where invoice_id = v_inv;
  insert into public.invoice_items (invoice_id, position, description, unit, quantity, unit_price, tax_rate, source_type, source_id)
  select v_inv, v_pos + row_number() over (order by c.created_at, ci.position),
         ci.description, ci.unit, ci.quantity, ci.unit_price, ci.tax_rate, 'change_order_item', ci.id
    from public.change_order_items ci join public.change_orders c on c.id = ci.change_order_id
   where c.job_id = j.id and c.status = 'approved';

  select * into d from public.invoices where job_id = j.id and kind = 'deposit' and status <> 'void';
  if found then
    select coalesce(max(position), 0) into v_pos from public.invoice_items where invoice_id = v_inv;
    insert into public.invoice_items (invoice_id, position, description, unit, quantity, unit_price, tax_rate, source_type)
    values (v_inv, v_pos + 1, 'Less deposit invoice ' || d.invoice_no, 'deposit', 1, -d.total, 0, 'adjustment');
  end if;
  return v_inv;
end $$;

-- menu badge: only final invoices count as "ready to invoice"
create or replace function public.nav_badges() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  r public.app_role := private.current_app_role();
  o jsonb := '{}'::jsonb;
  v_today date := private.today_my();
begin
  if r = 'customer' then
    o := jsonb_build_object(
      '/portal/requests',      (select count(*) from public.service_requests where status = 'info_requested'),
      '/portal/quotations',    (select count(*) from public.quotation_versions where status = 'sent' and valid_until >= v_today),
      '/portal/change-orders', (select count(*) from public.change_orders where status = 'sent'),
      '/portal/invoices',      (select count(*) from public.invoices where status in ('issued', 'partially_paid')));
  elsif r = 'worker' then
    o := jsonb_build_object(
      '/work', (select count(*) from public.jobs
                 where status in ('scheduled', 'en_route', 'arrived', 'in_progress', 'rework_required')));
  elsif r = 'supervisor' then
    o := jsonb_build_object(
      '/admin/my-jobs', (select count(*) from public.jobs
                          where status = 'pending_verification' and supervisor_id = (select auth.uid())));
  elsif r in ('ops_admin', 'finance_admin', 'super_admin') then
    if r in ('ops_admin', 'super_admin') then
      o := o || jsonb_build_object(
        '/admin/requests',  (select count(*) from public.service_requests where status = 'submitted'),
        '/admin/quotations', (select count(*) from public.quotation_versions where status = 'draft')
                           + (select count(*) from public.service_requests s
                               where s.status = 'under_review'
                                 and not exists (select 1 from public.quotations q where q.request_id = s.id)),
        '/admin/bookings',  (select count(*) from public.service_requests where status = 'approved'),
        '/admin/jobs',      (select count(*) from public.jobs j
                              where j.status in ('scheduled', 'in_progress', 'rework_required')
                                and not exists (select 1 from public.job_assignments a
                                                 where a.job_id = j.id and a.released_at is null)),
        '/admin/change-orders', (select count(*) from public.change_order_requests where status = 'open')
                              + (select count(*) from public.change_orders where status = 'draft'),
        '/admin/workers',   (select count(*) from public.workers where approval_status = 'pending')
                          + (select count(*) from public.outsource_partners where approval_status = 'pending'));
    end if;
    if r in ('finance_admin', 'super_admin') then
      o := o || jsonb_build_object(
        '/admin/invoices', (select count(*) from public.invoices where status = 'draft' and kind = 'final')
                         + (select count(*) from public.jobs j
                             where j.status = 'verified'
                               and not exists (select 1 from public.invoices i where i.job_id = j.id and i.kind = 'final' and i.status <> 'void')));
    end if;
  end if;
  return o;
end $$;
