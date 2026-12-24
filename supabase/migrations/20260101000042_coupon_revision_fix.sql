-- Earlier versions of the same quotation do not count against a revision: sending the new version releases their hold.
create function private.not_same_quotation(p_other uuid, p_version uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_version is null or not exists (
    select 1 from public.quotation_versions a join public.quotation_versions b on b.quotation_id = a.quotation_id
     where a.id = p_other and b.id = p_version)
$$;

create or replace function private.check_coupon(p_code text, p_account uuid, p_base numeric, p_version uuid)
returns public.coupons language plpgsql stable security definer set search_path = '' as $$
declare c public.coupons; k public.campaigns; v_used int; v_used_by int; v_spent numeric; v_amount numeric;
begin
  select * into c from public.coupons where code = upper(btrim(coalesce(p_code, '')));
  if not found then raise exception 'coupon code % does not exist', upper(btrim(coalesce(p_code, ''))); end if;
  select * into k from public.campaigns where id = c.campaign_id;
  if c.status <> 'active' then raise exception 'coupon % has been switched off', c.code; end if;
  if k.status <> 'active' then raise exception 'the campaign for coupon % is not running', c.code; end if;
  if k.starts_on is not null and private.today_my() < k.starts_on then raise exception 'coupon % has not started yet', c.code; end if;
  if k.ends_on is not null and private.today_my() > k.ends_on then raise exception 'coupon % has ended', c.code; end if;
  if c.expires_on is not null and private.today_my() > c.expires_on then raise exception 'coupon % has expired', c.code; end if;
  if c.account_id is not null and c.account_id <> p_account then raise exception 'coupon % belongs to another customer', c.code; end if;
  if p_base < k.min_spend then
    raise exception 'coupon % needs a quotation of at least RM %', c.code, to_char(k.min_spend, 'FM999,999,990.00');
  end if;
  select count(*) into v_used from public.coupon_redemptions
   where coupon_id = c.id and status <> 'released' and private.not_same_quotation(version_id, p_version);
  if c.max_uses is not null and v_used >= c.max_uses then raise exception 'coupon % has been used up', c.code; end if;
  select count(*) into v_used from public.coupon_redemptions
   where campaign_id = k.id and status <> 'released' and private.not_same_quotation(version_id, p_version);
  if k.max_uses is not null and v_used >= k.max_uses then raise exception 'the campaign for coupon % has reached its limit', c.code; end if;
  select count(*) into v_used_by from public.coupon_redemptions
   where campaign_id = k.id and account_id = p_account and status <> 'released' and private.not_same_quotation(version_id, p_version);
  if v_used_by >= k.per_customer_limit then raise exception 'this customer has already used coupon %', c.code; end if;
  if k.budget_cap is not null then
    select coalesce(sum(amount), 0) into v_spent from public.coupon_redemptions
     where campaign_id = k.id and status <> 'released' and private.not_same_quotation(version_id, p_version);
    v_amount := private.discount_amount(k.discount_type, k.discount_value, p_base, k.max_discount);
    if v_spent + v_amount > k.budget_cap then raise exception 'the campaign for coupon % has run out of budget', c.code; end if;
  end if;
  return c;
end $$;

