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
reset role;
rollback;
\echo Anamnese assinada: testes aprovados
