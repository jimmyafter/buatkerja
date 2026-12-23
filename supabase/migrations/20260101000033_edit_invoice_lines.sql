-- Finance can edit any line on a DRAFT invoice (quantity, price, tax, description) with a reason.
-- Every edit is logged with the old and new values and the line shows "(edited)" on the invoice.
alter table public.invoice_items add column edited boolean not null default false;

create table public.invoice_line_edits (
  id         uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  position   int  not null,
  old_values jsonb not null,
  new_values jsonb not null,
  reason     text not null check (length(btrim(reason)) >= 3),
  edited_by  uuid not null references public.profiles(id),
  edited_at  timestamptz not null default now()
);
alter table public.invoice_line_edits enable row level security;
grant select on public.invoice_line_edits to authenticated;
create policy invoice_line_edits_select on public.invoice_line_edits for select to authenticated
  using ((select private.is_back_office()));

-- Only the database's own workflow functions run as a non-direct client; browsers still cannot change a line
-- so that it differs from an approved quotation or change-order line.
create or replace function private.invoice_items_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.invoices;
  v_ok boolean := false;
begin
  if tg_op = 'DELETE' then
    select * into v_inv from public.invoices where id = old.invoice_id;
    if found and v_inv.status <> 'draft' then raise exception 'issued invoice lines are frozen'; end if;
    return old;
  end if;
  select * into v_inv from public.invoices where id = new.invoice_id;
  if v_inv.status <> 'draft' then raise exception 'issued invoice lines are frozen'; end if;
  if tg_op = 'UPDATE' and new.invoice_id <> old.invoice_id then raise exception 'lines cannot move between invoices'; end if;
  if not private.is_direct_client() then return new; end if;   -- trusted workflow function

  if new.source_type = 'quotation_item' then
    select exists (
      select 1 from public.quotation_items qi
      join public.quotation_versions v on v.id = qi.version_id
      join public.quotations q on q.id = v.quotation_id
      where qi.id = new.source_id and v.status = 'approved' and q.request_id = v_inv.request_id
        and (qi.description, qi.unit, qi.quantity, qi.unit_price, qi.tax_rate)
          = (new.description, new.unit, new.quantity, new.unit_price, new.tax_rate)) into v_ok;
  elsif new.source_type = 'change_order_item' then
    select exists (
      select 1 from public.change_order_items ci
      join public.change_orders c on c.id = ci.change_order_id
      where ci.id = new.source_id and c.status = 'approved' and c.job_id = v_inv.job_id
        and (ci.description, ci.unit, ci.quantity, ci.unit_price, ci.tax_rate)
          = (new.description, new.unit, new.quantity, new.unit_price, new.tax_rate)) into v_ok;
  else
    v_ok := true;   -- adjustment (finance only via RLS)
  end if;
  if not v_ok then
    raise exception 'invoice line does not match an approved quotation or change-order line';
  end if;
  return new;
end $$;

create function public.edit_invoice_line(
  p_invoice_id uuid, p_position int, p_description text, p_quantity numeric, p_unit_price numeric,
  p_tax_rate numeric, p_reason text
) returns void language plpgsql security definer set search_path = '' as $$
declare inv public.invoices; l public.invoice_items;
begin
  perform private.require_role(array['finance_admin','super_admin']::public.app_role[]);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required'; end if;
  select * into inv from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'invoice not found' using errcode = 'P0002'; end if;
  if inv.status <> 'draft' then raise exception 'only a draft invoice can be edited'; end if;
  select * into l from public.invoice_items where invoice_id = p_invoice_id and position = p_position for update;
  if not found then raise exception 'line not found' using errcode = 'P0002'; end if;
  if l.unit = 'deposit' then raise exception 'the deposit line cannot be edited'; end if;
  if length(btrim(coalesce(p_description, ''))) = 0 then raise exception 'enter a description'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'quantity must be more than 0'; end if;
  if p_tax_rate is null or p_tax_rate < 0 or p_tax_rate > 100 then raise exception 'tax must be between 0 and 100'; end if;

  insert into public.invoice_line_edits (invoice_id, position, old_values, new_values, reason, edited_by)
  values (p_invoice_id, p_position,
    jsonb_build_object('description', l.description, 'quantity', l.quantity, 'unit_price', l.unit_price, 'tax_rate', l.tax_rate),
    jsonb_build_object('description', btrim(p_description), 'quantity', p_quantity, 'unit_price', p_unit_price, 'tax_rate', p_tax_rate),
    btrim(p_reason), (select auth.uid()));

  update public.invoice_items
     set description = btrim(p_description), quantity = p_quantity, unit_price = p_unit_price,
         tax_rate = p_tax_rate, edited = true
   where id = l.id;
end $$;
revoke all on function public.edit_invoice_line(uuid, int, text, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.edit_invoice_line(uuid, int, text, numeric, numeric, numeric, text) to authenticated;

-- a corrected invoice points at the one it replaces and carries the reason, so the customer can be told what changed
alter table public.invoices add column replaces_invoice_id uuid references public.invoices(id);
alter table public.invoices add column correction_note text;

-- correcting an invoice keeps the "(edited)" marks
create or replace function public.correct_invoice(p_invoice_id uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare old public.invoices; v_new uuid;
begin
  perform private.require_role(array['finance_admin','super_admin']::public.app_role[]);
  if p_reason is null or length(btrim(p_reason)) < 3 then raise exception 'a reason is required'; end if;
  select * into old from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'invoice not found' using errcode = 'P0002'; end if;
  if old.status <> 'issued' then
    raise exception 'only an issued invoice without payments can be corrected';
  end if;
  update public.invoices set status = 'void', void_reason = btrim(p_reason) where id = old.id;
  insert into public.invoices (job_id, request_id, account_id, kind, created_by, replaces_invoice_id, correction_note)
  values (old.job_id, old.request_id, old.account_id, old.kind, (select auth.uid()), old.id, btrim(p_reason))
  returning id into v_new;
  insert into public.invoice_items (invoice_id, position, description, unit, quantity, unit_price, tax_rate, source_type, source_id, edited)
  select v_new, position, description, unit, quantity, unit_price, tax_rate, source_type, source_id, edited
    from public.invoice_items where invoice_id = old.id order by position;
  return v_new;
end $$;
