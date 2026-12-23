-- Quotation for a customer without an account: staff create it, a link claims it at sign-up.
do $$
declare
  adm uuid := 'ad000000-0000-0000-0000-0000000000ad'; cA uuid := 'a0000000-0000-0000-0000-00000000000a';
  newu uuid := '88000000-0000-0000-0000-000000000088'; again uuid := '89000000-0000-0000-0000-000000000089';
  cat uuid; req uuid; ver uuid; tok text; tok2 text; s jsonb; q uuid; acc uuid;
begin
  perform test.as_system();
  select id into cat from service_categories where is_active limit 1;
  -- customers cannot do this
  perform test.as_user(cA);
  perform test.fails($q$select public.create_assisted_request('Tan','012-345 6789',(select id from service_categories limit 1),'Fix fan','', '1 Jalan A','PJ','selangor','47400')$q$, 'customer creates assisted request');
  -- staff create it
  perform test.as_user(adm);
  req := public.create_assisted_request('Tan Wei Ming', '012-345 6789', cat, 'Replace ceiling fan wiring', '', '12 Jalan SS2/4', 'Petaling Jaya', 'selangor', '47400');
  perform test.eq((select status::text from service_requests where id = req), 'under_review', 'request is ready for a quotation');
  ver := public.create_quotation(req);
  perform public.save_quotation_draft(ver, current_date + 7, 'Scope', '',
    '[{"description":"Labour","unit":"unit","quantity":1,"unit_price":250,"tax_rate":0}]'::jsonb, 'none', 0);
  perform public.send_quotation_version(ver);
  tok := public.create_customer_invite(req);
  tok2 := public.create_customer_invite(req);   -- a new link replaces the old one
  perform test.as_system();
  perform test.eq(public.check_customer_invite(tok) ->> 'state', 'expired', 'older link is dead');
  s := public.check_customer_invite(tok2);
  perform test.eq(s ->> 'state', 'valid', 'new link is valid');
  perform test.eq((s ->> 'total')::numeric, 250::numeric, 'preview shows the total');
  perform test.eq(public.check_customer_invite('nope') is null, true, 'unknown link says nothing');
  -- sign-up with the link claims the account
  insert into auth.users (id, email, raw_user_meta_data)
    values (newu, 'tan@x.my', jsonb_build_object('full_name', 'Tan Wei Ming', 'customer_invite_token', tok2));
  acc := (select account_id from service_requests where id = req);
  perform test.eq((select count(*) from customer_members where account_id = acc and user_id = newu and member_role = 'owner'), 1::bigint, 'new user owns the account');
  perform test.as_user(newu);
  perform test.eq(test.count($q$select 1 from quotations$q$), 1::bigint, 'customer sees the quotation');
  perform test.as_system();
  perform test.eq(public.check_customer_invite(tok2) ->> 'state', 'used', 'link is used');
  insert into auth.users (id, email, raw_user_meta_data) values (again, 'z@x.my', jsonb_build_object('customer_invite_token', tok2));
  perform test.eq((select count(*) from customer_members where user_id = again), 0::bigint, 'used link gives no access');
  raise notice 'ALL CUSTOMER INVITE TESTS PASSED';
end $$;

-- An operations admin can check a job that is waiting to be checked (the same call as a supervisor).
do $$
declare adm uuid := 'ad000000-0000-0000-0000-0000000000ad'; cA uuid := 'a0000000-0000-0000-0000-00000000000a';
begin
  perform test.as_user(cA);
  perform test.fails($q$select public.verify_job(gen_random_uuid(), 'passed')$q$, 'customer verifies');
  perform test.as_user(adm);
  perform test.fails($q$select public.verify_job(gen_random_uuid(), 'passed')$q$, 'unknown job');
  raise notice 'ADMIN VERIFY GUARD OK';
end $$;
