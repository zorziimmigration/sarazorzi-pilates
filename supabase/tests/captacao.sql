-- Aula experimental, indicação e avaliação. Rodar somente em banco descartável, depois das migrações.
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
create function pg_temp.act(n text) returns text language sql as $$ select set_config('request.jwt.claim.sub',case when n='' then '' else '00000000-0000-4000-8000-0000000000'||n end,true) $$;
create function pg_temp.ip(n text) returns text language sql as $$ select set_config('request.headers',json_build_object('cf-connecting-ip',n)::text,true) $$;
create function pg_temp.eq(got text, want text, what text) returns void language plpgsql as $$ begin if got is distinct from want then raise exception '%: esperado %, veio %',what,want,got; end if; end $$;
create function pg_temp.fails(q text, e text) returns void language plpgsql as $$
begin
 begin execute q; exception when others then
  if sqlerrm like e||'%' then return; end if; raise exception 'Esperado %, veio %',e,sqlerrm; end;
 raise exception 'Esperado %, mas passou: %',e,q;
end $$;

-- fechada: o público não vê nem envia
set local role anon;
do $$ begin
 perform pg_temp.act(''); perform pg_temp.ip('10.0.0.1');
 if public.public_studio() is not null then raise exception 'Página fechada visível'; end if;
 perform pg_temp.eq(public.request_trial('Ana','11988887777','manha','{}',null),'fechado','Fechada');
 perform pg_temp.fails('select * from public.trial_requests','permission denied');
 perform pg_temp.fails('select * from public.trial_hits','permission denied');
 perform pg_temp.fails('select * from public.referral_codes','permission denied');
 perform pg_temp.fails('select public.my_growth()','permission denied');
 perform pg_temp.fails('select public.update_growth(''{}'')','permission denied');
end $$;
set local role authenticated;
do $$ begin
 perform pg_temp.act('21');
 perform pg_temp.fails('select public.update_growth(''{"trial_enabled":true}'')','ACESSO_NEGADO');
 if public.my_growth()->>'code' is not null then raise exception 'Convite com a página fechada'; end if;
 perform pg_temp.act('01');
 if (public.public_studio()->>'live')::boolean then raise exception 'Prévia da administração'; end if;
 perform pg_temp.fails('select public.update_growth(''{"trial_enabled":true}'')','CREFITO_PENDENTE');
 perform pg_temp.fails('select public.update_growth(''{"google_review_url":"https://google.com.exemplo.test/x"}'')','LINK_GOOGLE');
 perform public.update_growth('{"trial_enabled":true,"crefito":"3/0-F","google_review_url":"https://g.page/r/abc/review","review_milestone":"2"}');
end $$;
reset role;
-- avaliação: só no marco, para todos, uma vez
insert into public.bookings(client_id,class_date,start_time,status) values
('00000000-0000-4000-8000-000000000011','2026-01-05','08:00','presente'),('00000000-0000-4000-8000-000000000011','2026-01-07','08:00','reposicao'),
('00000000-0000-4000-8000-000000000012','2026-01-05','08:00','presente'),('00000000-0000-4000-8000-000000000012','2026-01-07','08:00','falta');
set local role authenticated;
do $$ begin
 perform pg_temp.act('22'); if (public.my_growth()->>'ask_review')::boolean then raise exception 'Convite antes do marco'; end if;
 perform pg_temp.act('21'); if not (public.my_growth()->>'ask_review')::boolean then raise exception 'Convite no marco'; end if;
 perform public.answer_review('dispensou');
 if (public.my_growth()->>'ask_review')::boolean then raise exception 'Convite repetido'; end if;
 if public.my_growth()->>'code' !~ '^[0-9a-f]{10}$' then raise exception 'Código'; end if;
 perform set_config('qa.code',public.my_growth()->>'code',true);
end $$;
set local role anon;
do $$ declare i int; begin
 perform pg_temp.act('');
 if public.public_studio()::text ~* 'pix|master|admin_|qa-a|QA A' then raise exception 'Dados internos na página pública'; end if;
 perform pg_temp.eq(public.request_trial('Ana Lima','+55 (11) 98888-7777','manha','{3,1,1,9}','nunca',current_setting('qa.code')),'ok','Envio');
 perform pg_temp.eq(public.request_trial('Ana Lima','11 98888-7777','tarde','{}',null),'ok','Repetido');
 perform pg_temp.eq(public.request_trial('Veja https://x.test','11988887776','manha','{}',null),'invalido','Nome com link');
 perform pg_temp.eq(public.request_trial('Bia','123','manha','{}',null),'invalido','Telefone');
 perform pg_temp.eq(public.request_trial('Bia','11988887775','noite','{}',null),'invalido','Período');
 perform pg_temp.eq(public.request_trial('Bia','11988887775','manha','{}',null),'limite','Limite por visitante');
 -- limite geral, mesmo trocando de endereço
 for i in 1..25 loop perform pg_temp.ip('10.0.1.'||i); perform pg_temp.eq(public.request_trial('Bia','119777700'||lpad(i::text,2,'0'),null,null,null),'ok','Outro visitante'); end loop;
 perform pg_temp.ip('10.0.2.1'); perform pg_temp.eq(public.request_trial('Bia','11977779999','manha','{}',null),'limite','Limite geral');
end $$;
set local role authenticated;
do $$ declare r public.trial_requests; begin
 perform pg_temp.act('21'); if exists(select 1 from public.trial_requests) then raise exception 'Aluno vê pedidos'; end if;
 perform pg_temp.act('01');
 select * into strict r from public.trial_requests where phone='11988887777';
 if r.days<>'{1,3}' or r.period<>'manha' or r.referred_by<>'00000000-0000-4000-8000-000000000011' then raise exception 'Pedido gravado: %',r; end if;
 if (select count(*) from public.staff_alerts where link='/master/novos-alunos')<>26 then raise exception 'Avisos'; end if;
 update public.trial_requests set status='contato' where id=r.id;
 delete from public.trial_requests where id=r.id;
 if exists(select 1 from public.trial_requests where id=r.id) then raise exception 'Exclusão'; end if;
end $$;
rollback;
\echo Captação: testes aprovados
