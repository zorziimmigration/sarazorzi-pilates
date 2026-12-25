-- Regras do documento da Sara. Rodar somente em banco descartável, depois das migrações 0001–0029.
\set ON_ERROR_STOP on
begin;
update public.settings set master_email='qa-master@example.invalid' where id=1;
insert into public.clients(id,email,full_name,status,weekly_sessions) values
('00000000-0000-4000-8000-000000000011','qa-a@example.invalid','QA A','ativo',1),
('00000000-0000-4000-8000-000000000012','qa-b@example.invalid','QA B','ativo',null),
('00000000-0000-4000-8000-000000000013','qa-c@example.invalid','QA C','ativo',null),
('00000000-0000-4000-8000-000000000014','qa-d@example.invalid','QA D','ativo',null),
('00000000-0000-4000-8000-000000000015','qa-e@example.invalid','QA E','ativo',null);
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000001','qa-master@example.invalid',now()),
('00000000-0000-4000-8000-000000000021','qa-a@example.invalid',now()),
('00000000-0000-4000-8000-000000000025','qa-e@example.invalid',now());
insert into public.client_intakes(client_id,status,consent,completed_at) select id,'completed',true,now() from public.clients where email like 'qa-%';
-- o calendário real não pode interferir nas datas do teste
delete from public.studio_closures;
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
 seg date := public.sp_now()::date + (15-extract(isodow from public.sp_now())::int);  -- segunda da semana que vem (7+ dias)
 a uuid:='00000000-0000-4000-8000-000000000011'; e uuid:='00000000-0000-4000-8000-000000000015';
 b uuid; m uuid; f jsonb; n int; cl uuid;
begin
 -- plano 1x: a segunda aula da semana exige reposição
 perform pg_temp.act('21');
 b:=public.book_class(seg,'08:00');
 perform pg_temp.fails(format('select public.book_class(%L,%L)',seg+1,'08:00'),'SEM_REPOSICAO');
 -- desmarcar no prazo gera uma reposição, sem validade
 perform public.cancel_booking(b);
 if (select cancel_kind from public.bookings where id=b)<>'aviso' then raise exception 'Falta avisada não registrada'; end if;
 if (select count(*) from public.makeup_credits where expires_on is null and used_booking_id is null)<>1 then raise exception 'Reposição não concedida'; end if;
 m:=public.book_class(seg+1,'08:00');
 if not (select is_makeup from public.bookings where id=m) or (select used_booking_id from public.makeup_credits)<>m then raise exception 'Reposição não consumida'; end if;
 perform pg_temp.fails(format('select public.book_makeup(%L,%L)',seg+2,'08:00'),'SEM_REPOSICAO');
 -- cancelar a reposição devolve a mesma, sem criar outra
 perform public.cancel_booking(m);
 if (select count(*) from public.makeup_credits)<>1 or (select used_booking_id from public.makeup_credits) is not null then raise exception 'Reposição não devolvida'; end if;
 -- remarcar: mesma aula, vaga antiga liberada e histórico guardado
 m:=public.book_class(seg+1,'09:00');
 perform public.reschedule_booking(m,seg+2,'10:00');
 if not exists(select 1 from public.bookings where id=m and class_date=seg+2 and original_date=seg+1 and is_makeup) then raise exception 'Remarcação falhou'; end if;
 if exists(select 1 from public.booking_events) then raise exception 'Aluno leu o histórico interno'; end if;
 perform pg_temp.fails('update public.makeup_credits set expires_on=null','permission denied');
 perform pg_temp.fails(format('select public.reschedule_booking(%L,%L,%L)',(select id from public.bookings where client_id=e limit 1),seg,'08:00'),'ACESSO_NEGADO');
 -- administração
 perform pg_temp.act('01');
 if (select count(*) from public.booking_events where client_id=a and action='remarcada' and actor_role='student')<>1 then raise exception 'Histórico incompleto'; end if;
 if not exists(select 1 from public.staff_alerts where kind='reschedule') then raise exception 'Sara não foi avisada'; end if;
 -- lotar a turma e testar a lista de espera
 b:=public.book_class(seg,'15:00',a); perform public.book_class(seg,'15:00','00000000-0000-4000-8000-000000000012');
 perform public.book_class(seg,'15:00','00000000-0000-4000-8000-000000000013'); perform public.book_class(seg,'15:00','00000000-0000-4000-8000-000000000014');
 perform pg_temp.act('25');
 perform pg_temp.fails(format('select public.book_class(%L,%L)',seg,'15:00'),'LOTADO');
 if not public.toggle_waitlist(seg,'15:00') then raise exception 'Não entrou na lista'; end if;
 perform pg_temp.act('01'); perform public.operator_cancel(b,'remocao');
 if exists(select 1 from public.makeup_credits where source_booking_id=b) then raise exception 'Remoção não pode gerar reposição'; end if;
 perform pg_temp.act('25');
 if not exists(select 1 from public.app_notices where kind='vaga') then raise exception 'Lista de espera não avisada'; end if;
 perform public.book_class(seg,'15:00');
 if exists(select 1 from public.waitlist) then raise exception 'Lista de espera não limpa'; end if;
 -- horário fixo, feriado, reabertura
 perform pg_temp.act('01');
 perform public.set_client_schedule('00000000-0000-4000-8000-000000000012','[{"weekday":3,"time":"07:00"}]',null);
 select count(*) into n from public.bookings where client_id='00000000-0000-4000-8000-000000000012' and schedule_id is not null;
 if n not between 8 and 9 then raise exception 'Horários fixos: %',n; end if;
 perform public.set_client_schedule('00000000-0000-4000-8000-000000000012','[{"weekday":3,"time":"07:00"}]',null);
 if (select count(*) from public.bookings where client_id='00000000-0000-4000-8000-000000000012' and schedule_id is not null)<>n then raise exception 'Horário fixo duplicado'; end if;
 f:=public.save_closure(null,'Feriado teste','nacional',seg+2,seg+2,true,false,null,'Não haverá aula.');
 if (f->>'canceled')::int<>2 then raise exception 'Feriado: %',f; end if;
 if (select max(capacity) from public.availability(seg+2,seg+2))<>0 then raise exception 'Feriado não bloqueou'; end if;
 if exists(select 1 from public.makeup_credits where reason='fechamento') then raise exception 'Feriado não gera reposição por padrão'; end if;
 perform pg_temp.fails(format('select public.book_class(%L,%L,%L)',seg+2,'11:00',e),'INDISPONIVEL');
 cl:=(f->>'id')::uuid;
 f:=public.save_closure(cl,'Feriado teste','nacional',seg+2,seg+2,true,true,null,null);
 if (select count(*) from public.makeup_credits where reason='fechamento')<>1 then raise exception 'Reposição de feriado não aplicada'; end if;
 perform public.delete_closure(cl);
 if exists(select 1 from public.makeup_credits where reason='fechamento') then raise exception 'Reposição de feriado sobrou'; end if;
 if (select count(*) from public.bookings where class_date=seg+2 and status='agendado')<>2 then raise exception 'Aulas não voltaram'; end if;
 -- bloqueio de compromisso gera reposição; desbloqueio devolve a aula
 perform public.block_slot(seg+2,'07:00','Compromisso',true);
 if (select count(*) from public.makeup_credits where reason='fechamento')<>1 then raise exception 'Bloqueio sem reposição'; end if;
 perform public.unblock_slot(seg+2,'07:00');
 if exists(select 1 from public.makeup_credits where reason='fechamento') then raise exception 'Desbloqueio falhou'; end if;
 -- aula individual limita a 1 vaga
 insert into public.slot_overrides(class_date,start_time,kind) values(seg+3,'08:00','individual');
 perform public.book_class(seg+3,'08:00',a);
 perform pg_temp.fails(format('select public.book_class(%L,%L,%L)',seg+3,'08:00',e),'LOTADO');
 -- termo: rascunho incompleto não publica; depois de publicar, exige aceite
 perform pg_temp.fails('select public.publish_term((select body from public.studio_term_draft),null)','TERMO_INCOMPLETO');
 perform pg_temp.act('25');
 if not public.my_term_ok() then raise exception 'Sem termo publicado não pode bloquear'; end if;
 perform pg_temp.fails('select public.publish_term(repeat(''x'',80),null)','ACESSO_NEGADO');
 perform pg_temp.act('01'); perform public.publish_term(repeat('Regra. ',20),null);
 perform pg_temp.act('25');
 perform pg_temp.fails(format('select public.book_class(%L,%L)',seg+4,'08:00'),'TERMO_PENDENTE');
 perform pg_temp.fails('select public.sign_term(1,''QA Pessoa E'',''52998224725'',false,''M10 10L20 20L30 30L40 40'')','ESCOLHA_PLANO');
 perform public.choose_my_plan(2,38000);
 perform pg_temp.fails('select public.sign_term(1,''QA Pessoa E'',''11111111111'',false,''M10 10L20 20L30 30L40 40'')','CPF_INVALIDO');
 perform pg_temp.fails('select public.sign_term(1,''QA Pessoa E'',''52998224725'',false,'''')','ASSINATURA_INCOMPLETA');
 perform public.sign_term(1,'QA Pessoa E','529.982.247-25',false,'M10 10L20 20L30 30L40 40');
 perform pg_temp.fails('update public.term_acceptances set signer_name=''outra pessoa''','permission denied');
 perform public.book_class(seg+4,'08:00');
 -- serviços: aluno pede, vê só o próprio pedido e não vê os ocultos
 if (select count(*) from public.studio_services)<>8 then raise exception 'Serviços visíveis: %',(select count(*) from public.studio_services); end if;
 perform public.request_service((select id from public.studio_services where name='Fisioterapia'),'de manhã');
 perform pg_temp.act('21');
 if exists(select 1 from public.service_requests) or exists(select 1 from public.app_notices where client_id=e) or exists(select 1 from public.waitlist where client_id=e)
  or exists(select 1 from public.term_acceptances where client_id=e) then raise exception 'Dado de outro aluno visível'; end if;
 if exists(select 1 from public.studio_term_draft) then raise exception 'Rascunho visível para aluno'; end if;
 perform pg_temp.fails('select public.monthly_report(current_date)','ACESSO_NEGADO');
 perform pg_temp.fails(format('select public.operator_cancel(%L,%L)',m,'aviso'),'ACESSO_NEGADO');
 perform pg_temp.fails('select public.grant_makeup('''||a||''',null)','ACESSO_NEGADO');
 perform pg_temp.fails('select * from public.push_config','permission denied');
 perform pg_temp.fails('select public.claim_push(''x'')','ACESSO_NEGADO');
 perform pg_temp.fails('select public.save_push_subscription(''https://evil.example/x'',''a'',''b'')','DADOS_INVALIDOS');
 perform pg_temp.fails('select public.save_push_subscription(''https://evil.example/fcm.googleapis.com/'',''a'',''b'')','DADOS_INVALIDOS');
 -- nova assinatura: a antiga continua guardada
 perform pg_temp.act('01'); perform public.request_new_signature(e);
 perform pg_temp.act('25');
 if public.my_term_ok() or (select count(*) from public.term_acceptances)<>1 then raise exception 'Nova assinatura'; end if;
 perform pg_temp.act('01');
 -- "Já paguei": avisa uma vez, não dá baixa sozinho, só a administração confirma
 update public.clients set monthly_fee_cents=25000,due_day=10 where id=e;
 perform public.finance_generate_month();
 perform pg_temp.act('25');
 f:=(select to_jsonb(x) from public.my_payments() x limit 1);
 if f is null then raise exception 'Mensalidade de teste ausente'; end if;
 perform public.report_payment((f->>'competence')::date); perform public.report_payment((f->>'competence')::date);
 if (select count(*) from public.payment_reports)<>1 or (select status from public.my_payments() limit 1)='pago' then raise exception 'Aviso de pagamento'; end if;
 perform pg_temp.fails('update public.payment_reports set status=''confirmado''','permission denied');
 perform pg_temp.fails(format('select public.answer_payment_report(%L,true,100)',(select id from public.payment_reports)),'ACESSO_NEGADO');
 perform pg_temp.act('21');
 if exists(select 1 from public.payment_reports) then raise exception 'Aviso de outro aluno visível'; end if;
 perform pg_temp.act('01');
 if (select count(*) from public.staff_alerts where kind='payment')<>1 then raise exception 'Sara não foi avisada do pagamento'; end if;
 perform pg_temp.fails(format('select public.answer_payment_report(%L,true,%s)',(select id from public.payment_reports),(f->>'amount_cents')::bigint+1),'VALOR_INVALIDO');
 perform public.answer_payment_report((select id from public.payment_reports),false);
 perform pg_temp.fails(format('select public.answer_payment_report(%L,true,100)',(select id from public.payment_reports)),'JA_CONFERIDO');
 perform pg_temp.act('25'); perform public.report_payment((f->>'competence')::date);
 perform pg_temp.act('01'); perform public.answer_payment_report((select id from public.payment_reports where status='aguardando'),true,(f->>'amount_cents')::bigint);
 perform pg_temp.act('25');
 if (select status from public.my_payments() limit 1)<>'pago' or (select count(*) from public.payment_reports where status='confirmado')<>1 then raise exception 'Confirmação do pagamento'; end if;
 perform pg_temp.fails(format('select public.report_payment(%L)',f->>'competence'),'JA_PAGO');
 perform pg_temp.act('01');
 -- encerramento de contrato: perde o acesso e libera a agenda
 perform pg_temp.act('01');
 perform public.monthly_report(seg);
 update public.clients set status='cancelado' where id=a;
 if (select access_enabled from public.clients where id=a) or exists(select 1 from public.bookings where client_id=a and status='agendado') then raise exception 'Encerramento incompleto'; end if;
 perform public.run_maintenance();
end $$;
rollback;
\echo Regras do documento da Sara: testes aprovados
