-- Disposable database only. Run after migrations 0001–0006.
\set ON_ERROR_STOP on
begin;
update public.settings set master_email='qa-master@example.invalid', min_advance_minutes=0,max_days_ahead=30 where id=1;
insert into public.clients(id,email,full_name) values
('00000000-0000-4000-8000-000000000011','qa-a@example.invalid','QA A'),
('00000000-0000-4000-8000-000000000012','qa-b@example.invalid','QA B'),
('00000000-0000-4000-8000-000000000013','qa-c@example.invalid','QA C'),
('00000000-0000-4000-8000-000000000014','qa-d@example.invalid','QA D'),
('00000000-0000-4000-8000-000000000015','qa-e@example.invalid','QA E');
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000001','qa-master@example.invalid',now()),
('00000000-0000-4000-8000-000000000021','qa-a@example.invalid',now()),
('00000000-0000-4000-8000-000000000022','qa-b@example.invalid',now()),
('00000000-0000-4000-8000-000000000023','qa-c@example.invalid',now()),
('00000000-0000-4000-8000-000000000024','qa-d@example.invalid',now()),
('00000000-0000-4000-8000-000000000025','qa-e@example.invalid',now());
set local role authenticated;
do $$
declare d date := (now() at time zone 'America/Sao_Paulo')::date + (15-extract(isodow from now() at time zone 'America/Sao_Paulo')::int);
a uuid; b uuid; got uuid; i integer; target uuid;
begin
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 if not public.is_master() then raise exception 'Master not linked'; end if;
 for i in 1..4 loop
   target := ('00000000-0000-4000-8000-00000000001'||i)::uuid;
   got := public.book_class(d,'08:00',target,'qa-'||i);
   if i=1 then a:=got; elsif i=2 then b:=got; end if;
 end loop;
 begin
  perform public.book_class(d,'08:00','00000000-0000-4000-8000-000000000015','qa-5');
  raise exception 'Expected LOTADO';
 exception when others then if sqlerrm <> 'LOTADO' then raise; end if; end;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000021',true);
 if public.is_master() or public.my_client_id() is distinct from '00000000-0000-4000-8000-000000000011'::uuid then raise exception 'Student linkage failed'; end if;
 if exists(select 1 from public.clients) or exists(select 1 from public.settings) or exists(select 1 from public.finance_entries) or exists(select 1 from public.finance_categories) then raise exception 'Private data visible'; end if;
 if exists(select 1 from public.bookings where id=b) then raise exception 'Other booking visible'; end if;
 if (select count(*) from public.my_booking_notices()) <> 1 or not exists(select 1 from public.my_booking_notices() where kind='confirmed') then raise exception 'Expected exactly own confirmation'; end if;
 if has_table_privilege('authenticated','public.booking_notification_jobs','select') then raise exception 'Notification queue exposed'; end if;
 if public.book_class(d,'08:00',null,'qa-1') is distinct from a then raise exception 'Idempotency failed'; end if;
 begin
  perform public.cancel_booking(b);
  raise exception 'Expected ACESSO_NEGADO';
 exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
 perform public.cancel_booking(a);
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 begin
  perform public.set_attendance(a,'confirmado');
  raise exception 'Expected canceled booking rejection';
 exception when others then if sqlerrm <> 'RESERVA_CANCELADA_OU_INEXISTENTE' then raise; end if; end;
 update public.clients set access_enabled=false where id='00000000-0000-4000-8000-000000000011';
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000021',true);
 if public.my_client_id() is not null or exists(select 1 from public.bookings) or exists(select 1 from public.student_profile) then raise exception 'Disabled student retained access'; end if;
 if exists(select 1 from public.my_booking_notices()) then raise exception 'Disabled student retained notices'; end if;
end $$;
do $$
declare d date := (now() at time zone 'America/Sao_Paulo')::date + (22-extract(isodow from now() at time zone 'America/Sao_Paulo')::int);
 student_b uuid := '00000000-0000-4000-8000-000000000012';
 student_c uuid := '00000000-0000-4000-8000-000000000013';
 series uuid := '00000000-0000-4000-8000-000000000099';
 ids uuid[];
begin
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 ids := public.book_weekly_series(student_b,d,'08:00',2,series);
 if cardinality(ids) <> 2 then raise exception 'Weekly booking count incorrect'; end if;
 if public.book_weekly_series(student_b,d,'08:00',2,series) is distinct from ids then raise exception 'Weekly retry failed'; end if;
 perform public.book_class(d+7,'08:00',student_c,'weekly-test-conflict');
 begin
  perform public.book_weekly_series(student_c,d,'08:00',2,'00000000-0000-4000-8000-000000000098');
  raise exception 'Expected DUPLICADO';
 exception when others then if sqlerrm <> 'DUPLICADO' then raise; end if; end;
 if exists(select 1 from public.bookings where client_id=student_c and class_date=d and start_time='08:00') then raise exception 'Partial series survived conflict'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000022',true);
 begin
  perform public.book_weekly_series(student_b,d,'08:00',2,series);
  raise exception 'Expected ACESSO_NEGADO';
 exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
end $$;
reset role;
do $$
begin
 if exists(select 1 from public.booking_notification_jobs j join public.bookings b on b.id=j.booking_id where b.client_id='00000000-0000-4000-8000-000000000011' and j.status='pending' and j.kind in ('confirmed','reminder_24h','reminder_1h')) then raise exception 'Canceled class still has active reminders'; end if;
 if not exists(select 1 from public.booking_notification_jobs j join public.bookings b on b.id=j.booking_id where b.client_id='00000000-0000-4000-8000-000000000011' and j.kind='canceled' and j.status='pending') then raise exception 'Cancellation notification missing'; end if;
 if (select count(*) from public.booking_notification_jobs j join public.bookings b on b.id=j.booking_id where b.client_id='00000000-0000-4000-8000-000000000012' and b.idempotency_key='qa-2' and j.status='pending' and j.kind in ('confirmed','reminder_24h','reminder_1h')) <> 3 then raise exception 'Expected three notifications'; end if;
end $$;
rollback;
\echo Security smoke tests passed
