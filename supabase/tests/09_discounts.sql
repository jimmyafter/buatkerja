-- Discounts, campaigns, coupons and rewards.
do $$
declare
  cA uuid := 'a0000000-0000-0000-0000-00000000000a'; cB uuid := 'b0000000-0000-0000-0000-00000000000b';
  adm uuid := 'ad000000-0000-0000-0000-0000000000ad'; sup uuid; fin uuid := 'f1000000-0000-0000-0000-0000000000f1';
  accA uuid; propA uuid; cat uuid; req uuid; ver uuid; ver2 uuid; verr uuid; qid uuid; camp uuid; camp2 uuid; cpn uuid;
  n bigint; inv uuid; tot numeric; sub numeric; p jsonb; offers jsonb; rcode text;
begin
  select id into sup from profiles where role = 'supervisor' limit 1;
  select id into accA from customer_accounts where id in (select account_id from customer_members where user_id = cA);
  select id into propA from properties where account_id = accA limit 1;
  select id into cat from service_categories where slug = 'plumbing';

  -- a customer cannot make campaigns or coupons
  perform test.as_user(cA);
  perform test.fails($q$select public.save_campaign(null,'Hack','', 'percent', 50, null, 0, null, null, null, null, 1, true)$q$, 'customer creates campaign');
  perform test.eq(test.count('select 1 from campaigns'), 0::bigint, 'customer cannot list campaigns');

  -- the supervisor creates a campaign with a coupon
  perform test.as_user(sup);
  camp := public.save_campaign(null, 'Raya 10%', 'Festive offer', 'percent', 10, 100, 100, null, null, 150, null, 1, true);
  cpn := public.add_coupon(camp, 'raya10', null);
  perform test.eq((select c.code from coupons c where c.id = cpn), 'RAYA10', 'code is upper-cased');
  perform test.fails(format($q$select public.add_coupon(%L, 'RAYA10')$q$, camp), 'duplicate code');
  perform test.fails(format($q$select public.add_coupon(%L, 'a b')$q$, camp), 'bad code');
  perform test.fails($q$select public.save_campaign(null,'Bad','', 'percent', 150, null, 0, null, null, null, null, 1, false)$q$, 'percent over 100');

  -- a request and a quotation
  perform test.as_user(cA);
  insert into service_requests (account_id,property_id,category_id,title,description,contact_name,contact_phone,submitted_by)
    values (accA, propA, cat, 'Discount test', 'Needs a coupon test for sure', 'Ali', '0123456789', cA) returning id into req;
  perform public.submit_service_request(req);
  perform test.as_user(adm);
  perform public.review_service_request(req, 'start_review');
  ver := public.create_quotation(req, current_date + 7, 'Test');
  select quotation_id into qid from quotation_versions where id = ver;
  -- 1000 + 8% tax
  perform public.save_quotation_draft(ver, current_date + 7, 'Test', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":1000,"tax_rate":8}]'::jsonb, 'none', 0,
    '{"kind":"percent","value":10,"reason":"Loyal customer"}'::jsonb);
  select subtotal, total into sub, tot from quotation_versions where id = ver;
  perform test.eq(sub, 900.00, 'percent discount lowers the subtotal');
  perform test.eq(tot, 972.00, 'tax follows the discount (900 + 8%)');
  perform test.eq((select amount from quotation_discounts where version_id = ver), 100.00, 'discount amount recorded');
  perform test.eq((select count(*) from quotation_items where version_id = ver and is_discount), 1::bigint, 'one discount line');
  -- re-saving replaces, never stacks
  perform public.save_quotation_draft(ver, current_date + 7, 'Test', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":1000,"tax_rate":8}]'::jsonb, 'none', 0,
    '{"kind":"fixed","value":50,"reason":"Site visit credit"}'::jsonb);
  perform test.eq((select subtotal from quotation_versions where id = ver), 950.00, 'fixed discount replaces the old one');
  perform test.fails(format($q$select public.save_quotation_draft(%L, current_date + 7, 'T', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":100,"tax_rate":0}]'::jsonb, 'none', 0, '{"kind":"fixed","value":500,"reason":"too big"}'::jsonb)$q$, ver), 'discount more than the quote');
  perform test.fails(format($q$select public.save_quotation_draft(%L, current_date + 7, 'T', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":100,"tax_rate":0}]'::jsonb, 'none', 0, '{"kind":"percent","value":5}'::jsonb)$q$, ver), 'manual discount needs a reason');
  perform test.fails(format($q$select public.save_quotation_draft(%L, current_date + 7, 'T', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":1000,"tax_rate":0}]'::jsonb, 'none', 0, '{"kind":"coupon","code":"NOPE"}'::jsonb)$q$, ver), 'unknown coupon');

  -- coupon: 10% capped at RM 100, budget cap 150
  perform public.save_quotation_draft(ver, current_date + 7, 'Test', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":2000,"tax_rate":0}]'::jsonb, 'percent', 50,
    '{"kind":"coupon","code":"raya10"}'::jsonb);
  perform test.eq((select amount from quotation_discounts where version_id = ver), 100.00, 'coupon percent is capped');
  perform test.eq((select total from quotation_versions where id = ver), 1900.00, 'coupon total');
  perform test.eq((select deposit_amount from (select private.deposit_amount(v) deposit_amount from quotation_versions v where id = ver) s), 950.00, 'deposit follows the discounted total');
  perform test.eq(test.count('select 1 from coupon_redemptions'), 0::bigint, 'nothing is held while drafting');

  -- the customer's own link: sending holds the coupon
  perform public.send_quotation_version(ver);
  perform test.eq((select status from coupon_redemptions where version_id = ver), 'held', 'coupon held when sent');
  perform test.fails(format($q$update quotation_discounts set amount = 1 where version_id = %L$q$, ver), 'discount rows are not editable from the client');

  -- revising a quotation that holds a coupon must not trip over its own hold
  verr := public.create_quotation_revision(qid);
  perform public.save_quotation_draft(verr, current_date + 7, 'Test', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":2000,"tax_rate":0}]'::jsonb, 'none', 0,
    '{"kind":"coupon","code":"RAYA10"}'::jsonb);
  perform public.send_quotation_version(verr);
  perform test.eq((select status from coupon_redemptions where version_id = ver), 'released', 'old version releases its hold');
  perform test.eq((select status from coupon_redemptions where version_id = verr), 'held', 'new version holds the coupon');
  ver := verr;

  -- a second quotation cannot use the same coupon (1 per customer) nor beat the budget
  perform test.as_user(cA);
  perform test.eq(test.count('select 1 from quotation_items where is_discount'), 2::bigint, 'customer sees the discount line');
  perform test.eq(test.count('select 1 from quotation_discounts'), 0::bigint, 'customer does not see internal discount notes');
  perform public.respond_to_quotation(ver, 'reject', 'Too late');
  perform test.eq((select status from coupon_redemptions where version_id = ver), 'released', 'coupon released when declined');

  -- revise, send again and approve: becomes used
  perform test.as_user(adm);
  ver2 := public.create_quotation_revision(qid);
  perform test.eq((select count(*) from quotation_items where version_id = ver2 and is_discount), 1::bigint, 'revision keeps the discount line');
  perform public.save_quotation_draft(ver2, current_date + 7, 'Test', '', '[{"description":"Work","unit":"job","quantity":1,"unit_price":2000,"tax_rate":0}]'::jsonb, 'none', 0,
    '{"kind":"coupon","code":"RAYA10"}'::jsonb);
  perform public.send_quotation_version(ver2);
  perform test.as_user(cA);
  perform public.respond_to_quotation(ver2, 'approve', 'ok');
  perform test.eq((select status from coupon_redemptions where version_id = ver2), 'used', 'coupon used on approval');

  -- limits: per customer and budget
  perform test.as_user(sup);
  perform test.eq((select count(*) from campaigns), 1::bigint, 'supervisor sees campaigns');
  perform test.fails(format($q$select private.check_coupon('RAYA10', %L, 500, null)$q$, accA), 'second use by the same customer');
  perform public.set_campaign_status(camp, 'paused');
  perform test.as_system();
  perform test.fails($q$select private.check_coupon('RAYA10', (select id from customer_accounts limit 1), 500, null)$q$, 'paused campaign');
  perform test.as_user(sup);
  perform public.set_campaign_status(camp, 'active');
  perform public.set_coupon_status(cpn, 'disabled');
  perform test.fails($q$select public.check_promo_code('RAYA10')$q$, 'only customers use the promo check');
  perform public.set_campaign_status(camp, 'ended');
  perform test.fails(format($q$select public.set_campaign_status(%L, 'active')$q$, camp), 'an ended campaign cannot restart');

  -- customer checks a code and sees offers
  camp2 := public.save_campaign(null, 'Welcome', 'For everyone', 'fixed', 20, null, 0, null, null, null, null, 1, true);
  perform public.add_coupon(camp2, 'WELCOME20');
  perform test.as_user(cA);
  p := public.check_promo_code('welcome20');
  perform test.eq((p ->> 'ok')::boolean, true, 'valid code is accepted');
  perform test.eq((public.check_promo_code('NOPE') ->> 'ok')::boolean, false, 'unknown code is refused');
  offers := public.list_my_offers();
  perform test.eq(jsonb_array_length(offers), 1, 'one public offer is listed');
  perform test.eq(offers -> 0 ->> 'code', 'WELCOME20', 'offer shows its code');

  -- automatic reward after a paid job
  perform test.as_user(sup);
  camp := public.save_campaign(null, 'Thank you RM 20', '', 'fixed', 20, null, 200, null, null, null, null, 1, false, 'after_job', 30, 100);
  select count(*) into n from coupons where source_invoice_id is not null;
  perform test.eq(n, 0::bigint, 'no reward yet');
  rcode := (select public.give_reward(camp, accA));
  perform test.eq((select count(*) from coupons where account_id = accA and campaign_id = camp), 1::bigint, 'reward given by hand');
  -- the automatic reward: an invoice that becomes paid earns a personal coupon (once)
  perform test.as_system();
  update campaigns set auto_rule = 'after_job' where id = camp;
  select id into inv from invoices where kind = 'final' and status = 'partially_paid' limit 1;
  perform test.eq(inv is not null, true, 'a part-paid invoice is available for the reward test');
  insert into payments (invoice_id, account_id, amount, method, recorded_by)
    select i.id, i.account_id, i.total - i.amount_paid, 'cash', fin from invoices i where i.id = inv;
  perform test.eq((select status::text from invoices where id = inv), 'paid', 'invoice is paid');
  perform test.eq((select count(*) from coupons where source_invoice_id = inv), 1::bigint, 'paid invoice earns a reward');
  perform test.as_user(cA);
  perform test.eq(jsonb_array_length(public.list_my_offers()) >= 2, true, 'personal reward appears in my offers');
  perform test.as_user(cB);
  perform test.eq(jsonb_array_length(public.list_my_offers()), 1, 'other customer does not see it');
  -- send a campaign to many customers
  perform test.as_user(sup);
  camp2 := public.save_campaign(null, 'Thanks all', '', 'fixed', 10, null, 0, null, null, null, null, 1, false, null, 30, 0);
  n := public.send_campaign_to_customers(camp2, 'all', true);
  perform test.eq(n >= 2, true, 'all customers counted');
  perform test.eq((select count(*) from coupons where campaign_id = camp2), 0::bigint, 'a preview sends nothing');
  perform test.eq(public.send_campaign_to_customers(camp2, 'paid', true) <= n, true, 'paid is a subset of all');
  perform test.eq(public.send_campaign_to_customers(camp2, 'all', false), n::int, 'sent to everyone counted');
  perform test.eq((select count(*) from coupons where campaign_id = camp2 and account_id is not null), n, 'each got a personal code');
  perform test.eq(public.send_campaign_to_customers(camp2, 'all', false), 0, 'sending again skips those who already have one');
  perform test.fails(format($q$select public.send_campaign_to_customers(%L, 'everyone', true)$q$, camp2), 'unknown audience');
  perform test.as_user(cA);
  perform test.fails(format($q$select public.send_campaign_to_customers(%L, 'all', true)$q$, camp2), 'customers cannot send campaigns');
  raise notice 'ALL DISCOUNT TESTS PASSED';
end $$;
