-- Disposable database only. Run after migrations 0001–0007.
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
-- Alunos de teste com a mini anamnese concluída (0012 bloqueia agendamento sem ela).
insert into public.client_intakes(client_id,status,consent,completed_at)
select id,'completed',true,now() from public.clients where email like 'qa-%@example.invalid';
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
-- Finance acceptance checks in the same disposable transaction.
do $$
declare
 today date := (now() at time zone 'America/Sao_Paulo')::date;
 m date := date_trunc('month',today)::date;
 client uuid := '00000000-0000-4000-8000-000000000012';
 fee uuid; expense uuid; dep uuid; totals jsonb;
begin
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 update public.clients set status='ativo',monthly_fee_cents=35000,due_day=31,joined_on=m where id=client;
 if public.finance_generate_month() <> 1 then raise exception 'Expected one monthly fee'; end if;
 if public.finance_generate_month() <> 0 then raise exception 'Monthly generation duplicated'; end if;
 select id into strict fee from public.finance_entries where client_id=client and competence=m and category_code='monthly_fee';
 if not exists(select 1 from public.finance_entries where id=fee and due_on=(m+interval '1 month - 1 day')::date and amount_cents=35000) then raise exception 'Monthly fee amount or due date incorrect'; end if;
 update public.clients set monthly_fee_cents=40000 where id=client;
 if public.finance_generate_month() <> 0 or not exists(select 1 from public.finance_entries where id=fee and amount_cents=35000) then raise exception 'Historical fee was modified'; end if;
 perform public.finance_settle(fee,10000,today,'pix');
 perform public.finance_settle(fee,25000,today,'pix');
 begin
  perform public.finance_settle(fee,1,today,'pix');
  raise exception 'Expected VALOR_INVALIDO';
 exception when others then if sqlerrm <> 'VALOR_INVALIDO' then raise; end if; end;
 expense := public.finance_add_entry('rent','QA rent',m,today,10000);
 begin
  perform public.finance_settle(expense,10000,today+1,'pix');
  raise exception 'Expected DATA_FUTURA';
 exception when others then if sqlerrm <> 'DATA_FUTURA' then raise; end if; end;
 perform public.finance_settle(expense,10000,today,'pix');
 dep := public.finance_add_entry('depreciation','QA depreciation',m,today,5000);
 begin
  perform public.finance_settle(dep,5000,today,'pix');
  raise exception 'Expected SEM_MOVIMENTO_CAIXA';
 exception when others then if sqlerrm <> 'SEM_MOVIMENTO_CAIXA' then raise; end if; end;
 totals := public.finance_summary(m);
 if (totals->>'gross')::bigint is distinct from 35000
 or (totals->>'operating_expense')::bigint is distinct from 10000
 or (totals->>'depreciation')::bigint is distinct from 5000
 or (totals->>'fee_received')::bigint is distinct from 35000
 or (totals->>'cash_in')::bigint is distinct from 35000
 or (totals->>'cash_out')::bigint is distinct from 10000
 or (totals->>'entry_count')::bigint is distinct from 3 then raise exception 'Finance summary mismatch: %',totals; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000022',true);
 if exists(select 1 from public.finance_entries) or exists(select 1 from public.finance_settlements) then raise exception 'Student can read financial records'; end if;
 begin
  perform public.finance_summary(m);
  raise exception 'Expected ACESSO_NEGADO';
 exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
 begin
  perform public.finance_generate_month();
  raise exception 'Expected ACESSO_NEGADO';
 exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
end $$;
-- Verify three-level access, owner-only controls and revocation with existing session.
reset role;
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000031','qa-admin@example.invalid',now());
set local role authenticated;
do $$
declare
 d date := (now() at time zone 'America/Sao_Paulo')::date + (15-extract(isodow from now() at time zone 'America/Sao_Paulo')::int);
 n integer;
begin
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 perform public.set_studio_admin('qa-admin@example.invalid');
 if not public.is_master() then raise exception 'Owner lost access'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000031',true);
 if public.is_master() or not public.is_studio_admin() or not public.is_studio_operator() then raise exception 'Admin role incorrect'; end if;
 if not exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then raise exception 'Admin cannot see own role'; end if;
 if not exists(select 1 from public.clients) then raise exception 'Admin cannot manage clients'; end if;
 perform public.finance_summary(d);
 perform public.book_class(d,'09:00','00000000-0000-4000-8000-000000000015','admin-book');
 begin
  perform public.set_studio_admin('other@example.invalid');
  raise exception 'Expected ACESSO_NEGADO';
 exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
 update public.settings set master_email='other@example.invalid' where id=1;
 get diagnostics n = row_count;
 if n <> 0 then raise exception 'Admin changed owner identity'; end if;
 if exists(select 1 from public.audit_logs) then raise exception 'Admin can read owner-only audit logs'; end if;
 if has_table_privilege('authenticated','public.user_roles','update') then raise exception 'Role updates granted directly'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000022',true);
 if public.is_studio_operator() then raise exception 'Student became operator'; end if;
 begin
  perform public.set_studio_admin('qa-b@example.invalid');
  raise exception 'Expected ACESSO_NEGADO';
 exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 perform public.set_studio_admin(null);
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000031',true);
 if public.is_studio_operator() or exists(select 1 from public.user_roles) or exists(select 1 from public.clients) then raise exception 'Revoked admin retained access'; end if;
 begin
  perform public.finance_summary(d);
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
