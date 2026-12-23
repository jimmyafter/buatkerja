-- ============================================================================
-- 024 Optional request description, and site info for workers
-- ============================================================================

-- 1. A request no longer needs a description (a customer may just want a new service).
create or replace function public.submit_service_request(p_request_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.service_requests;
begin
  perform private.require_role(array['customer','ops_admin','super_admin']::public.app_role[]);
  select * into r from public.service_requests where id = p_request_id for update;
  if not found or not (private.is_ops() or private.is_account_member(r.account_id)) then
    raise exception 'request not found' using errcode = 'P0002';
  end if;

  if r.status = 'draft' then
    if not exists (select 1 from public.service_categories where id = r.category_id and is_active) then
      raise exception 'service category is not available';
    end if;
    if exists (select 1 from public.properties where id = r.property_id and archived_at is not null) then
      raise exception 'property is archived';
    end if;
    update public.service_requests
       set status = 'submitted', submitted_by = (select auth.uid()), submitted_at = now()
     where id = r.id;
  elsif r.status = 'info_requested' then
    if p_note is null or length(btrim(p_note)) = 0 then raise exception 'please provide the requested information'; end if;
    update public.service_requests set status = 'under_review' where id = r.id;
  else
    raise exception 'request cannot be submitted from status %', r.status;
  end if;
  perform private.add_request_note(r.id, p_note, true);
end $$;

-- 2. What a worker needs on site: the service, what was asked, and how to reach the customer.
--    Workers cannot read service_requests or customer data directly, so this returns only those few fields,
--    and only for a job the caller is assigned to, supervises, or (back office) can see.
create function public.job_site_info(p_job_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not ((select private.is_back_office()) or (select private.is_assigned_to_job(p_job_id))
          or (select private.is_job_supervisor(p_job_id))) then
    raise exception 'job not found' using errcode = 'P0002';
  end if;
  select jsonb_build_object(
           'category', c.name,
           'request_title', r.title,
           'description', r.description,
           'customer_name', coalesce(nullif(btrim(r.contact_name), ''), a.display_name),
           'customer_phone', coalesce(
              nullif(btrim(r.contact_phone), ''),
              (select p.phone from public.customer_members m join public.profiles p on p.id = m.user_id
                where m.account_id = r.account_id and p.phone is not null order by m.user_id limit 1)))
    into v
    from public.jobs j
    join public.service_requests r on r.id = j.request_id
    join public.service_categories c on c.id = r.category_id
    join public.customer_accounts a on a.id = j.account_id
   where j.id = p_job_id;
  return v;
end $$;
revoke all on function public.job_site_info(uuid) from public, anon;
grant execute on function public.job_site_info(uuid) to authenticated;
