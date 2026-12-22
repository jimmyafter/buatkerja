-- 021 A worker can read the name of the supervisor on a job they are assigned to.
create function private.is_supervisor_of_my_job(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.jobs j
    where j.supervisor_id = p_profile and private.is_assigned_to_job(j.id)
  );
$$;
revoke execute on function private.is_supervisor_of_my_job(uuid) from public, anon;
grant execute on function private.is_supervisor_of_my_job(uuid) to authenticated;
create policy profiles_job_supervisor_select on public.profiles for select to authenticated
  using (private.is_supervisor_of_my_job(id));
