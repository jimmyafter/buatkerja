-- A supervisor can use the office and finance functions, but cannot change roles.
do $$
declare sup uuid; cust uuid := 'a0000000-0000-0000-0000-00000000000a'; ok boolean; r public.app_role;
begin
  select id into sup from profiles where role = 'supervisor' limit 1;
  if sup is null then
    sup := 'a0000000-0000-0000-0000-0000000000f1';
    insert into auth.users (id, email) values (sup, 'sup-manager@test.local') on conflict do nothing;
    update profiles set role = 'supervisor', full_name = 'Supervisor' where id = sup;
  end if;
  perform test.as_user(sup);
  perform test.eq(private.is_ops(), true, 'supervisor counts as office');
  perform test.eq(private.is_finance(), true, 'supervisor counts as finance');
  perform test.eq(private.is_back_office(), true, 'supervisor is back office');
  perform test.eq(private.is_super_admin(), false, 'supervisor is not a super admin');
  perform test.eq(private.require_role(array['ops_admin','super_admin']::public.app_role[]), 'supervisor'::public.app_role, 'supervisor passes an office role check');
  perform test.eq(private.require_role(array['finance_admin','super_admin']::public.app_role[]), 'supervisor'::public.app_role, 'supervisor passes a finance role check');
  begin
    perform private.require_role(array['super_admin']::public.app_role[]);
    perform test.eq(true, false, 'a super-admin-only check must refuse a supervisor');
  exception when sqlstate '42501' then null;
  end;
  begin
    update profiles set role = 'super_admin' where id = sup;
    perform test.eq(true, false, 'a supervisor must not be able to promote themselves');
  exception when sqlstate '42501' then null;
  end;
  perform test.as_user(cust);
  begin
    perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
    perform test.eq(true, false, 'a customer must still be refused');
  exception when sqlstate '42501' then null;
  end;
  perform test.as_system();
  raise notice 'ALL SUPERVISOR MANAGER TESTS PASSED';
end $$;
