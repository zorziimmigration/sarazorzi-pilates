-- Exercícios para casa. Rodar somente em banco descartável, depois das migrações.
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
delete from public.staff_alerts;
create function pg_temp.act(n text) returns text language sql as $$ select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000'||n,true) $$;
create function pg_temp.fails(q text, e text) returns void language plpgsql as $$
begin
 begin execute q; exception when others then
  if sqlerrm like e||'%' then return; end if; raise exception 'Esperado %, veio %',e,sqlerrm; end;
 raise exception 'Esperado %, mas passou: %',e,q;
end $$;
set local role authenticated;
do $$
declare
 a uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000012';
 v text:='00000000-0000-4000-8000-0000000000aa.mp4'; p text:='00000000-0000-4000-8000-0000000000ab.jpg'; v2 text:='00000000-0000-4000-8000-0000000000bb.mp4';
 e1 uuid; e2 uuid; i1 uuid; i2 uuid; r jsonb;
begin
 -- a administração cria a biblioteca e monta o plano
 perform pg_temp.act('01');
 insert into storage.objects(bucket_id,name) values('exercicios',v),('exercicios',p),('exercicios',v2);
 insert into public.exercises(title,video_path,poster_path) values('QA um',v,p) returning id into e1;
 insert into public.exercises(title,video_path) values('QA dois',v2) returning id into e2;
 i1:=public.assign_exercise(a,e1,3,10,null,3,' ');
 i2:=public.assign_exercise(a,e2,null,null,30,7,'recado');
 perform pg_temp.fails(format('select public.assign_exercise(%L,%L,1,1,1,8,null)',a,e1),'new row');
 update public.client_exercises set active=false where id=i2;
 perform pg_temp.fails(format('delete from public.exercises where id=%L',e1),'update or delete');
 -- o aluno vê só o plano dele e só os arquivos dele
 perform pg_temp.act('21');
 r:=public.my_home_exercises();
 if jsonb_array_length(r)<>1 or r->0->>'title'<>'QA um' or (r->0->>'today')::boolean or r->0->>'note' is not null then raise exception 'Plano do aluno: %',r; end if;
 if (select array_agg(name order by name) from storage.objects where bucket_id='exercicios') is distinct from array[v,p] then raise exception 'Arquivos do aluno'; end if;
 if exists(select 1 from public.exercises) or exists(select 1 from public.client_exercises) or exists(select 1 from public.exercise_logs) then raise exception 'Tabelas abertas ao aluno'; end if;
 perform pg_temp.fails('insert into storage.objects(bucket_id,name) values(''exercicios'',''00000000-0000-4000-8000-0000000000cc.mp4'')','new row violates');
 perform pg_temp.fails(format('select public.assign_exercise(%L,%L,1,1,1,1,null)',a,e1),'ACESSO_NEGADO');
 perform pg_temp.fails(format('select public.log_exercise(%L,true)',i2),'ACESSO_NEGADO');
 perform pg_temp.fails(format('select public.log_exercise(%L,true,''x'')',i1),'DADOS_INVALIDOS');
 -- marcar, contar como foi e desmarcar
 perform public.log_exercise(i1,true);
 perform public.log_exercise(i1,true,'dor'); perform public.log_exercise(i1,true,'bem'); perform public.log_exercise(i1,true,'dor');
 r:=public.my_home_exercises()->0;
 if not (r->>'today')::boolean or (r->>'week')::int<>1 or r->>'felt'<>'dor' then raise exception 'Registro: %',r; end if;
 perform public.log_exercise(i1,false);
 if (public.my_home_exercises()->0->>'week')::int<>0 then raise exception 'Desmarcar'; end if;
 -- outro aluno não vê nem marca
 perform pg_temp.act('22');
 if public.my_home_exercises()<>'[]'::jsonb or exists(select 1 from storage.objects where bucket_id='exercicios') then raise exception 'Vazou para outro aluno'; end if;
 perform pg_temp.fails(format('select public.log_exercise(%L,true)',i1),'ACESSO_NEGADO');
 -- um aviso de dor para a Sara
 perform pg_temp.act('01');
 if (select count(*) from public.staff_alerts where kind='exercise' and client_id=a and body='QA um')<>1 then raise exception 'Aviso de dor'; end if;
 -- retirado do plano ou sem acesso ao app: o vídeo some
 update public.client_exercises set active=false where id=i1;
 perform pg_temp.act('21');
 if exists(select 1 from storage.objects where bucket_id='exercicios') then raise exception 'Vídeo retirado ainda visível'; end if;
 perform pg_temp.act('01');
 if public.assign_exercise(a,e1,1,1,1,1,null)<>i1 then raise exception 'Devolver ao plano'; end if;
 update public.clients set access_enabled=false where id=a;
 perform pg_temp.act('21');
 if public.my_home_exercises()<>'[]'::jsonb or exists(select 1 from storage.objects where bucket_id='exercicios') then raise exception 'Acesso bloqueado ainda vê'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.app_notices where kind='exercicios')<>1 then raise exception 'Avisos agrupados'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.act('99');
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='exercicios') then raise exception 'Vídeo público'; end if;
end $$;
rollback;
\echo Exercícios para casa: testes aprovados
