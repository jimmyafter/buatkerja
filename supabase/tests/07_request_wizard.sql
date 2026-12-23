-- Request wizard: 8 services are visible, each has questions, answers are saved on the request.
do $$
declare cust uuid := 'a0000000-0000-0000-0000-00000000000a'; n int; req uuid;
begin
  perform test.as_user(cust);
  select count(*) into n from service_categories where is_active;
  perform test.eq(n, 8, 'eight services are on screen');
  perform test.eq((select count(*) from service_categories where is_active and jsonb_array_length(questions) >= 3), 8::bigint, 'every service has questions');
  perform test.eq((select count(*) from service_categories where is_active and jsonb_array_length(photo_prompts) >= 1), 8::bigint, 'every service has photo prompts');
  perform test.as_system();
  perform test.eq((select is_active from service_categories where slug = 'carpentry'), false, 'carpentry is hidden');
  insert into service_requests (account_id, property_id, category_id, title, answers)
    select a.id, p.id, (select id from service_categories where slug = 'plumbing'), 'Plumbing: Leaking pipe or tap',
           '[{"key":"problem","label":"What is the problem?","value":"Leaking pipe or tap"}]'::jsonb
      from customer_accounts a join properties p on p.account_id = a.id limit 1 returning id into req;
  perform test.eq((select answers -> 0 ->> 'value' from service_requests where id = req), 'Leaking pipe or tap', 'answers are kept');
  raise notice 'ALL REQUEST WIZARD TESTS PASSED';
end $$;
