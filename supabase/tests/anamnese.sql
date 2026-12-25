-- Anamnese assinada (0020). Rodar somente em banco descartável.
\set ON_ERROR_STOP on
begin;
create or replace function pg_temp.act(p text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p, true), set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
$$;
insert into public.clients(id, email, full_name, status) values
  ('31000000-0000-4000-8000-000000000001', 'anamnese1@teste.local', 'Aluna Um', 'ativo'),
  ('31000000-0000-4000-8000-000000000002', 'anamnese2@teste.local', 'Aluno Dois', 'ativo');
insert into auth.users(id, email, email_confirmed_at) values
  ('30000000-0000-4000-8000-000000000001', 'anamnese1@teste.local', now()), ('30000000-0000-4000-8000-000000000002', 'anamnese2@teste.local', now());
insert into public.client_intakes(client_id, status, answers, consent, completed_at, physio_notes)
  values ('31000000-0000-4000-8000-000000000002', 'completed', '{"goals":["postura"]}', true, now(), 'PRIVADO');
set local role authenticated;
do $$
declare
  a jsonb := '{"no_pain":true,"conditions":["nenhuma"],"clearance":"nao","clearance_note":"evitar impacto","activity":"1_2","sleep":"bom","smoker":"nao","work":"misto","goals":["postura"],"history":{"lesao":{"answer":"nao"},"hernia":{"answer":"nao"},"cirurgia":{"answer":"nao"},"restricao":{"answer":"nao"},"acidente":{"answer":"nao"},"dificuldade":{"answer":"nao"},"fisio":{"answer":"nao"},"trauma":{"answer":"nao"},"mudanca":{"answer":"nao"},"medicamento":{"answer":"nao"},"gestante":{"answer":"nao"}}}';
  extra jsonb := '{"effort":["dor_peito"],"allergies":["latex"],"implants":["nenhuma"],"pelvic":"prefiro","exams":["nenhuma"],"doctor":"nao"}';
  s text := 'M10 60 L30 20 L50 70 L70 30'; r jsonb;
begin
  perform pg_temp.act('30000000-0000-4000-8000-000000000001');
  begin perform public.submit_signed_intake(a, true, 'Aluna Um', false, s); raise exception 'Enviou sem as perguntas novas';
  exception when others then if sqlerrm not like 'INTAKE: Responda%' then raise; end if; end;
  a := a || extra;
  begin perform public.submit_signed_intake(a, true, 'Aluna Um', false, ''); raise exception 'Enviou sem assinatura';
  exception when others then if sqlerrm not like 'INTAKE: Escreva%' then raise; end if; end;
  if public.my_last_intake() is not null then raise exception 'Envio parcial'; end if;
  perform public.submit_signed_intake(a, true, 'Aluna Um', false, s);
  perform public.save_intake_draft('{"goals":[]}', 12);
  if not (public.my_intake()->>'done')::boolean then raise exception 'Salvamento atrasado reabriu a anamnese'; end if;
  r := public.my_last_intake();
  if r->>'signed_at' is null or r->>'signature' <> s or r->'answers'->>'clearance_note' <> 'evitar impacto' then raise exception 'Assinatura não gravada'; end if;
  -- quem respondeu antes assina depois, sem perder respostas e sem ver observações
  perform pg_temp.act('30000000-0000-4000-8000-000000000002');
  if public.my_last_intake()::text like '%PRIVADO%' or public.my_last_intake()->>'signed_at' is not null then raise exception 'Vazou observação'; end if;
  perform public.sign_my_intake('Aluno Dois', true, s);
  r := public.my_last_intake();
  if r->'answers' <> '{"goals":["postura"]}'::jsonb or r->>'signed_at' is null then raise exception 'Resposta antiga perdida'; end if;
  if exists(select 1 from public.client_intakes) then raise exception 'Aluno leu a tabela'; end if;
end $$;
reset role;
do $$ begin
  update public.client_intakes set physio_notes = 'nova' where client_id = '31000000-0000-4000-8000-000000000002';
  begin update public.client_intakes set answers = '{}' where client_id = '31000000-0000-4000-8000-000000000002'; raise exception 'Mudou depois de assinada';
  exception when others then if sqlerrm <> 'FICHA_GUARDADA' then raise; end if; end;
  begin update public.client_intakes set signature = 'M1 1 L2 2 L3 3 L4 4 L5 5' where client_id = '31000000-0000-4000-8000-000000000002'; raise exception 'Trocou a assinatura';
  exception when others then if sqlerrm <> 'ANAMNESE_ASSINADA' then raise; end if; end;
end $$;
do $$ begin
  if not exists(select 1 from public.staff_alerts where client_id = '31000000-0000-4000-8000-000000000001' and kind = 'intake_done' and body like 'Há pontos de atenção%') then raise exception 'Sem alerta de risco'; end if;
end $$;
-- avaliação da fisioterapeuta
update public.settings set master_email = 'anamnese-master@teste.local' where id = 1;
insert into auth.users(id, email, email_confirmed_at) values ('30000000-0000-4000-8000-000000000009', 'anamnese-master@teste.local', now());
set local role authenticated;
do $$
declare c uuid := '31000000-0000-4000-8000-000000000001'; s text := 'M10 60 L30 20 L50 70 L70 30'; k int;
  d jsonb := '{"chief":"Dor lombar","pain":6,"diagnosis":"Lombalgia","evaluated_on":"2026-01-10","reeval_days":30,"student_goal":"Fortalecer"}';
begin
  perform pg_temp.act('30000000-0000-4000-8000-000000000001');
  begin insert into public.clinical_assessments(client_id) values (c); raise exception 'Aluno criou avaliação'; exception when insufficient_privilege then null; end;
  begin perform public.sign_assessment(c, d, 'Sara Teste', '3/1-F', s); raise exception 'Aluno assinou avaliação'; exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
  perform pg_temp.act('30000000-0000-4000-8000-000000000009');
  insert into public.clinical_assessments(client_id) values (c);
  begin perform public.sign_assessment(c, d, 'Sara Teste', '', s); raise exception 'Assinou sem CREFITO'; exception when others then if sqlerrm not like 'FICHA: Preencha seu nome%' then raise; end if; end;
  perform public.sign_assessment(c, d, 'Sara Teste', '3/1-F', s);
  insert into public.clinical_assessments(client_id) values (c);
  perform public.sign_assessment(c, d || '{"pain":2,"evaluated_on":"2026-03-10"}', 'Sara Teste', '3/1-F', s);
  if (select count(*) from public.clinical_assessments where client_id = c and status = 'signed') <> 2 then raise exception 'Histórico de avaliações'; end if;
  if not exists(select 1 from public.clinical_anamnesis where client_id = c and pain_level = 6 and evaluated_on = '2026-03-10' and reevaluation_days = 30 and health_consent) then raise exception 'Ficha resumida'; end if;
  update public.clinical_assessments set data = '{}' where client_id = c; get diagnostics k = row_count;
  if k <> 0 then raise exception 'Mudou avaliação assinada'; end if;
  delete from public.clinical_assessments where client_id = c; get diagnostics k = row_count;
  if k <> 0 then raise exception 'Apagou avaliação assinada'; end if;
  perform pg_temp.act('30000000-0000-4000-8000-000000000001');
  if exists(select 1 from public.clinical_assessments) then raise exception 'Aluno leu a avaliação'; end if;
end $$;
-- nova anamnese (0021): pedido, lembrete, assinatura nova e histórico guardado
do $$
declare c uuid := '31000000-0000-4000-8000-000000000001'; s text := 'M10 60 L30 20 L50 70 L70 30'; antes jsonb; q text;
begin
  perform pg_temp.act('30000000-0000-4000-8000-000000000001');
  foreach q in array array['request_intake','remind_intake','cancel_intake_request'] loop
    begin execute format('select public.%I($1)', q) using c; raise exception 'Aluno usou %', q; exception when others then if sqlerrm <> 'ACESSO_NEGADO' then raise; end if; end;
  end loop;
  antes := public.my_last_intake()->'answers';
  perform pg_temp.act('30000000-0000-4000-8000-000000000009');
  begin perform public.remind_intake(c); raise exception 'Lembrou quem está em dia'; exception when others then if sqlerrm <> 'ANAMNESE_EM_DIA' then raise; end if; end;
  perform public.request_intake(c); perform public.request_intake(c);
  if (select count(*) from public.client_intakes where client_id = c and status = 'draft') <> 1 then raise exception 'Pedido repetido'; end if;
  perform public.cancel_intake_request(c);
  if exists(select 1 from public.client_intakes where client_id = c and status = 'draft') then raise exception 'Cancelamento'; end if;
  perform public.request_intake(c);
  update public.client_intakes set created_at = now() + interval '1 minute' where client_id = c and status = 'draft'; -- tudo aqui roda no mesmo instante
  perform public.remind_intake(c);
  begin perform public.remind_intake(c); raise exception 'Lembrete em excesso'; exception when others then if sqlerrm <> 'LEMBRETE_RECENTE' then raise; end if; end;
  -- nem quem opera o estúdio apaga ou altera o que foi concluído
  begin delete from public.client_intakes where client_id = c and status = 'completed'; raise exception 'Apagou anamnese'; exception when others then if sqlerrm <> 'FICHA_GUARDADA' then raise; end if; end;
  begin update public.client_intakes set answers = '{}' where client_id = c and status = 'completed'; raise exception 'Alterou anamnese'; exception when others then if sqlerrm <> 'FICHA_GUARDADA' then raise; end if; end;
  perform pg_temp.act('30000000-0000-4000-8000-000000000001');
  if (public.my_intake()->>'done')::boolean then raise exception 'Pedido não reabriu'; end if;
  begin perform public.submit_signed_intake(antes || '{"sleep":"ruim"}', true, 'Aluna Um', false, ''); raise exception 'Nova sem assinatura'; exception when others then if sqlerrm not like 'INTAKE: Escreva%' then raise; end if; end;
  perform public.submit_signed_intake(antes || '{"sleep":"ruim"}', true, 'Aluna Um', false, s);
  perform pg_temp.act('30000000-0000-4000-8000-000000000009');
  if (select count(*) from public.client_intakes where client_id = c and status = 'completed' and signed_at is not null and signature = s) <> 2
    or not exists(select 1 from public.client_intakes where client_id = c and answers = antes) then raise exception 'Histórico de anamneses'; end if;
end $$;
reset role;
do $$ begin
  -- um pedido e um lembrete; o aviso do pedido cancelado sai junto
  if (select count(*) from public.app_notices where client_id = '31000000-0000-4000-8000-000000000001' and kind = 'anamnese') <> 2 then raise exception 'Avisos da anamnese'; end if;
  begin delete from public.clients where id = '31000000-0000-4000-8000-000000000001'; raise exception 'Apagou junto com o aluno'; exception when others then if sqlerrm <> 'FICHA_GUARDADA' then raise; end if; end;
  begin truncate public.client_intakes; raise exception 'Esvaziou'; exception when others then if sqlerrm <> 'FICHA_GUARDADA' then raise; end if; end;
end $$;
rollback;
\echo Anamnese assinada: testes aprovados
