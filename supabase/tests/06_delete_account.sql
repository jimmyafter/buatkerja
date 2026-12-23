-- Customers delete their own account: blocked while work is open, otherwise anonymised.
do $$
declare
  adm uuid := 'ad000000-0000-0000-0000-0000000000ad'; cust uuid := 'a0000000-0000-0000-0000-00000000000a';
  fresh uuid := '66000000-0000-0000-0000-000000000066'; r jsonb; acc uuid;
begin
  perform test.as_system();
  -- staff cannot use it
  perform test.as_user(adm);
  perform test.fails($q$select public.delete_my_account('DELETE')$q$, 'staff cannot self-delete');
  -- wrong confirmation
  perform test.as_user(cust);
  perform test.fails($q$select public.delete_my_account('nope')$q$, 'must type DELETE');
  -- a new customer with an account and an open request
  perform test.as_system();
  insert into auth.users (id, email, raw_user_meta_data) values (fresh, 'gone@x.my', '{"full_name":"Gone Person","phone":"012-345 6789"}');
  insert into customer_accounts (id, account_type, display_name) values ('66000000-0000-0000-0000-0000000000a1', 'individual', 'Gone Person');
  insert into customer_members (account_id, user_id, member_role) values ('66000000-0000-0000-0000-0000000000a1', fresh, 'owner');
  insert into notifications (user_id, type, title, body) values (fresh, 'x', 'y', 'z');
  perform test.as_user(fresh);
  r := public.delete_my_account('DELETE');
  perform test.eq((r ->> 'ok')::boolean, true, 'idle account deletes');
  perform test.as_system();
  perform test.eq((select full_name from profiles where id = fresh), 'Deleted customer', 'name removed');
  perform test.eq((select email from profiles where id = fresh) like 'deleted-%@deleted.invalid', true, 'email removed');
  perform test.eq((select phone from profiles where id = fresh) is null, true, 'phone removed');
  perform test.eq((select banned_until is not null from auth.users where id = fresh), true, 'cannot sign in');
  perform test.eq((select count(*) from notifications where user_id = fresh), 0::bigint, 'messages removed');
  perform test.eq((select display_name from customer_accounts where id = '66000000-0000-0000-0000-0000000000a1'), 'Deleted customer', 'account anonymised');
  perform test.eq((select count(*) from account_deletions where user_id = fresh), 1::bigint, 'logged');
  -- an account with an unbooked request: the request is cancelled, the used address stays
  insert into auth.users (id, email, raw_user_meta_data) values ('67000000-0000-0000-0000-000000000067', 'gone2@x.my', '{}');
  insert into customer_accounts (id, account_type, display_name) values ('67000000-0000-0000-0000-0000000000a2', 'individual', 'Two');
  insert into customer_members (account_id, user_id, member_role) values ('67000000-0000-0000-0000-0000000000a2', '67000000-0000-0000-0000-000000000067', 'owner');
  insert into properties (id, account_id, label, address_line1, city, state, postcode)
    values ('67000000-0000-0000-0000-0000000000b2', '67000000-0000-0000-0000-0000000000a2', 'Home', '1 Jalan A', 'PJ', 'selangor', '47400'),
           ('67000000-0000-0000-0000-0000000000b3', '67000000-0000-0000-0000-0000000000a2', 'Unused', '2 Jalan B', 'PJ', 'selangor', '47400');
  insert into service_requests (account_id, property_id, category_id, title, status, submitted_at, contact_name, contact_phone)
    values ('67000000-0000-0000-0000-0000000000a2', '67000000-0000-0000-0000-0000000000b2', (select id from service_categories limit 1),
            'Fix fan', 'submitted', now(), 'Two', '012-345 6789');
  perform test.as_user('67000000-0000-0000-0000-000000000067');
  r := public.delete_my_account('DELETE');
  perform test.as_system();
  perform test.eq((r ->> 'ok')::boolean, true, 'account with unbooked request deletes');
  perform test.eq((select status::text from service_requests where account_id = '67000000-0000-0000-0000-0000000000a2'), 'cancelled', 'open request cancelled');
  perform test.eq((select contact_name is null from service_requests where account_id = '67000000-0000-0000-0000-0000000000a2'), true, 'contact removed from request');
  perform test.eq((select count(*) from properties where account_id = '67000000-0000-0000-0000-0000000000a2'), 1::bigint, 'only the used address stays');
  -- existing customer from the main fixtures has jobs/invoices: either blocked or allowed, but never half-done
  perform test.as_user(cust);
  r := public.delete_my_account('DELETE');
  perform test.as_system();
  if (r ->> 'ok')::boolean then
    perform test.eq((select count(*) from customer_members where user_id = cust), 0::bigint, 'left the account');
  else
    perform test.eq(jsonb_array_length(r -> 'blockers') > 0, true, 'blockers explain why');
    perform test.eq((select full_name from profiles where id = cust) <> 'Deleted customer', true, 'blocked means untouched');
  end if;
  raise notice 'ALL DELETE ACCOUNT TESTS PASSED';
end $$;
