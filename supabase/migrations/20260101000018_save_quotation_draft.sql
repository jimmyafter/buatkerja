-- ============================================================================
-- 018 Save a quotation draft in one step
-- Replaces the header fields and all lines of a DRAFT version atomically, so a failed save never leaves a
-- half-written quotation. Totals are still calculated by the database triggers.
-- ============================================================================

create function public.save_quotation_draft(
  p_version_id uuid, p_valid_until date, p_scope text, p_terms text, p_items jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare v public.quotation_versions;
begin
  perform private.require_role(array['ops_admin','super_admin']::public.app_role[]);
  select * into v from public.quotation_versions where id = p_version_id for update;
  if not found then raise exception 'quotation version not found' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then
    raise exception 'only a draft can be edited; create a new version instead';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'add at least one line';
  end if;

  update public.quotation_versions
     set valid_until = p_valid_until, scope_summary = coalesce(p_scope, ''), terms = coalesce(p_terms, '')
   where id = v.id;

  delete from public.quotation_items where version_id = v.id;
  insert into public.quotation_items (version_id, position, description, unit, quantity, unit_price, tax_rate)
  select v.id, t.ord::int, btrim(t.item ->> 'description'), coalesce(nullif(btrim(t.item ->> 'unit'), ''), 'unit'),
         (t.item ->> 'quantity')::numeric, (t.item ->> 'unit_price')::numeric, coalesce((t.item ->> 'tax_rate')::numeric, 0)
    from jsonb_array_elements(p_items) with ordinality as t(item, ord);
end $$;

grant execute on function public.save_quotation_draft(uuid, date, text, text, jsonb) to authenticated;
