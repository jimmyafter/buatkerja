-- 040 Supervisors can see and manage quotations, bookings, invoices, Pros and reports, like the office.
-- Only a super administrator can still change roles, company settings and other super-admin things.
create or replace function private.is_ops() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_app_role() in ('supervisor', 'ops_admin', 'super_admin'), false) $$;
create or replace function private.is_finance() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_app_role() in ('supervisor', 'finance_admin', 'super_admin'), false) $$;
create or replace function private.is_back_office() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_app_role() in ('supervisor', 'ops_admin', 'finance_admin', 'super_admin'), false) $$;

-- Functions that name ops_admin or finance_admin in their role list also let a supervisor in.
create or replace function private.require_role(p_roles public.app_role[]) returns public.app_role
language plpgsql stable security definer set search_path = '' as $$
declare r public.app_role := private.current_app_role();
begin
  if r is null
     or not (r = any (p_roles)
             or (r = 'supervisor' and (p_roles && array['ops_admin', 'finance_admin']::public.app_role[]))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return r;
end $$;
