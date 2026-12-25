-- "Como você está hoje?". Rodar somente em banco descartável, depois das migrações.
\set ON_ERROR_STOP on
begin;
update public.settings set master_email='qa-master@example.invalid' where id=1;
insert into public.clients(id,email,full_name,status) values
('00000000-0000-4000-8000-000000000011','qa-a@example.invalid','QA A','ativo'),
('00000000-0000-4000-8000-000000000012','qa-b@example.invalid','QA B','ativo');
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000001','qa-master@example.invalid',now()),
('00000000-0000-4000-8000-000000000021','qa-a@example.invalid',now()),
('00000000-0000-4000-8000-000000000022','qa-b@example.invalid',now());
create function pg_temp.act(n text) returns text language sql as $$ select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000'||n,true) $$;
create function pg_temp.fails(q text, e text) returns void language plpgsql as $$
begin
 begin execute q; exception when others then
  if sqlerrm like e||'%' then return; end if; raise exception 'Esperado %, veio %',e,sqlerrm; end;
 raise exception 'Esperado %, mas passou: %',e,q;
end $$;
-- aulas gravadas direto, para o teste não depender da grade nem da hora em que roda
set local session_replication_role=replica;
insert into public.bookings(id,client_id,class_date,start_time,status) values
('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-000000000011',public.sp_now()::date,'23:59:59','agendado'),
('00000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-000000000011',public.sp_now()::date+1,'08:00','agendado'),
('00000000-0000-4000-8000-0000000000a3','00000000-0000-4000-8000-000000000011',public.sp_now()::date,'00:00','agendado'),
('00000000-0000-4000-8000-0000000000a4','00000000-0000-4000-8000-000000000011',public.sp_now()::date,'23:59:58','cancelado'),
('00000000-0000-4000-8000-0000000000b1','00000000-0000-4000-8000-000000000012',public.sp_now()::date,'23:59:59','agendado');
insert into public.push_config(public_key,private_jwk,secret,app_url) values('k','{}',repeat('s',40),'https://example.invalid');
insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values
('00000000-0000-4000-8000-0000000000a1','reminder_2h',now(),now()),('00000000-0000-4000-8000-0000000000b1','reminder_2h',now(),now());
set local session_replication_role=origin;
set local role authenticated;
do $$
declare a1 uuid:='00000000-0000-4000-8000-0000000000a1'; b1 uuid:='00000000-0000-4000-8000-0000000000b1'; n int;
begin
 perform pg_temp.act('21');
 perform public.save_checkin(a1,3,'mal','baixa','  pescoço travado ');
 if (select (pain,sleep,energy,note)::text from public.class_checkins)<>'(3,mal,baixa,"pescoço travado")' then raise exception 'Resposta não gravada'; end if;
 -- só a própria aula, de hoje, ainda não iniciada e não cancelada
 perform pg_temp.fails(format('select public.save_checkin(%L,1,''bem'',''alta'')',b1),'ACESSO_NEGADO');
 perform pg_temp.fails('select public.save_checkin(''00000000-0000-4000-8000-0000000000a2'',1,''bem'',''alta'')','CHECKIN_FECHADO');
 perform pg_temp.fails('select public.save_checkin(''00000000-0000-4000-8000-0000000000a3'',1,''bem'',''alta'')','CHECKIN_FECHADO');
 perform pg_temp.fails('select public.save_checkin(''00000000-0000-4000-8000-0000000000a4'',1,''bem'',''alta'')','CHECKIN_FECHADO');
 perform pg_temp.fails(format('select public.save_checkin(%L,11,''bem'',''alta'')',a1),'DADOS_INVALIDOS');
 perform pg_temp.fails(format('select public.save_checkin(%L,1,''otimo'',''alta'')',a1),'DADOS_INVALIDOS');
 perform pg_temp.fails(format('select public.save_checkin(%L,1,''bem'',null)',a1),'DADOS_INVALIDOS');
 perform pg_temp.fails('update public.class_checkins set pain=0','permission denied');
 perform pg_temp.fails('delete from public.class_checkins','permission denied');
 -- corrigir troca a resposta; dor forte avisa a Sara uma vez só
 perform public.save_checkin(a1,8,'mal','baixa'); perform public.save_checkin(a1,2,'bem','alta'); perform public.save_checkin(a1,9,'mal','baixa');
 select count(*) into n from public.class_checkins; if n<>1 then raise exception 'Resposta duplicada'; end if;
 -- outro aluno não vê
 perform pg_temp.act('22');
 if exists(select 1 from public.class_checkins) then raise exception 'Resposta de outro aluno visível'; end if;
 -- a administração vê
 perform pg_temp.act('01');
 if (select pain from public.class_checkins)<>9 then raise exception 'Administração sem acesso'; end if;
end $$;
reset role;
do $$ declare i jsonb; begin
 if (select count(*) from public.app_notices where dedupe like 'checkin:%' and client_id is null)<>1 then raise exception 'Aviso de dor forte'; end if;
 if exists(select 1 from public.app_notices where dedupe like 'checkin:%' and title||body ~* '\mdor\M|sono|dormi') then raise exception 'Dado de saúde no aviso'; end if;
 -- o lembrete de 2 horas convida só quem ainda não respondeu
 i:=public.claim_push(repeat('s',40))->'items';
 if (select count(*) from jsonb_array_elements(i) x where x->>'id' like 'j:%' and x->>'url'='/aluno#hoje' and x->>'body' like '%como você está hoje.')<>1
  or (select count(*) from jsonb_array_elements(i) x where x->>'id' like 'j:%' and x->>'url'='/aluno/agendar')<>1 then raise exception 'Lembrete: %',i; end if;
end $$;
set local role anon;
select pg_temp.fails('select * from public.class_checkins','permission denied');
select pg_temp.fails('select public.save_checkin(null,1,''bem'',''alta'')','permission denied');
rollback;
\echo Como você está hoje: testes aprovados
