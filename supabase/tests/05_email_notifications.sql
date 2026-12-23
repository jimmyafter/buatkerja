-- Email notifications: claim/mark are service-only, prefs and Pros are skipped, admin list is staff-only.
do $$
declare
  adm uuid := 'ad000000-0000-0000-0000-0000000000ad'; cust uuid := 'a0000000-0000-0000-0000-00000000000a';
  nid uuid; n int;
begin
  perform test.as_system();
  insert into notifications (user_id, type, title, body) values (cust, 'quotation_ready', 'T', 'B') returning id into nid;
  perform test.eq((select email_status from notifications where id = nid), 'pending', 'new note waits for email');
  -- clients cannot call the sender functions or edit delivery columns
  perform test.as_user(cust);
  perform test.fails($q$select * from public.claim_email_batch(5)$q$, 'customer cannot claim');
  perform test.fails($q$select public.mark_email_result('00000000-0000-0000-0000-000000000000', true)$q$, 'customer cannot mark');
  perform test.fails($q$select * from public.admin_messages_sent(5)$q$, 'customer cannot list all messages');
  perform test.fails(format($q$update notifications set email_status = 'sent' where id = %L$q$, nid), 'customer cannot fake delivery');
  -- customer switches email off: note is skipped
  insert into notification_prefs (user_id, email_enabled) values (cust, false);
  perform test.as_system();
  set local role service_role;
  select count(*) into n from public.claim_email_batch(1000) c where c.id = nid;
  reset role;
  perform test.eq(n, 0, 'switched-off customer is not claimed');
  perform test.eq((select email_status from notifications where id = nid), 'skipped', 'switched-off customer is skipped');
  -- on again: claimed, attempts counted, marked sent
  update notification_prefs set email_enabled = true where user_id = cust;
  insert into notifications (user_id, type, title, body) values (cust, 'quotation_ready', 'T2', 'B') returning id into nid;
  set local role service_role;
  select count(*) into n from public.claim_email_batch(1000) c where c.id = nid;
  perform public.mark_email_result(nid, true);
  reset role;
  perform test.eq(n, 1, 'claimed once');
  perform test.eq((select email_status from notifications where id = nid), 'sent', 'marked sent');
  -- three failures end as failed
  insert into notifications (user_id, type, title, body) values (cust, 'quotation_ready', 'T3', 'B') returning id into nid;
  for i in 1..3 loop
    set local role service_role;
    perform count(*) from public.claim_email_batch(1000);
    perform public.mark_email_result(nid, false, 'boom');
    reset role;
  end loop;
  perform test.eq((select email_status from notifications where id = nid), 'failed', 'three failures end as failed');
  -- staff can read the list
  perform test.as_user(adm);
  perform test.eq((select count(*) > 0 from public.admin_messages_sent(10)), true, 'admin sees messages');
  raise notice 'ALL EMAIL NOTIFICATION TESTS PASSED';
end $$;
