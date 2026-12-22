-- ============================================================================
-- 023 A booking picks the worker straight away; no supervisor is chosen at booking time.
-- Any active supervisor can check a finished job, and the one who checks it becomes its supervisor.
-- ============================================================================

alter table public.jobs alter column supervisor_id drop not null;

create or replace function private.jobs_guard() returns trigger
language plpgsql as $$
declare v_sup_ok boolean;
begin
  if tg_op = 'INSERT' then
    new.job_no := private.next_ref('JB');
    new.status := 'scheduled';
  else
    if (new.booking_id, new.request_id, new.account_id, new.job_no)
       is distinct from (old.booking_id, old.request_id, old.account_id, old.job_no) then
      raise exception 'job links are immutable';
    end if;
    if new.status <> old.status then
      if private.is_direct_client() then
        raise exception 'job status can only be changed through the workflow functions' using errcode = '42501';
      end if;
      if not ((old.status, new.status) in (
           ('scheduled','en_route'), ('scheduled','in_progress'), ('scheduled','cancelled'),
           ('en_route','arrived'), ('en_route','in_progress'), ('en_route','cancelled'),
           ('arrived','in_progress'), ('arrived','cancelled'),
           ('in_progress','pending_verification'),
           ('pending_verification','verified'), ('pending_verification','rework_required'),
           ('rework_required','in_progress'))) then
        raise exception 'invalid job transition % -> %', old.status, new.status;
      end if;
    end if;
    if old.status in ('verified', 'cancelled') and
       (new.supervisor_id, new.scope_of_work) is distinct from (old.supervisor_id, old.scope_of_work) then
      raise exception 'closed jobs are read-only';
    end if;
  end if;
  if new.supervisor_id is not null and (tg_op = 'INSERT' or new.supervisor_id is distinct from old.supervisor_id) then
    select exists (select 1 from public.profiles p
                   where p.id = new.supervisor_id and p.role = 'supervisor' and p.is_active) into v_sup_ok;
    if not v_sup_ok then raise exception 'supervisor must be an active supervisor profile'; end if;
  end if;
  return new;
end $$;

-- a job without a supervisor can be seen and checked by any active supervisor once it is waiting for checking
create or replace function private.is_job_supervisor(p_job uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.jobs j
    join public.profiles p on p.id = (select auth.uid())
    where j.id = p_job and p.is_active and p.role = 'supervisor'
      and (j.supervisor_id = p.id or (j.supervisor_id is null and j.status = 'pending_verification')))
$$;

-- whoever checks a job becomes its supervisor
create or replace function public.verify_job(p_job_id uuid, p_result public.verification_result, p_notes text default null, p_quality_score smallint default null)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs;
begin
  perform private.require_role(array['supervisor']::public.app_role[]);
  select * into j from public.jobs where id = p_job_id for update;
  if not found or not private.is_job_supervisor(j.id) then raise exception 'job not found' using errcode = 'P0002'; end if;
  if j.status <> 'pending_verification' then raise exception 'job is not awaiting verification (%)', j.status; end if;

  if j.supervisor_id is null then
    update public.jobs set supervisor_id = (select auth.uid()) where id = j.id;
  end if;

  insert into public.job_verifications (job_id, supervisor_id, result, notes, quality_score)
  values (j.id, (select auth.uid()), p_result, nullif(btrim(p_notes), ''), p_quality_score);

  if p_result = 'passed' then
    update public.jobs set status = 'verified', verified_at = now() where id = j.id;
    update public.bookings set status = 'completed' where id = j.booking_id;
    perform private.set_request_status(j.request_id, 'completed');
    perform private.notify_account(j.account_id, 'job_completed', 'Your job is complete',
            'The work has been checked by our supervisor. We would love your feedback.', 'job', j.id);
  else
    update public.jobs set status = 'rework_required' where id = j.id;
  end if;
end $$;

-- confirm_booking: worker instead of supervisor; end time optional (default start + 2 hours)
drop function public.confirm_booking(uuid, timestamptz, timestamptz, uuid, text);
create function public.confirm_booking(
  p_request_id uuid, p_start timestamptz, p_worker_id uuid,
  p_scope_of_work text default null, p_override_reason text default null,
  p_end timestamptz default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.service_requests; v public.quotation_versions; p public.properties;
  v_booking uuid; v_job uuid; v_scope text; v_end timestamptz := coalesce(p_end, p_start + interval '2 hours');
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into r from public.service_requests where id = p_request_id for update;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  if r.status <> 'approved' then raise exception 'the customer must approve a quotation first (request is %)', r.status; end if;
  if p_start <= now() then raise exception 'booking must start in the future'; end if;
  if p_worker_id is null then raise exception 'choose a worker'; end if;

  select v2.* into v from public.quotation_versions v2
    join public.quotations q on q.id = v2.quotation_id
   where q.request_id = r.id and v2.status = 'approved';
  if not found then raise exception 'no approved quotation version'; end if;

  select * into p from public.properties where id = r.property_id;
  v_scope := coalesce(nullif(btrim(p_scope_of_work), ''),
    (select string_agg(qi.description || ' (' || qi.quantity || ' ' || qi.unit || ')', E'\n' order by qi.position)
       from public.quotation_items qi where qi.version_id = v.id));

  insert into public.bookings (booking_no, request_id, account_id, quotation_version_id,
                               scheduled_start, scheduled_end, confirmed_by)
  values ('pending', r.id, r.account_id, v.id, p_start, v_end, (select auth.uid()))
  returning id into v_booking;

  insert into public.jobs (job_no, booking_id, request_id, account_id, supervisor_id, scope_of_work,
                           site_address, site_contact_name, site_contact_phone, site_access_notes)
  values ('pending', v_booking, r.id, r.account_id, null, v_scope,
          concat_ws(', ', p.address_line1, p.address_line2, p.postcode || ' ' || p.city, initcap(replace(p.state::text, '_', ' '))),
          r.contact_name, r.contact_phone, p.access_notes)
  returning id into v_job;

  insert into public.job_checklist_items (job_id, position, label, is_required)
  select v_job, ti.position, ti.label, ti.is_required
    from public.checklist_template_items ti
    join public.checklist_templates t on t.id = ti.template_id and t.is_active and t.category_id = r.category_id;

  -- the guard blocks a double-booked or on-leave worker unless an override reason is given
  insert into public.job_assignments (job_id, worker_id, assignment_role, assigned_by, override_reason)
  values (v_job, p_worker_id, 'lead', (select auth.uid()), nullif(btrim(p_override_reason), ''));

  perform private.set_request_status(r.id, 'booked');
  perform private.notify_account(r.account_id, 'booking_confirmed', 'Your booking is confirmed',
          to_char(p_start at time zone 'Asia/Kuala_Lumpur', 'DD Mon YYYY HH24:MI'), 'service_request', r.id);
  return jsonb_build_object('booking_id', v_booking, 'job_id', v_job);
end $$;
grant execute on function public.confirm_booking(uuid, timestamptz, uuid, text, text, timestamptz) to authenticated;
revoke execute on function public.confirm_booking(uuid, timestamptz, uuid, text, text, timestamptz) from public, anon;

-- menu badge for supervisors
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
      '/admin/my-jobs', (select count(*) from public.jobs where status = 'pending_verification'));  -- RLS limits it to mine plus unclaimed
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
