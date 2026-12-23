-- ============================================================================
-- 035 Schedule: every minute call the send-notifications Edge Function;
-- daily invoice reminders. Only where pg_cron / pg_net exist (Supabase).
-- The shared secret lives in Vault and is checked by the Edge Function
-- (never in the web app, never in chat); the function checks it via check_cron_secret().
-- ============================================================================
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net')
     and exists (select 1 from pg_namespace where nspname = 'vault') then
    create extension if not exists pg_net;
    create extension if not exists pg_cron;
    if not exists (select 1 from vault.secrets where name = 'notify_cron_secret') then
      perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'notify_cron_secret');
    end if;
    execute $f$
      create or replace function public.check_cron_secret(p_secret text) returns boolean
      language sql stable security definer set search_path = '' as
      'select exists (select 1 from vault.decrypted_secrets where name = ''notify_cron_secret'' and decrypted_secret = p_secret)'
    $f$;
    revoke all on function public.check_cron_secret(text) from public, anon, authenticated;
    grant execute on function public.check_cron_secret(text) to service_role;
    perform cron.schedule('send-notifications', '* * * * *', $job$
      select net.http_post(
        url := 'https://kdhohrfcasmkoukijcdf.supabase.co/functions/v1/send-notifications',
        headers := jsonb_build_object('Content-Type', 'application/json',
          'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notify_cron_secret')),
        body := '{}'::jsonb, timeout_milliseconds := 20000);
    $job$);
    perform cron.schedule('invoice-reminders', '0 1 * * *', 'select private.send_invoice_reminders()');
  end if;
end $$;
