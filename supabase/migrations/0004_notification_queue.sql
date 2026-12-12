-- Base para lembretes de aulas. Nenhum envio externo é habilitado por esta migração.
begin;
create table public.booking_notification_jobs (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.bookings(id) on delete cascade,
 kind text not null check(kind in ('confirmed','reminder_24h','reminder_1h','rescheduled','canceled')),
 due_at timestamptz not null,
 event_at timestamptz not null,
 status text not null default 'pending' check(status in ('pending','processing','sent','canceled','failed')),
 attempts int not null default 0 check(attempts>=0),
 created_at timestamptz not null default now(),
 unique(booking_id,kind,event_at)
);
create index booking_notifications_pending on public.booking_notification_jobs(due_at) where status='pending';
alter table public.booking_notification_jobs enable row level security;
revoke all on public.booking_notification_jobs from public,anon,authenticated;
grant select,update on public.booking_notification_jobs to service_role;
-- Use non-sensitive generic copy; a future dispatcher must recheck booking and access before sending.
create function public.queue_booking_notification() returns trigger
language plpgsql security definer set search_path=public as $$
declare starts timestamptz; event_time timestamptz := clock_timestamp();
begin
 starts := (new.class_date+new.start_time) at time zone 'America/Sao_Paulo';
 if tg_op='UPDATE' then
   if new.status in ('cancelado','cancelado_tarde') and old.status not in ('cancelado','cancelado_tarde') then
     update public.booking_notification_jobs set status='canceled' where booking_id=new.id and status in ('pending','processing');
     insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values(new.id,'canceled',event_time,event_time);
     return new;
   end if;
   if new.status not in ('agendado','confirmado') then
     update public.booking_notification_jobs set status='canceled' where booking_id=new.id and status in ('pending','processing');
     return new;
   end if;
   if new.class_date=old.class_date and new.start_time=old.start_time then return new; end if;
   update public.booking_notification_jobs set status='canceled' where booking_id=new.id and status in ('pending','processing');
 elsif new.status not in ('agendado','confirmado') then return new;
 end if;
 if starts<=event_time then return new; end if;
 insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at)
 values(new.id,case when tg_op='INSERT' then 'confirmed' else 'rescheduled' end,event_time,event_time);
 if starts-interval '24 hours'>event_time then
   insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values(new.id,'reminder_24h',starts-interval '24 hours',event_time);
 end if;
 if starts-interval '1 hour'>event_time then
   insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values(new.id,'reminder_1h',starts-interval '1 hour',event_time);
 end if;
 return new;
end $$;
revoke execute on function public.queue_booking_notification() from public,anon,authenticated;
create trigger booking_notification_queue after insert or update of status,class_date,start_time on public.bookings
for each row execute function public.queue_booking_notification();
commit;
