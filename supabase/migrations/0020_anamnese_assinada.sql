-- Anamnese assinada pelo aluno, "Minha anamnese" e avaliação completa e assinada da fisioterapeuta.
-- Só acrescenta: as respostas já enviadas continuam como estão e podem ser assinadas depois.
-- submit_intake continua existindo para a versão publicada antes desta.
begin;

alter table public.client_intakes
  add column signer_name text check (char_length(signer_name) between 5 and 200),
  add column is_guardian boolean not null default false,
  add column signature text check (char_length(signature) between 20 and 30000 and signature ~ '^[ML0-9 .]+$'), -- traço em SVG (320 x 140)
  add column signed_at timestamptz,
  add column document_hash text,
  add constraint client_intakes_signature_complete check (
    (signature is null and signer_name is null and signed_at is null and document_hash is null)
    or (signature is not null and signer_name is not null and signed_at is not null and document_hash is not null and status = 'completed'));

-- Depois de assinada, respostas e assinatura não mudam. As observações da Sara continuam editáveis.
create function public.intake_signed_guard() returns trigger
language plpgsql set search_path=public as $$
begin
  if old.signature is not null
    and (new.client_id, new.status, new.answers, new.consent, new.completed_at, new.signer_name, new.is_guardian, new.signature, new.signed_at, new.document_hash)
      is distinct from
        (old.client_id, old.status, old.answers, old.consent, old.completed_at, old.signer_name, old.is_guardian, old.signature, old.signed_at, old.document_hash) then
    raise exception 'ANAMNESE_ASSINADA';
  end if;
  -- só as funções de assinatura (que rodam como dono) gravam uma assinatura
  if old.signature is null and new.signature is not null and current_user in ('anon', 'authenticated') then
    raise exception 'ACESSO_NEGADO';
  end if;
  return new;
end $$;
create trigger intakes_signed_guard before update on public.client_intakes
  for each row execute function public.intake_signed_guard();
create function public.intake_insert_guard() returns trigger
language plpgsql set search_path=public as $$
begin
  if new.signature is not null and current_user in ('anon', 'authenticated') then raise exception 'ACESSO_NEGADO'; end if;
  return new;
end $$;
create trigger intakes_insert_guard before insert on public.client_intakes
  for each row execute function public.intake_insert_guard();

-- Assina a anamnese concluída mais recente do próprio aluno (inclui as respondidas antes desta versão).
create function public.sign_my_intake(p_name text, p_guardian boolean, p_signature text) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid := public.my_client_id(); i public.client_intakes; n text := trim(coalesce(p_name, ''));
begin
  if c is null then raise exception 'ACESSO_NEGADO'; end if;
  select * into i from public.client_intakes where client_id = c and status = 'completed' order by created_at desc limit 1 for update;
  if i.id is null then raise exception 'INTAKE: Conclua a anamnese antes de assinar.'; end if;
  if i.signature is not null then return; end if;
  if char_length(n) not between 5 and 200 or p_signature is null or char_length(p_signature) not between 20 and 30000
    or p_signature !~ '^[ML0-9 .]+$' then raise exception 'INTAKE: Escreva seu nome completo e assine no quadro.'; end if;
  update public.client_intakes set signer_name = n, is_guardian = coalesce(p_guardian, false), signature = p_signature, signed_at = now(),
    document_hash = encode(sha256(convert_to(i.answers::text || n || coalesce(p_guardian, false)::text || p_signature || now()::text, 'UTF8')), 'hex')
    where id = i.id;
end $$;

-- Um salvamento automático que chega depois do envio não pode abrir outro rascunho (o aluno teria de responder de novo).
-- Reavaliação continua sendo aberta pela Sara, que cria o rascunho.
create or replace function public.save_intake_draft(p_answers jsonb, p_step int) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid := public.my_client_id();
begin
  if c is null then raise exception 'sem acesso'; end if;
  if octet_length(p_answers::text) > 20000 then raise exception 'respostas muito longas'; end if;
  update public.client_intakes set answers = p_answers, step = greatest(0, least(p_step, 20)), updated_at = now()
    where client_id = c and status = 'draft';
  if not found and not public.intake_done(c) then
    insert into public.client_intakes(client_id, answers, step) values (c, p_answers, greatest(0, least(p_step, 20)));
  end if;
end $$;

-- Perguntas novas. Ficam fora de intake_error para a versão publicada antes desta continuar enviando.
create function public.intake_extra_error(a jsonb) returns text
language plpgsql immutable set search_path=public as $$
declare k text;
begin
  foreach k in array array['effort','allergies','implants','exams'] loop
    if coalesce(jsonb_typeof(a->k),'') <> 'array' or jsonb_array_length(a->k) = 0 then return 'Responda todas as perguntas de saúde e exames.'; end if;
  end loop;
  foreach k in array array['allergies','implants','exams'] loop
    if (a->k) ? 'outros' and length(trim(coalesce(a->>(k||'_other'),''))) < 2 then return 'Descreva a opção "Outro".'; end if;
  end loop;
  if coalesce(a->>'pelvic','') not in ('sim','nao','prefiro') then return 'Responda ou marque "Prefiro não responder".'; end if;
  if coalesce(a->>'doctor','') not in ('sim','nao') then return 'Informe se algum médico acompanha você.'; end if;
  if not coalesce((a->>'no_pain')::boolean, false) then
    foreach k in array array['better','worse'] loop
      if coalesce(jsonb_typeof(a->k),'') <> 'array' or jsonb_array_length(a->k) = 0 then return 'Marque o que melhora e o que piora a dor.'; end if;
      if (a->k) ? 'outros' and length(trim(coalesce(a->>(k||'_other'),''))) < 2 then return 'Descreva a opção "Outro".'; end if;
    end loop;
  end if;
  return null;
end $$;

-- Conclui e assina na mesma transação: sem assinatura válida, nada é enviado.
create function public.submit_signed_intake(p_answers jsonb, p_consent boolean, p_name text, p_guardian boolean, p_signature text) returns void
language plpgsql security definer set search_path=public as $$
declare err text := public.intake_extra_error(p_answers);
begin
  if err is not null then raise exception 'INTAKE: %', err; end if;
  perform public.submit_intake(p_answers, p_consent);
  perform public.sign_my_intake(p_name, p_guardian, p_signature);
end $$;

-- O aluno revê a própria anamnese concluída. As observações profissionais nunca saem por aqui.
create function public.my_last_intake() returns jsonb
language sql stable security definer set search_path=public as $$
  select jsonb_build_object('answers', answers, 'completed_at', coalesce(completed_at, created_at),
    'signer_name', signer_name, 'is_guardian', is_guardian, 'signature', signature, 'signed_at', signed_at)
  from public.client_intakes where client_id = public.my_client_id() and status = 'completed'
  order by created_at desc limit 1;
$$;

-- Aviso da equipe: destaca que há pontos de atenção, sem expor a saúde do aluno na notificação.
create or replace function public.alert_intake_done() returns trigger
language plpgsql security definer set search_path=public as $$
declare a jsonb := new.answers; risk boolean;
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    risk := coalesce(a->'effort' ?| array['dor_peito','falta_ar','tontura','desmaio'], false) or coalesce(a->>'clearance' in ('nao','nao_sei'), false)
      or coalesce(a->'implants' ? 'marca_passo', false) or coalesce(a->'conditions' ? 'cardiaco', false) or coalesce(a->'allergies' ? 'latex', false)
      or coalesce(a#>>'{history,gestante,answer}' = 'sim', false) or coalesce(a#>>'{history,restricao,answer}' = 'sim', false);
    insert into public.staff_alerts(kind, client_id, title, body, link)
    values ('intake_done', new.client_id, public.client_label(new.client_id) || ' preencheu a anamnese',
            case when risk then 'Há pontos de atenção. Veja antes da aula.' else 'Toque para ver as respostas e o mapa de dor.' end, '/master/ficha/' || new.client_id || '?aba=aluno');
  end if;
  return new;
end $$;

-- Avaliações da fisioterapeuta: uma linha por avaliação, para comparar a primeira com as seguintes.
-- O aluno não lê esta tabela. Só rascunhos podem ser alterados ou apagados; a assinada fica como está.
create table public.clinical_assessments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','signed')),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 60000),
  step smallint not null default 0 check (step between 0 and 20),
  evaluated_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  signer_name text check (char_length(signer_name) between 5 and 200),
  crefito text check (char_length(crefito) between 3 and 30),
  signature text check (char_length(signature) between 20 and 30000 and signature ~ '^[ML0-9 .]+$'),
  signed_at timestamptz,
  document_hash text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinical_assessments_signed check (case status
    when 'signed' then signer_name is not null and crefito is not null and signature is not null and signed_at is not null and document_hash is not null
    else signer_name is null and crefito is null and signature is null and signed_at is null and document_hash is null end)
);
create index clinical_assessments_client on public.clinical_assessments(client_id, evaluated_on desc, created_at desc);
create unique index clinical_assessments_one_draft on public.clinical_assessments(client_id) where status = 'draft';
alter table public.clinical_assessments enable row level security;
revoke all on public.clinical_assessments from public, anon, authenticated;
grant select, insert, update, delete on public.clinical_assessments to authenticated;
create policy assessments_read on public.clinical_assessments for select to authenticated using (public.is_studio_operator());
create policy assessments_insert on public.clinical_assessments for insert to authenticated with check (public.is_studio_operator() and status = 'draft');
create policy assessments_update on public.clinical_assessments for update to authenticated
  using (public.is_studio_operator() and status = 'draft') with check (public.is_studio_operator() and status = 'draft');
create policy assessments_delete on public.clinical_assessments for delete to authenticated using (public.is_studio_operator() and status = 'draft');

-- Assina o rascunho e atualiza a ficha resumida (reavaliação, objetivo do aluno, dor inicial).
create function public.sign_assessment(p_client uuid, p_data jsonb, p_name text, p_crefito text, p_signature text) returns uuid
language plpgsql security definer set search_path=public as $$
declare v public.clinical_assessments; n text := trim(coalesce(p_name,'')); cr text := trim(coalesce(p_crefito,'')); d date; re int; first_pain smallint;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  if length(trim(coalesce(p_data->>'chief',''))) < 2 then raise exception 'FICHA: Preencha a queixa principal.'; end if;
  if coalesce(p_data->>'pain','') !~ '^(10|[0-9])$' then raise exception 'FICHA: Marque a dor de 0 a 10.'; end if;
  if length(trim(coalesce(p_data->>'diagnosis',''))) < 2 then raise exception 'FICHA: Preencha o diagnóstico fisioterapêutico.'; end if;
  if char_length(n) not between 5 and 200 or char_length(cr) not between 3 and 30 then raise exception 'FICHA: Preencha seu nome completo e o CREFITO.'; end if;
  if p_signature is null or char_length(p_signature) not between 20 and 30000 or p_signature !~ '^[ML0-9 .]+$' then raise exception 'FICHA: Assine no quadro.'; end if;
  if coalesce(p_data->>'evaluated_on','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'FICHA: Informe a data da avaliação.'; end if;
  d := (p_data->>'evaluated_on')::date;
  if d > public.sp_now()::date then raise exception 'FICHA: A data da avaliação não pode ser no futuro.'; end if;
  re := case when p_data->>'reeval_days' in ('30','45','60','90','120','180') then (p_data->>'reeval_days')::int else 60 end;
  select * into v from public.clinical_assessments where client_id = p_client and status = 'draft' for update;
  if v.id is null then raise exception 'FICHA: Esta avaliação já foi assinada. Atualize a página.'; end if;
  update public.clinical_assessments set status = 'signed', data = p_data, evaluated_on = d, signer_name = n, crefito = cr, signature = p_signature,
    signed_at = now(), updated_at = now(), document_hash = encode(sha256(convert_to(p_data::text || n || cr || p_signature || now()::text, 'UTF8')), 'hex')
    where id = v.id;
  -- a dor inicial do gráfico de evolução é a da primeira avaliação
  select (data->>'pain')::smallint into first_pain from public.clinical_assessments where client_id = p_client and status = 'signed' order by evaluated_on, signed_at limit 1;
  insert into public.clinical_anamnesis as t (client_id, chief_complaint, injuries, conditions, medications, pain_level, pain_map, posture_notes, goals,
    medical_clearance, clearance_notes, health_consent, evaluated_on, reevaluation_days, student_goal_note, updated_by, updated_at)
  values (p_client, p_data->>'chief', nullif(p_data->>'injuries',''), nullif(p_data->>'conditions',''), nullif(p_data->>'medications',''), first_pain,
    case when jsonb_typeof(p_data->'pain_map') = 'array' then p_data->'pain_map' else '[]' end, nullif(p_data->>'posture_notes',''), nullif(p_data->>'goals',''),
    coalesce(p_data->>'clearance','') = 'sim', nullif(p_data->>'clearance_notes',''),
    coalesce((select consent from public.client_intakes where client_id = p_client and status = 'completed' order by created_at desc limit 1), false),
    d, re, nullif(p_data->>'student_goal',''), auth.uid(), now())
  on conflict (client_id) do update set chief_complaint = excluded.chief_complaint, injuries = excluded.injuries, conditions = excluded.conditions,
    medications = excluded.medications, pain_level = excluded.pain_level, pain_map = excluded.pain_map, posture_notes = excluded.posture_notes, goals = excluded.goals,
    medical_clearance = excluded.medical_clearance, clearance_notes = excluded.clearance_notes, health_consent = t.health_consent or excluded.health_consent,
    evaluated_on = excluded.evaluated_on, reevaluation_days = excluded.reevaluation_days, student_goal_note = excluded.student_goal_note, updated_by = excluded.updated_by, updated_at = now();
  return v.id;
end $$;

revoke execute on function public.sign_assessment(uuid,jsonb,text,text,text) from public, anon;
grant execute on function public.sign_assessment(uuid,jsonb,text,text,text) to authenticated;
revoke execute on function public.intake_extra_error(jsonb) from public, anon;
grant execute on function public.intake_extra_error(jsonb) to authenticated;
revoke execute on function public.intake_signed_guard(), public.intake_insert_guard() from public, anon, authenticated;
revoke execute on function public.sign_my_intake(text,boolean,text), public.submit_signed_intake(jsonb,boolean,text,boolean,text), public.my_last_intake() from public, anon;
grant execute on function public.sign_my_intake(text,boolean,text), public.submit_signed_intake(jsonb,boolean,text,boolean,text), public.my_last_intake() to authenticated;
commit;
