-- Worker invites: admin creates a one-time link; a sign-up with the token becomes an approved worker.
do $$
declare
  adm uuid := 'ad000000-0000-0000-0000-0000000000ad'; cust uuid := 'a0000000-0000-0000-0000-00000000000a';
  newu uuid := '77000000-0000-0000-0000-000000000077'; other uuid := '78000000-0000-0000-0000-000000000078';
  tok text; tok2 text; n bigint; cat uuid;
begin
  perform test.as_system();
  select id into cat from service_categories limit 1;
  -- a customer cannot create or read invites
  perform test.as_user(cust);
  perform test.fails($q$select public.create_worker_invite('Ali Baba', '012-345 6789', 'employee')$q$, 'customer creates invite');
  perform test.eq(test.count('select 1 from worker_invites'), 0::bigint, 'customer sees no invites');
  -- admin creates
  perform test.as_user(adm);
  tok := public.create_worker_invite('Ali Baba', '012-345 6789', 'employee', null, array[cat]);
  perform test.eq(length(tok) >= 60, true, 'token is long');
  perform test.eq(test.count('select 1 from worker_invites'), 1::bigint, 'admin sees the invite');
  perform test.eq(test.count($q$select 1 from worker_invites where token_hash = '$q$ || tok || $q$'$q$), 0::bigint, 'token is not stored in plain');
  perform test.fails($q$select public.create_worker_invite('Bob', null, 'outsourced')$q$, 'outsourced needs partner');
  -- anyone can check a link, bad tokens say nothing
  perform test.as_system();
  perform test.eq((public.check_worker_invite(tok) ->> 'full_name'), 'Ali Baba', 'check shows the name');
  perform test.eq(public.check_worker_invite('nope') is null, true, 'bad token returns nothing');
  -- sign-up with the token becomes a worker, approved, with the skill
  insert into auth.users (id, email, raw_user_meta_data)
    values (newu, 'ali@x.my', jsonb_build_object('full_name', 'Ali', 'invite_token', tok, 'role', 'super_admin'));
  perform test.eq((select role::text from profiles where id = newu), 'worker', 'invited sign-up is a worker');
  perform test.eq((select approval_status::text from workers where profile_id = newu), 'approved', 'worker approved');
  perform test.eq((select count(*) from worker_categories wc join workers w on w.id = wc.worker_id where w.profile_id = newu), 1::bigint, 'skill copied');
  perform test.eq((select phone from profiles where id = newu), '012-345 6789', 'phone filled from invite');
  -- single use
  perform test.eq(public.check_worker_invite(tok) is null, true, 'used link no longer works');
  insert into auth.users (id, email, raw_user_meta_data) values (other, 'o@x.my', jsonb_build_object('invite_token', tok));
  perform test.eq((select role::text from profiles where id = other), 'customer', 'reused token gives a customer');
  -- metadata role is ignored without a token
  insert into auth.users (id, email, raw_user_meta_data) values ('79000000-0000-0000-0000-000000000079', 'x@x.my', jsonb_build_object('role', 'super_admin'));
  perform test.eq((select role::text from profiles where id = '79000000-0000-0000-0000-000000000079'), 'customer', 'role in metadata is ignored');
  -- revoke
  perform test.as_user(adm);
  tok2 := public.create_worker_invite('Siti', null, 'employee');
  perform public.revoke_worker_invite((select id from worker_invites where full_name = 'Siti'));
  perform test.as_system();
  perform test.eq(public.check_worker_invite(tok2) is null, true, 'revoked link is dead');
  raise notice 'ALL WORKER INVITE TESTS PASSED';
end $$;
