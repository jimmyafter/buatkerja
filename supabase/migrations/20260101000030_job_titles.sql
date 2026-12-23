-- A readable job title, "Electrical: Power trip" (service, then what the customer asked for), for lists.
-- Pros cannot read service requests directly, so this returns only the title, and only for jobs the caller may see.
create function public.job_titles(p_job_ids uuid[])
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(j.id, c.name || ': ' || sr.title), '{}'::jsonb)
    from public.jobs j
    join public.service_requests sr on sr.id = j.request_id
    join public.service_categories c on c.id = sr.category_id
   where j.id = any (p_job_ids)
     and ((select private.is_back_office()) or (select private.is_assigned_to_job(j.id))
          or (select private.is_job_supervisor(j.id)))
$$;
revoke all on function public.job_titles(uuid[]) from public, anon;
grant execute on function public.job_titles(uuid[]) to authenticated;
