-- "Correct this invoice": void an issued invoice (with a reason) and open a fresh draft with the same lines.
-- Only an issued invoice with no payments can be corrected; with a payment, cancel the payment record first.
create function public.correct_invoice(p_invoice_id uuid, p_reason text)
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

  insert into public.invoices (job_id, request_id, account_id, kind, created_by)
  values (old.job_id, old.request_id, old.account_id, old.kind, (select auth.uid()))
  returning id into v_new;

  insert into public.invoice_items (invoice_id, position, description, unit, quantity, unit_price, tax_rate, source_type, source_id)
  select v_new, position, description, unit, quantity, unit_price, tax_rate, source_type, source_id
    from public.invoice_items where invoice_id = old.id order by position;
  return v_new;
end $$;
revoke all on function public.correct_invoice(uuid, text) from public, anon;
grant execute on function public.correct_invoice(uuid, text) to authenticated;
