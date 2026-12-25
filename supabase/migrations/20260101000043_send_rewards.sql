-- Send a campaign to many customers at once: each gets their own one-time code, a notification and (if they have email on) an email.
--   audience 'all'  : every customer account, even if they never had a paid job
--   audience 'paid' : only accounts that have at least one fully paid final invoice
-- A customer who already holds a code from this campaign is skipped, so sending twice never doubles up.
create function public.send_campaign_to_customers(p_campaign_id uuid, p_audience text, p_dry_run boolean default true)
returns int language plpgsql security definer set search_path = '' as $$
declare k public.campaigns; a record; v_n int := 0; v_code text;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  if p_audience not in ('all', 'paid') then raise exception 'choose who gets it'; end if;
  select * into k from public.campaigns where id = p_campaign_id;
  if not found then raise exception 'campaign not found' using errcode = 'P0002'; end if;
  if k.status <> 'active' then raise exception 'the campaign is not running'; end if;
  if k.ends_on is not null and private.today_my() > k.ends_on then raise exception 'the campaign has ended'; end if;
  for a in
    select ca.id as account_id
      from public.customer_accounts ca
     where exists (select 1 from public.customer_members cm join public.profiles p on p.id = cm.user_id
                    where cm.account_id = ca.id and p.is_active and p.role = 'customer')
       and (p_audience = 'all' or exists (select 1 from public.invoices i
                                           where i.account_id = ca.id and i.kind = 'final' and i.status = 'paid'))
       and not exists (select 1 from public.coupons c where c.campaign_id = k.id and c.account_id = ca.id)
  loop
    v_n := v_n + 1;
    if not p_dry_run then
      v_code := private.new_coupon_code('GIFT');
      insert into public.coupons (campaign_id, code, max_uses, account_id, expires_on)
      values (k.id, v_code, 1, a.account_id, least(private.today_my() + k.reward_valid_days, coalesce(k.ends_on, private.today_my() + k.reward_valid_days)));
      perform private.notify_account(a.account_id, 'reward', 'A reward for you',
              k.name || ' - use code ' || v_code || ' on your next quotation. Valid until '
              || to_char(least(private.today_my() + k.reward_valid_days, coalesce(k.ends_on, private.today_my() + k.reward_valid_days)), 'DD Mon YYYY') || '.', null, null);
    end if;
  end loop;
  return v_n;
end $$;
grant execute on function public.send_campaign_to_customers(uuid, text, boolean) to authenticated;
