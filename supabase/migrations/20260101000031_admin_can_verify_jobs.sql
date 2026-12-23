-- Operations admins can check a finished job and pass or fail it, the same as a supervisor.
-- The admin is recorded as the person who checked. The job's supervisor field stays for real supervisors only.
create or replace function public.verify_job(p_job_id uuid, p_result public.verification_result, p_notes text default null, p_quality_score smallint default null)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs;
begin
  perform private.require_role(array['supervisor','ops_admin','super_admin']::public.app_role[]);
  select * into j from public.jobs where id = p_job_id for update;
  if not found or not (private.is_ops() or private.is_job_supervisor(j.id)) then
    raise exception 'job not found' using errcode = 'P0002';
  end if;
  if j.status <> 'pending_verification' then raise exception 'job is not awaiting verification (%)', j.status; end if;

  if j.supervisor_id is null and not private.is_ops() then
    update public.jobs set supervisor_id = (select auth.uid()) where id = j.id;
  end if;

  insert into public.job_verifications (job_id, supervisor_id, result, notes, quality_score)
  values (j.id, (select auth.uid()), p_result, nullif(btrim(p_notes), ''), p_quality_score);

  if p_result = 'passed' then
    update public.jobs set status = 'verified', verified_at = now() where id = j.id;
    update public.bookings set status = 'completed' where id = j.booking_id;
    perform private.set_request_status(j.request_id, 'completed');
    perform private.notify_account(j.account_id, 'job_completed', 'Your job is complete',
            'The work has been checked by our team. We would love your feedback.', 'job', j.id);
  else
    update public.jobs set status = 'rework_required' where id = j.id;
  end if;
end $$;
