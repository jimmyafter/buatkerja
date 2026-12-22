-- ============================================================================
-- 019 Booking times for the people on the job
-- A worker or supervisor on a job needs to see when it is scheduled, but the bookings table was only readable by
-- the customer and the back office. They can now read the booking of a job they are assigned to or supervise.
-- ============================================================================

create policy bookings_job_party_select on public.bookings for select to authenticated
  using (exists (
    select 1 from public.jobs j
     where j.booking_id = bookings.id
       and ((select private.is_assigned_to_job(j.id)) or (select private.is_job_supervisor(j.id)))
  ));
