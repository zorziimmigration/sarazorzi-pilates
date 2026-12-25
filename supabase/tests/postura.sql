-- Fotos de postura e relatórios. Rodar somente em banco descartável, depois das migrações.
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
create function pg_temp.sees(p text) returns boolean language sql as $$ select exists(select 1 from storage.objects where bucket_id='postura' and name=p) $$;
set local role authenticated;
do $$
declare
 a uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000012'; d date:=public.sp_now()::date;
 pa text:=a||'/00000000-0000-4000-8000-0000000000aa.jpg'; pa2 text:=a||'/00000000-0000-4000-8000-0000000000ab.jpg'; pb text:=b||'/00000000-0000-4000-8000-0000000000bb.jpg';
 sig text:='M 10 10 L 20 20 L 30 10 L 40 20'; pid uuid; r uuid;
begin
 -- sem autorização, nada é enviado
 perform pg_temp.act('01');
 perform pg_temp.fails(format('insert into storage.objects(bucket_id,name) values(''postura'',%L)',pa),'new row violates');
 perform pg_temp.fails(format('select public.save_posture_photo(%L,%L,''frente'',%L)',a,d,pa),'SEM_AUTORIZACAO');
 perform pg_temp.fails('select public.sign_posture_consent(''QA Master'',false,'''||sig||''')','ACESSO_NEGADO');
 perform public.request_posture_consent(a);
 perform pg_temp.fails(format('select public.request_posture_consent(%L)',a),'LEMBRETE_RECENTE');

 -- o aluno assina
 perform pg_temp.act('21');
 perform pg_temp.fails('select public.sign_posture_consent(''QA A completo'',false,'''')','ASSINATURA_INCOMPLETA');
 perform public.sign_posture_consent('QA A completo',false,sig);
 perform public.sign_posture_consent('Outra pessoa',false,sig);
 if (select count(*) from public.posture_consents)<>1 or (select statement from public.posture_consents)<>public.posture_consent_text() then raise exception 'Autorização'; end if;
 perform pg_temp.fails('insert into public.posture_consents(client_id,statement,signer_name,signature,document_hash) values('''||a||''',''x'',''QA A completo'','''||sig||''',''x'')','permission denied');
 perform pg_temp.fails(format('insert into storage.objects(bucket_id,name) values(''postura'',%L)',pa),'new row violates');
 perform pg_temp.fails(format('select public.save_posture_photo(%L,%L,''frente'',%L)',a,d,pa),'ACESSO_NEGADO');

 -- a administração envia; o aluno só vê depois de compartilhado
 perform pg_temp.act('01');
 insert into storage.objects(bucket_id,name) values('postura',pa);
 perform pg_temp.fails(format('insert into storage.objects(bucket_id,name) values(''postura'',%L)',pb),'new row violates');
 if public.save_posture_photo(a,d,'frente',pa) is not null then raise exception 'Foto anterior inexistente'; end if;
 perform pg_temp.fails(format('select public.save_posture_photo(%L,%L,''frente'',%L)',a,d,pb),'DADOS_INVALIDOS');
 perform pg_temp.fails(format('select public.save_posture_photo(%L,%L,''cima'',%L)',a,d,pa),'DADOS_INVALIDOS');
 perform pg_temp.fails(format('select public.save_posture_photo(%L,%L,''frente'',%L)',a,d+1,pa),'DADOS_INVALIDOS');
 select id into pid from public.posture_photos;
 perform public.set_posture_lines(pid,'{"prumo":48.26,"ombros":20,"quadril":51,"joelhos":74,"x":1}');
 if (select lines from public.posture_photos)<>'{"prumo":48.3,"ombros":20,"quadril":51,"joelhos":74}' then raise exception 'Linhas'; end if;
 perform pg_temp.fails(format('select public.set_posture_lines(%L,''{"prumo":101,"ombros":20,"quadril":51,"joelhos":74}'')',pid),'DADOS_INVALIDOS');
 perform pg_temp.fails(format('select public.set_posture_lines(%L,''{"prumo":10}'')',pid),'DADOS_INVALIDOS');
 perform pg_temp.act('21');
 if pg_temp.sees(pa) or exists(select 1 from public.posture_photos) then raise exception 'Foto não compartilhada visível'; end if;
 perform pg_temp.fails(format('select public.share_posture(%L,%L,true)',a,d),'ACESSO_NEGADO');
 perform pg_temp.fails(format('select public.delete_posture_photo(%L)',pid),'ACESSO_NEGADO');
 perform pg_temp.act('01'); perform public.share_posture(a,d,true);
 perform pg_temp.act('21');
 if not pg_temp.sees(pa) or not exists(select 1 from public.posture_photos) then raise exception 'Foto compartilhada invisível'; end if;
 perform pg_temp.act('22');
 if pg_temp.sees(pa) or exists(select 1 from public.posture_photos) or exists(select 1 from public.posture_consents) or public.posture_ok(a) then raise exception 'Outro aluno vê'; end if;

 -- trocar a foto volta a esconder e devolve o arquivo antigo
 perform pg_temp.act('01');
 insert into storage.objects(bucket_id,name) values('postura',pa2);
 if public.save_posture_photo(a,d,'frente',pa2)<>pa then raise exception 'Arquivo anterior'; end if;
 if (select path<>pa2 or shared_with_student from public.posture_photos) then raise exception 'Troca'; end if;
 perform public.share_posture(a,d,true);

 -- relatório: rascunho invisível, compartilhado visível só ao dono, conteúdo imutável
 insert into public.evolution_reports(client_id,starts_on,ends_on,data) values(a,d-30,d,'{"name":"QA A"}') returning id into r;
 perform pg_temp.fails(format('insert into public.evolution_reports(client_id,starts_on,ends_on,data,shared_at) values(%L,%L,%L,''{}'',now())',a,d,d),'new row violates');
 perform pg_temp.fails('update public.evolution_reports set data=''{}''','permission denied');
 perform pg_temp.act('21');
 if exists(select 1 from public.evolution_reports) then raise exception 'Rascunho visível'; end if;
 perform pg_temp.fails(format('select public.share_report(%L,true)',r),'ACESSO_NEGADO');
 perform pg_temp.fails(format('insert into public.evolution_reports(client_id,starts_on,ends_on,data) values(%L,%L,%L,''{}'')',a,d,d),'new row violates');
 perform pg_temp.act('01'); perform public.share_report(r,true); perform public.share_report(r,false); perform public.share_report(r,true);
 perform pg_temp.act('21');
 if not exists(select 1 from public.evolution_reports) or (select count(*) from public.app_notices where kind='relatorio')<>1 then raise exception 'Relatório compartilhado'; end if;
 delete from public.evolution_reports;
 if not exists(select 1 from public.evolution_reports) then raise exception 'Aluno apagou'; end if;
 perform pg_temp.act('22');
 if exists(select 1 from public.evolution_reports) then raise exception 'Relatório de outro aluno'; end if;

 -- retirar a autorização esconde do aluno e impede novas fotos; a administração ainda pode apagar
 perform pg_temp.act('21'); perform public.revoke_posture_consent();
 if pg_temp.sees(pa2) or exists(select 1 from public.posture_photos) then raise exception 'Visível depois de retirar'; end if;
 perform pg_temp.act('01');
 perform pg_temp.fails(format('select public.share_posture(%L,%L,true)',a,d),'SEM_AUTORIZACAO');
 perform pg_temp.fails(format('select public.save_posture_photo(%L,%L,''costas'',%L)',a,d,pa),'SEM_AUTORIZACAO');
 perform public.delete_posture_photo((select id from public.posture_photos));
 if exists(select 1 from public.posture_photos) then raise exception 'Não apagou'; end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='postura') then raise exception 'Foto pública'; end if;
 perform pg_temp.fails('select * from public.evolution_reports','permission denied');
end $$;
rollback;
\echo Fotos de postura e relatórios: testes aprovados
