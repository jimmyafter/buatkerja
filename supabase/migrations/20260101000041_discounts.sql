-- ============================================================================
-- 041 Discounts, campaigns, coupons and rewards
--   campaigns          : a promotion with its rules (percent or fixed, dates, limits, budget)
--   coupons            : codes that belong to a campaign (public, or personal to one customer)
--   quotation_discounts: the discount applied to one quotation version (audit trail + reason)
--   coupon_redemptions : one row per quotation that uses a coupon: held -> used / released
-- A discount shows on the quotation and invoice as a normal negative line
-- (quotation_items.is_discount), so totals, deposits and invoices keep working unchanged.
-- ============================================================================

create table public.campaigns (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(btrim(name)) > 0),
  description      text not null default '',
  discount_type    text not null check (discount_type in ('percent', 'fixed')),
  discount_value   numeric(12,2) not null check (discount_value > 0),
  max_discount     numeric(12,2) check (max_discount is null or max_discount > 0),   -- cap for a percent discount
  min_spend        numeric(12,2) not null default 0 check (min_spend >= 0),
  starts_on        date,
  ends_on          date,
  status           text not null default 'active' check (status in ('active', 'paused', 'ended')),
  budget_cap       numeric(12,2) check (budget_cap is null or budget_cap > 0),       -- total discount the campaign may give
  max_uses         int check (max_uses is null or max_uses > 0),
  per_customer_limit int not null default 1 check (per_customer_limit > 0),
  is_public        boolean not null default false,        -- listed on customers' Offers page
  auto_rule        text check (auto_rule in ('after_job')),   -- automatic reward: personal coupon after a paid job
  reward_valid_days int not null default 60 check (reward_valid_days > 0),
  trigger_min_spend numeric(12,2) not null default 0 check (trigger_min_spend >= 0), -- paid invoice needed to earn the reward
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create table public.coupons (
  id               uuid primary key default gen_random_uuid(),
  campaign_id      uuid not null references public.campaigns(id) on delete cascade,
  code             text not null check (code = upper(btrim(code)) and length(code) between 3 and 24),
  status           text not null default 'active' check (status in ('active', 'disabled')),
  max_uses         int check (max_uses is null or max_uses > 0),
  account_id       uuid references public.customer_accounts(id) on delete cascade,   -- personal coupon
  expires_on       date,
  source_invoice_id uuid references public.invoices(id) on delete set null,
  created_at       timestamptz not null default now(),
  unique (code)
);
create index coupons_campaign_idx on public.coupons (campaign_id);
create index coupons_account_idx on public.coupons (account_id) where account_id is not null;
create unique index coupons_one_reward_per_invoice on public.coupons (campaign_id, source_invoice_id) where source_invoice_id is not null;

create table public.quotation_discounts (
  version_id   uuid primary key references public.quotation_versions(id) on delete cascade,
  kind         text not null check (kind in ('percent', 'fixed', 'coupon')),
  value        numeric(12,2) not null default 0,
  coupon_id    uuid references public.coupons(id) on delete set null,
  campaign_id  uuid references public.campaigns(id) on delete set null,
  code         text,
  label        text not null,
  reason       text not null default '',
  amount       numeric(12,2) not null check (amount > 0),
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table public.coupon_redemptions (
  id           uuid primary key default gen_random_uuid(),
  coupon_id    uuid not null references public.coupons(id) on delete cascade,
  campaign_id  uuid not null references public.campaigns(id) on delete cascade,
  account_id   uuid not null references public.customer_accounts(id) on delete cascade,
  version_id   uuid not null unique references public.quotation_versions(id) on delete cascade,
  amount       numeric(12,2) not null check (amount > 0),
  status       text not null default 'held' check (status in ('held', 'used', 'released')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index redemptions_coupon_idx on public.coupon_redemptions (coupon_id) where status <> 'released';
create index redemptions_campaign_idx on public.coupon_redemptions (campaign_id) where status <> 'released';

alter table public.quotation_items add column is_discount boolean not null default false;
alter table public.service_requests add column promo_code text;

-- RLS: the office reads everything here; customers read their own personal coupons and public campaigns.
alter table public.campaigns enable row level security;
alter table public.coupons enable row level security;
alter table public.quotation_discounts enable row level security;
alter table public.coupon_redemptions enable row level security;

grant select on public.campaigns, public.coupons, public.quotation_discounts, public.coupon_redemptions to authenticated;

create policy campaigns_select on public.campaigns for select to authenticated
  using (private.is_back_office());
create policy coupons_select on public.coupons for select to authenticated
  using (private.is_back_office() or (account_id is not null and private.is_account_member(account_id)));
create policy qdisc_select on public.quotation_discounts for select to authenticated
  using (private.is_back_office());
create policy redemptions_select on public.coupon_redemptions for select to authenticated
  using (private.is_back_office() or private.is_account_member(account_id));

do $$
declare t text;
begin
  foreach t in array array['campaigns','coupons','quotation_discounts','coupon_redemptions'] loop
    execute format('create trigger audit_row after insert or update or delete on public.%I
                    for each row execute function private.audit_row()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- helpers

create function private.discount_amount(p_type text, p_value numeric, p_base numeric, p_cap numeric)
returns numeric language sql immutable set search_path = '' as $$
  select least(p_base,
    case when p_type = 'percent'
         then least(round(p_base * p_value / 100, 2), coalesce(p_cap, round(p_base * p_value / 100, 2)))
         else p_value end)
$$;

create function private.new_coupon_code(p_prefix text default '') returns text
language plpgsql volatile set search_path = '' as $$
declare v_code text;
begin
  loop
    v_code := upper(p_prefix) || upper(substr(translate(replace(gen_random_uuid()::text, '-', ''), 'aeiou01', 'KMNPQRS'), 1, 6));
    exit when not exists (select 1 from public.coupons where code = v_code);
  end loop;
  return v_code;
end $$;

-- Is this coupon usable by this customer on a quotation of this size? Raises a readable reason if not.
create function private.check_coupon(p_code text, p_account uuid, p_base numeric, p_version uuid)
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
   where coupon_id = c.id and status <> 'released' and version_id is distinct from p_version;
  if c.max_uses is not null and v_used >= c.max_uses then raise exception 'coupon % has been used up', c.code; end if;
  select count(*) into v_used from public.coupon_redemptions
   where campaign_id = k.id and status <> 'released' and version_id is distinct from p_version;
  if k.max_uses is not null and v_used >= k.max_uses then raise exception 'the campaign for coupon % has reached its limit', c.code; end if;
  select count(*) into v_used_by from public.coupon_redemptions
   where campaign_id = k.id and account_id = p_account and status <> 'released' and version_id is distinct from p_version;
  if v_used_by >= k.per_customer_limit then raise exception 'this customer has already used coupon %', c.code; end if;
  if k.budget_cap is not null then
    select coalesce(sum(amount), 0) into v_spent from public.coupon_redemptions
     where campaign_id = k.id and status <> 'released' and version_id is distinct from p_version;
    v_amount := private.discount_amount(k.discount_type, k.discount_value, p_base, k.max_discount);
    if v_spent + v_amount > k.budget_cap then raise exception 'the campaign for coupon % has run out of budget', c.code; end if;
  end if;
  return c;
end $$;

-- ---------------------------------------------------------------- campaign admin (office, incl. supervisor)

create function public.save_campaign(
  p_id uuid, p_name text, p_description text, p_discount_type text, p_discount_value numeric,
  p_max_discount numeric, p_min_spend numeric, p_starts_on date, p_ends_on date,
  p_budget_cap numeric, p_max_uses int, p_per_customer int, p_is_public boolean,
  p_auto_rule text default null, p_reward_valid_days int default 60, p_trigger_min_spend numeric default 0
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_id;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  if v_id is null then
    insert into public.campaigns (name, description, discount_type, discount_value, max_discount, min_spend, starts_on, ends_on,
                                  budget_cap, max_uses, per_customer_limit, is_public, auto_rule, reward_valid_days, trigger_min_spend, created_by)
    values (btrim(p_name), coalesce(p_description, ''), p_discount_type, p_discount_value, p_max_discount, coalesce(p_min_spend, 0),
            p_starts_on, p_ends_on, p_budget_cap, p_max_uses, coalesce(p_per_customer, 1), coalesce(p_is_public, false),
            nullif(p_auto_rule, ''), coalesce(p_reward_valid_days, 60), coalesce(p_trigger_min_spend, 0), (select auth.uid()))
    returning id into v_id;
  else
    update public.campaigns set
      name = btrim(p_name), description = coalesce(p_description, ''), discount_type = p_discount_type, discount_value = p_discount_value,
      max_discount = p_max_discount, min_spend = coalesce(p_min_spend, 0), starts_on = p_starts_on, ends_on = p_ends_on,
      budget_cap = p_budget_cap, max_uses = p_max_uses, per_customer_limit = coalesce(p_per_customer, 1),
      is_public = coalesce(p_is_public, false), auto_rule = nullif(p_auto_rule, ''),
      reward_valid_days = coalesce(p_reward_valid_days, 60), trigger_min_spend = coalesce(p_trigger_min_spend, 0), updated_at = now()
     where id = v_id;
    if not found then raise exception 'campaign not found' using errcode = 'P0002'; end if;
  end if;
  return v_id;
end $$;

create function public.set_campaign_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  if p_status not in ('active', 'paused', 'ended') then raise exception 'unknown status'; end if;
  if exists (select 1 from public.campaigns where id = p_id and status = 'ended') and p_status <> 'ended' then
    raise exception 'an ended campaign cannot be restarted; create a new one';
  end if;
  update public.campaigns set status = p_status, updated_at = now() where id = p_id;
  if not found then raise exception 'campaign not found' using errcode = 'P0002'; end if;
end $$;

create function public.add_coupon(p_campaign_id uuid, p_code text default null, p_max_uses int default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_code text := upper(btrim(coalesce(p_code, '')));
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  if not exists (select 1 from public.campaigns where id = p_campaign_id) then raise exception 'campaign not found' using errcode = 'P0002'; end if;
  if v_code = '' then v_code := private.new_coupon_code(); end if;
  if v_code !~ '^[A-Z0-9]{3,24}$' then raise exception 'a code uses 3 to 24 letters and numbers, no spaces'; end if;
  if exists (select 1 from public.coupons where code = v_code) then raise exception 'the code % is already taken', v_code; end if;
  insert into public.coupons (campaign_id, code, max_uses) values (p_campaign_id, v_code, p_max_uses) returning id into v_id;
  return v_id;
end $$;

create function public.set_coupon_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  if p_status not in ('active', 'disabled') then raise exception 'unknown status'; end if;
  update public.coupons set status = p_status where id = p_id;
  if not found then raise exception 'coupon not found' using errcode = 'P0002'; end if;
end $$;

-- send a personal coupon (a reward) from a campaign to one customer account
create function public.give_reward(p_campaign_id uuid, p_account_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare k public.campaigns; v_code text;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into k from public.campaigns where id = p_campaign_id;
  if not found then raise exception 'campaign not found' using errcode = 'P0002'; end if;
  if k.status <> 'active' then raise exception 'the campaign is not running'; end if;
  v_code := private.new_coupon_code('GIFT');
  insert into public.coupons (campaign_id, code, max_uses, account_id, expires_on)
  values (k.id, v_code, 1, p_account_id, private.today_my() + k.reward_valid_days);
  perform private.notify_account(p_account_id, 'reward', 'A reward for you',
          k.name || ' - use code ' || v_code || ' on your next quotation. Valid until ' || to_char(private.today_my() + k.reward_valid_days, 'DD Mon YYYY') || '.',
          null, null);
  return v_code;
end $$;

-- customer: does this code exist and what is it worth? (used by the promo box on the request form)
create function public.check_promo_code(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.coupons; k public.campaigns;
begin
  perform private.require_role(array['customer']::public.app_role[]);
  select * into c from public.coupons where code = upper(btrim(coalesce(p_code, '')));
  if not found or c.status <> 'active' then return jsonb_build_object('ok', false); end if;
  select * into k from public.campaigns where id = c.campaign_id;
  if k.status <> 'active'
     or (k.starts_on is not null and private.today_my() < k.starts_on)
     or (k.ends_on is not null and private.today_my() > k.ends_on)
     or (c.expires_on is not null and private.today_my() > c.expires_on)
     or (c.account_id is not null and not private.is_account_member(c.account_id)) then
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'name', k.name, 'discount_type', k.discount_type, 'discount_value', k.discount_value,
                            'min_spend', k.min_spend);
end $$;

-- customer: my offers (personal coupons not yet used, and public campaigns)
create function public.list_my_offers() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_res jsonb;
begin
  perform private.require_role(array['customer']::public.app_role[]);
  select coalesce(jsonb_agg(x order by x ->> 'ends_on' nulls last, x ->> 'name'), '[]'::jsonb) into v_res from (
    select jsonb_build_object(
             'id', c.id, 'code', c.code, 'name', k.name, 'description', k.description, 'personal', c.account_id is not null,
             'discount_type', k.discount_type, 'discount_value', k.discount_value, 'max_discount', k.max_discount, 'min_spend', k.min_spend,
             'ends_on', coalesce(c.expires_on, k.ends_on)) as x
      from public.coupons c join public.campaigns k on k.id = c.campaign_id
     where c.status = 'active' and k.status = 'active'
       and (k.starts_on is null or private.today_my() >= k.starts_on)
       and (k.ends_on is null or private.today_my() <= k.ends_on)
       and (c.expires_on is null or private.today_my() <= c.expires_on)
       and c.account_id is not null and private.is_account_member(c.account_id)
       and not exists (select 1 from public.coupon_redemptions r where r.coupon_id = c.id and r.status = 'used')
    union all
    select jsonb_build_object(
             'id', k.id, 'code', (select min(c.code) from public.coupons c where c.campaign_id = k.id and c.status = 'active' and c.account_id is null),
             'name', k.name, 'description', k.description, 'personal', false,
             'discount_type', k.discount_type, 'discount_value', k.discount_value, 'max_discount', k.max_discount, 'min_spend', k.min_spend,
             'ends_on', k.ends_on)
      from public.campaigns k
     where k.is_public and k.status = 'active' and k.auto_rule is null
       and (k.starts_on is null or private.today_my() >= k.starts_on)
       and (k.ends_on is null or private.today_my() <= k.ends_on)
       and exists (select 1 from public.coupons c where c.campaign_id = k.id and c.status = 'active' and c.account_id is null)
  ) s;
  return v_res;
end $$;

grant execute on function public.save_campaign(uuid, text, text, text, numeric, numeric, numeric, date, date, numeric, int, int, boolean, text, int, numeric),
  public.set_campaign_status(uuid, text), public.add_coupon(uuid, text, int), public.set_coupon_status(uuid, text),
  public.give_reward(uuid, uuid), public.check_promo_code(text), public.list_my_offers() to authenticated;

-- ---------------------------------------------------------------- quotation draft with a discount

drop function public.save_quotation_draft(uuid, date, text, text, jsonb, text, numeric);
create function public.save_quotation_draft(
  p_version_id uuid, p_valid_until date, p_scope text, p_terms text, p_items jsonb,
  p_deposit_type text default 'none', p_deposit_value numeric default 0, p_discount jsonb default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.quotation_versions; q public.quotations;
  v_base numeric; v_tax numeric; v_rate numeric; v_amount numeric; v_pos int;
  d_kind text := nullif(btrim(coalesce(p_discount ->> 'kind', '')), '');
  d_value numeric := coalesce(nullif(p_discount ->> 'value', '')::numeric, 0);
  d_reason text := btrim(coalesce(p_discount ->> 'reason', ''));
  d_code text := upper(btrim(coalesce(p_discount ->> 'code', '')));
  c public.coupons; k public.campaigns; v_label text; v_desc text;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into v from public.quotation_versions where id = p_version_id for update;
  if not found then raise exception 'quotation version not found' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then
    raise exception 'only a draft can be edited; create a new version instead';
  end if;
  select * into q from public.quotations where id = v.quotation_id;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'add at least one line';
  end if;
  if coalesce(p_deposit_type, 'none') not in ('none', 'percent', 'fixed') then
    raise exception 'unknown deposit type';
  end if;

  update public.quotation_versions
     set valid_until = p_valid_until, scope_summary = coalesce(p_scope, ''), terms = coalesce(p_terms, ''),
         deposit_type = coalesce(p_deposit_type, 'none'),
         deposit_value = case when coalesce(p_deposit_type, 'none') = 'none' then 0 else coalesce(p_deposit_value, 0) end
   where id = v.id;

  delete from public.quotation_discounts where version_id = v.id;
  delete from public.quotation_items where version_id = v.id;
  insert into public.quotation_items (version_id, position, description, unit, quantity, unit_price, tax_rate)
  select v.id, t.ord::int, btrim(t.item ->> 'description'), coalesce(nullif(btrim(t.item ->> 'unit'), ''), 'unit'),
         (t.item ->> 'quantity')::numeric, (t.item ->> 'unit_price')::numeric, coalesce((t.item ->> 'tax_rate')::numeric, 0)
    from jsonb_array_elements(p_items) with ordinality as t(item, ord);

  if d_kind is not null then
    if d_kind not in ('percent', 'fixed', 'coupon') then raise exception 'unknown discount type'; end if;
    select coalesce(sum(line_total), 0), coalesce(sum(tax_amount), 0) into v_base, v_tax
      from public.quotation_items where version_id = v.id and not is_discount;
    if v_base <= 0 then raise exception 'add priced lines before a discount'; end if;
    v_rate := round(v_tax * 100 / v_base, 2);

    if d_kind = 'coupon' then
      c := private.check_coupon(d_code, q.account_id, v_base, v.id);
      select * into k from public.campaigns where id = c.campaign_id;
      v_amount := private.discount_amount(k.discount_type, k.discount_value, v_base, k.max_discount);
      v_label := c.code;
      v_desc := 'Discount (' || c.code || ' - ' || k.name || ')';
    else
      if d_value <= 0 then raise exception 'enter the discount'; end if;
      if d_kind = 'percent' and d_value > 100 then raise exception 'a percentage discount cannot be more than 100%%'; end if;
      if d_kind = 'fixed' and d_value > v_base then raise exception 'the discount cannot be more than the quotation'; end if;
      if length(d_reason) < 3 then raise exception 'give a short reason for the discount'; end if;
      v_amount := private.discount_amount(d_kind, d_value, v_base, null);
      v_label := case d_kind when 'percent' then trim(trailing '.' from trim(trailing '0' from d_value::text)) || '% off'
                             else 'RM ' || to_char(d_value, 'FM999,999,990.00') || ' off' end;
      v_desc := 'Discount (' || v_label || ')';
    end if;
    if v_amount <= 0 then raise exception 'the discount comes to nothing on this quotation'; end if;

    select coalesce(max(position), 0) + 1 into v_pos from public.quotation_items where version_id = v.id;
    insert into public.quotation_items (version_id, position, description, unit, quantity, unit_price, tax_rate, is_discount)
    values (v.id, v_pos, v_desc, 'discount', 1, -v_amount, v_rate, true);
    insert into public.quotation_discounts (version_id, kind, value, coupon_id, campaign_id, code, label, reason, amount, created_by)
    values (v.id, d_kind, case when d_kind = 'coupon' then k.discount_value else d_value end,
            case when d_kind = 'coupon' then c.id end, case when d_kind = 'coupon' then k.id end,
            case when d_kind = 'coupon' then c.code end, v_label, d_reason, v_amount, (select auth.uid()));
  end if;

  -- a deposit larger than the total makes no sense
  if (select deposit_type from public.quotation_versions where id = v.id) = 'fixed'
     and (select deposit_value > total from public.quotation_versions where id = v.id) then
    raise exception 'the deposit cannot be more than the quotation total';
  end if;
end $$;
grant execute on function public.save_quotation_draft(uuid, date, text, text, jsonb, text, numeric, jsonb) to authenticated;

-- a revision keeps the discount (re-checked when the new draft is saved or sent)
create or replace function public.create_quotation_revision(p_quotation_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare q public.quotations; prev public.quotation_versions; v_new uuid; v_status public.request_status;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into q from public.quotations where id = p_quotation_id for update;
  if not found then raise exception 'quotation not found' using errcode = 'P0002'; end if;
  select status into v_status from public.service_requests where id = q.request_id;
  if v_status not in ('under_review', 'quoted') then
    raise exception 'quotation can no longer be revised (request is %)', v_status;
  end if;
  select * into prev from public.quotation_versions where quotation_id = q.id order by version_no desc limit 1;
  if prev.status = 'draft' then raise exception 'a draft version already exists'; end if;
  insert into public.quotation_versions (quotation_id, valid_until, scope_summary, terms, created_by, deposit_type, deposit_value)
  values (q.id, private.today_my() + 14, prev.scope_summary, prev.terms, (select auth.uid()), prev.deposit_type, prev.deposit_value)
  returning id into v_new;
  insert into public.quotation_items (version_id, position, description, unit, quantity, unit_price, tax_rate, is_discount)
  select v_new, position, description, unit, quantity, unit_price, tax_rate, is_discount
    from public.quotation_items where version_id = prev.id;
  insert into public.quotation_discounts (version_id, kind, value, coupon_id, campaign_id, code, label, reason, amount, created_by)
  select v_new, kind, value, coupon_id, campaign_id, code, label, reason, amount, (select auth.uid())
    from public.quotation_discounts where version_id = prev.id;
  return v_new;
end $$;

-- ---------------------------------------------------------------- redemption lifecycle

create function private.quotation_discount_lifecycle() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d public.quotation_discounts; q public.quotations; c public.coupons;
begin
  if new.status = old.status then return new; end if;
  if old.status = 'draft' and new.status = 'sent' then
    select * into d from public.quotation_discounts where version_id = new.id;
    if found and d.coupon_id is not null then
      select * into q from public.quotations where id = new.quotation_id;
      -- the coupon must still be good when the quotation goes out (the discount line is frozen, so it must still match)
      select * into c from private.check_coupon(d.code, q.account_id,
        (select coalesce(sum(line_total), 0) from public.quotation_items where version_id = new.id and not is_discount), new.id);
      insert into public.coupon_redemptions (coupon_id, campaign_id, account_id, version_id, amount)
      values (d.coupon_id, d.campaign_id, q.account_id, new.id, d.amount);
    end if;
  elsif old.status = 'sent' and new.status = 'approved' then
    update public.coupon_redemptions set status = 'used', updated_at = now() where version_id = new.id and status = 'held';
  elsif old.status = 'sent' then
    update public.coupon_redemptions set status = 'released', updated_at = now() where version_id = new.id and status = 'held';
  end if;
  return new;
end $$;
create trigger quotation_discount_lifecycle after update of status on public.quotation_versions
  for each row execute function private.quotation_discount_lifecycle();

-- ---------------------------------------------------------------- automatic reward after a paid job

create function private.issue_job_rewards() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k public.campaigns; v_code text; v_total numeric;
begin
  if new.status <> 'paid' or old.status = 'paid' or new.kind <> 'final' then return new; end if;
  select coalesce(sum(line_total + tax_amount), 0) into v_total from public.invoice_items where invoice_id = new.id;
  for k in select * from public.campaigns
            where auto_rule = 'after_job' and status = 'active'
              and (starts_on is null or private.today_my() >= starts_on)
              and (ends_on is null or private.today_my() <= ends_on)
              and v_total >= trigger_min_spend
  loop
    v_code := private.new_coupon_code('THX');
    begin
      insert into public.coupons (campaign_id, code, max_uses, account_id, expires_on, source_invoice_id)
      values (k.id, v_code, 1, new.account_id, private.today_my() + k.reward_valid_days, new.id);
    exception when unique_violation then
      continue;   -- already rewarded for this invoice
    end;
    perform private.notify_account(new.account_id, 'reward', 'A thank-you reward',
            k.name || ' - use code ' || v_code || ' on your next quotation. Valid until '
            || to_char(private.today_my() + k.reward_valid_days, 'DD Mon YYYY') || '.', null, null);
  end loop;
  return new;
end $$;
create trigger invoices_issue_rewards after update of status on public.invoices
  for each row execute function private.issue_job_rewards();
