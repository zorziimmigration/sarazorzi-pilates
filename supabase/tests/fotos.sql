-- Foto do aluno. Rodar somente em banco descartável, depois das migrações.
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
set local role authenticated;
do $$
declare
 a uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000012';
 pa text:=a||'/00000000-0000-4000-8000-0000000000aa.jpg'; pb text:=b||'/00000000-0000-4000-8000-0000000000bb.jpg';
begin
 -- o aluno guarda a própria foto
 perform pg_temp.act('21');
 insert into storage.objects(bucket_id,name) values('fotos',pa);
 if public.set_client_photo(a,pa) is not null or (select photo_path from public.student_profile)<>pa then raise exception 'Foto própria'; end if;
 perform pg_temp.fails(format('insert into storage.objects(bucket_id,name) values(''fotos'',%L)',pb),'new row violates');
 perform pg_temp.fails(format('select public.set_client_photo(%L,%L)',b,pb),'ACESSO_NEGADO');
 perform pg_temp.fails(format('select public.set_client_photo(%L,%L)',a,pb),'DADOS_INVALIDOS');
 perform pg_temp.fails('select public.set_client_photo(null,null)','ACESSO_NEGADO');
 -- outro aluno não vê
 perform pg_temp.act('22');
 if exists(select 1 from storage.objects where bucket_id='fotos') then raise exception 'Foto de outro aluno visível'; end if;
 -- a administração vê e troca
 perform pg_temp.act('01');
 if not exists(select 1 from storage.objects where bucket_id='fotos' and name=pa) then raise exception 'Administração sem acesso'; end if;
 insert into storage.objects(bucket_id,name) values('fotos',pb);
 perform public.set_client_photo(b,pb);
 if public.set_client_photo(a,null) is distinct from pa then raise exception 'Foto anterior'; end if;
 -- sem acesso ao app, o aluno perde a foto de vista
 update public.clients set access_enabled=false where id=b;
 perform pg_temp.act('22');
 if exists(select 1 from storage.objects where bucket_id='fotos') then raise exception 'Acesso bloqueado ainda vê a foto'; end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='fotos') then raise exception 'Foto pública'; end if;
end $$;
rollback;
\echo Foto do aluno: testes aprovados
