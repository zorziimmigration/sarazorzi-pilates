-- In-app notices are separate from external push delivery.
begin;
create function public.my_booking_notices()
returns table(id uuid,kind text,class_date date,start_time time,due_at timestamptz)
language sql volatile security definer set search_path=public as $$
  with cutoff as materialized (select clock_timestamp() as current_time_at)
  select j.id,j.kind,b.class_date,b.start_time,j.due_at
  from public.booking_notification_jobs j
  join public.bookings b on b.id=j.booking_id
  cross join cutoff
  where b.client_id=public.my_client_id()
    and j.status in ('pending','processing','sent','failed')
    and j.due_at<=cutoff.current_time_at
    and j.due_at>=cutoff.current_time_at-interval '30 days'
    and (
      (j.kind='canceled' and b.status in ('cancelado','cancelado_tarde'))
      or (j.kind in ('confirmed','rescheduled') and b.status in ('agendado','confirmado'))
      or (j.kind in ('reminder_24h','reminder_1h') and b.status in ('agendado','confirmado')
          and (b.class_date+b.start_time) at time zone 'America/Sao_Paulo'>cutoff.current_time_at)
    )
  order by j.due_at desc,j.id desc
  limit 20;
$$;
revoke execute on function public.my_booking_notices() from public,anon;
grant execute on function public.my_booking_notices() to authenticated;
commit;
