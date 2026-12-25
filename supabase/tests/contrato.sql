-- Multa na minuta (0027). Rodar somente em banco descartável.
\set ON_ERROR_STOP on
do $$ begin
 if not exists(select 1 from public.studio_term_draft where body like '%! Multa por cancelamento:%30\%%' and body not like '%aviso prévio de 30 dias%' and body like '%Não há multa por atraso%') then raise exception 'Minuta sem a multa'; end if;
 if exists(select 1 from public.studio_terms) then raise exception 'Contrato publicado pela migração'; end if;
end $$;
\echo Minuta com multa: teste aprovado
begin;
do $$ begin
 if exists(select 1 from public.studio_term_draft where body like '%R$%' or body not like '%{PLANO3X}%{EXEMPLOMULTA}%') then raise exception 'Valor fixo na minuta'; end if;
end $$;
update public.settings set master_email='qa-master@example.invalid' where id=1;
insert into public.clients(id,email,full_name,status,weekly_sessions,monthly_fee_cents) values
('00000000-0000-4000-8000-000000000011','qa-a@example.invalid','QA Pessoa A','ativo',1,25000),
('00000000-0000-4000-8000-000000000012','qa-b@example.invalid','QA B','ativo',1,23000),
('00000000-0000-4000-8000-000000000013','qa-c@example.invalid','QA C','ativo',1,25000);
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000001','qa-master@example.invalid',now()),('00000000-0000-4000-8000-000000000021','qa-a@example.invalid',now());
create function pg_temp.act(n text) returns text language sql as $$ select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000'||n,true) $$;
set local role authenticated;
do $$ declare seen jsonb; sig text:='M10 10L20 20L30 30L40 40'; ok boolean:=false; begin
 perform pg_temp.act('01'); perform public.publish_term(repeat('Regra {PLANO1X}. ',10),null);
 perform pg_temp.act('21'); seen:=public.my_contract_data();
 if seen->'planos'->>'1'<>'25000' then raise exception 'Sem a tabela: %',seen; end if;
 perform pg_temp.act('01'); update public.studio_plans set price_cents=27000 where weekly_sessions=1;
 if (select string_agg(monthly_fee_cents::text,',' order by email) from public.clients where email like 'qa-%')<>'27000,23000,27000' then raise exception 'Mensalidades'; end if;
 perform pg_temp.act('21');
 begin perform public.sign_term(1,'QA Pessoa A','52998224725',false,sig,seen); exception when others then ok:=sqlerrm='TERMO_ATUALIZADO'; end;
 if not ok then raise exception 'Assinou valor que não leu'; end if;
 perform public.sign_term(1,'QA Pessoa A','52998224725',false,sig,public.my_contract_data());
 perform pg_temp.act('01'); update public.studio_plans set price_cents=30000 where weekly_sessions=1;
 if (select snapshot->'planos'->>'1'||'/'||(snapshot->>'mensalidade') from public.term_acceptances)<>'27000/27000' then raise exception 'Assinado mudou'; end if;
 if (select string_agg(monthly_fee_cents::text,',' order by email) from public.clients where email like 'qa-%')<>'27000,23000,30000' then raise exception 'Preço de quem assinou mudou'; end if;
end $$;
rollback;
\echo Valores do contrato: testes aprovados
