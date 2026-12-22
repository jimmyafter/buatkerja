-- ============================================================================
-- 020 Menu badges: how many things need the signed-in person's attention, per menu link.
-- Runs with the caller's own permissions (security invoker), so every count only includes rows they may see.
-- Keys are the menu paths used by the web app.
-- ============================================================================

create function public.nav_badges() returns jsonb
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
        '/admin/invoices', (select count(*) from public.invoices where status = 'draft')
                         + (select count(*) from public.jobs j
                             where j.status = 'verified'
                               and not exists (select 1 from public.invoices i where i.job_id = j.id and i.status <> 'void')));
    end if;
  end if;
  return o;
end $$;

grant execute on function public.nav_badges() to authenticated;
