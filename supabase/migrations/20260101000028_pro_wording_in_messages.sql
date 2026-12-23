-- Rename "worker" to "Pro" in the error messages people can see. Only text inside `raise exception '...'` changes;
-- table, column and role names are untouched. Re-creates each affected function from its own definition.
do $$
declare r record; d text; prev text; n int;
begin
  for r in
    select p.oid, pg_get_functiondef(p.oid) as def
      from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname in ('public', 'private')
       and p.prokind = 'f'
       and pg_get_functiondef(p.oid) ~* 'raise exception ''[^'']*\mworkers?\M'
  loop
    d := replace(r.def, 'with role worker', 'with role @@ROLE@@');
    n := 0;
    loop
      prev := d;
      d := regexp_replace(d, '(raise exception ''[^'']*)\mworkers\M', '\1Pros', 'i');
      d := regexp_replace(d, '(raise exception ''[^'']*)\mworker\M', '\1Pro', 'i');
      n := n + 1;
      exit when d = prev or n > 30;
    end loop;
    d := replace(d, '@@ROLE@@', 'worker');
    execute d;
  end loop;
end $$;
