-- Abrir e fechar horários, emendas e vitrine (0019). Rodar somente em banco descartável.
\set ON_ERROR_STOP on
begin;
do $$ begin
 if exists(select 1 from public.time_slots where weekday<=5 and active and extract(minute from start_time)=0 and closed=(extract(hour from start_time) in (7,8,9,10,14,15,16,17,18))) then raise exception 'Grade semanal'; end if;
 if (select count(*) from public.studio_closures where kind='emenda' and blocks and not gives_makeup and starts_on in ('2027-05-28','2027-09-06','2027-10-11','2027-11-01'))<>4 then raise exception 'Emendas'; end if;
 if (select count(*) from public.studio_services where active and not bookable)<>6 then raise exception 'Vitrine'; end if;
 if not exists(select 1 from public.studio_term_draft where body like '%das 7h às 11h e das 14h às 19h%' and body not like '%20h%') then raise exception 'Minuta'; end if;
end $$;
update public.settings set master_email='qa-master@example.invalid' where id=1;
insert into public.clients(id,email,full_name,status) values
('00000000-0000-4000-8000-000000000011','qa-a@example.invalid','QA A','ativo'),('00000000-0000-4000-8000-000000000012','qa-b@example.invalid','QA B','ativo');
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000001','qa-master@example.invalid',now()),('00000000-0000-4000-8000-000000000021','qa-a@example.invalid',now());
insert into public.client_intakes(client_id,status,consent,completed_at) select id,'completed',true,now() from public.clients where email like 'qa-%';
delete from public.studio_closures;
create function pg_temp.act(n text) returns text language sql as $$ select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000'||n,true) $$;
create function pg_temp.fails(q text, e text) returns void language plpgsql as $$
begin
 begin execute q; exception when others then if sqlerrm like e||'%' then return; end if; raise exception 'Esperado %, veio %',e,sqlerrm; end;
 raise exception 'Esperado %, mas passou: %',e,q;
end $$;
set local role authenticated;
do $$
declare seg date := public.sp_now()::date + (15-extract(isodow from public.sp_now())::int);
 a uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000012'; m uuid; n int;
begin
 perform pg_temp.act('21');
 perform pg_temp.fails(format('select public.set_slot_open(%L,%L,true,true)',seg,'08:00'),'ACESSO_NEGADO');
 perform pg_temp.fails(format('select public.book_class(%L,%L)',seg,'12:00'),'HORARIO_FECHADO');
 perform pg_temp.fails(format('select public.toggle_waitlist(%L,%L)',seg,'12:00'),'HORARIO_FECHADO');
 if exists(select 1 from public.availability(seg,seg) where start_time='12:00') then raise exception 'Aluno viu horário fechado'; end if;
 m:=public.book_class(seg,'08:00');
 -- fechar só na data: quem está marcado continua, ninguém mais entra
 perform pg_temp.act('01');
 perform public.set_client_schedule(b,'[{"weekday":1,"time":"08:00"}]',null);
 select count(*) into n from public.bookings where client_id=b and status='agendado';
 perform public.set_slot_open(seg,'08:00',false,false);
 if (select status from public.bookings where id=m)<>'agendado' then raise exception 'Fechar cancelou aula'; end if;
 perform pg_temp.fails(format('select public.book_class(%L,%L,%L)',seg,'08:00',b),'DUPLICADO');
 perform pg_temp.act('21');
 if not exists(select 1 from public.availability(seg,seg) where start_time='08:00' and mine and not open) then raise exception 'Aluno perdeu a própria aula'; end if;
 perform public.reschedule_booking(m,seg,'09:00');
 perform pg_temp.fails(format('select public.reschedule_booking(%L,%L,%L)',m,seg,'08:00'),'HORARIO_FECHADO');
 perform public.reschedule_booking(m,seg+7,'08:00');
 -- fechar toda semana: horário fixo existente continua, novo não entra
 perform pg_temp.act('01');
 perform public.set_slot_open(seg,'08:00',true,false);
 if exists(select 1 from public.slot_overrides) then raise exception 'Sobrou exceção'; end if;
 perform public.set_slot_open(seg,'08:00',false,true);
 if (select count(*) from public.bookings where client_id=b and status='agendado')<>n then raise exception 'Fechamento semanal'; end if;
 perform public.set_client_schedule(b,'[{"weekday":1,"time":"08:00"},{"weekday":2,"time":"08:00"}]',null);
 perform pg_temp.fails(format('select public.set_client_schedule(%L,%L,null)',a,'[{"weekday":1,"time":"08:00"}]'),'HORARIO_FECHADO');
 -- abrir só uma data de um horário fechado
 perform public.set_slot_open(seg+1,'12:00',true,false);
 perform public.book_class(seg+1,'12:00',a);
 perform pg_temp.fails(format('select public.book_class(%L,%L,%L)',seg+8,'12:00',a),'HORARIO_FECHADO');
 perform public.set_slot_open(seg+1,'12:00',true,true);
 perform public.book_class(seg+8,'12:00',a);
end $$;
rollback;
\echo Horários, emendas e vitrine: testes aprovados
