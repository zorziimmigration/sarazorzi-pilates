-- Pedir nova anamnese, lembrar o aluno e proteger o histórico.
begin;

alter table public.client_intakes add column reminded_at timestamptz;

-- a avaliação da fisioterapeuta ficou mais completa
alter table public.clinical_assessments drop constraint clinical_assessments_data_check;
alter table public.clinical_assessments add constraint clinical_assessments_data_check check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 200000);

-- Anamnese concluída fica guardada: não muda e não é apagada, nem junto com o cadastro do aluno.
-- Um pedido formal de exclusão (LGPD) é feito no banco, de propósito, com: set local app.apagar_saude = 'sim';
create function public.health_keep() returns trigger
language plpgsql set search_path=public as $$
begin
  if old.status in ('completed','signed') and coalesce(current_setting('app.apagar_saude', true), '') <> 'sim' then raise exception 'FICHA_GUARDADA'; end if;
  return old;
end $$;
create trigger intakes_keep before delete on public.client_intakes for each row execute function public.health_keep();
create trigger assessments_keep before delete on public.clinical_assessments for each row execute function public.health_keep();
create function public.health_no_truncate() returns trigger
language plpgsql set search_path=public as $$ begin raise exception 'FICHA_GUARDADA'; end $$;
create trigger intakes_no_truncate before truncate on public.client_intakes for each statement execute function public.health_no_truncate();
create trigger assessments_no_truncate before truncate on public.clinical_assessments for each statement execute function public.health_no_truncate();

create or replace function public.intake_signed_guard() returns trigger
language plpgsql set search_path=public as $$
begin
  if old.status = 'completed' and (new.id, new.client_id, new.status, new.answers, new.consent, new.completed_at, new.created_at)
      is distinct from (old.id, old.client_id, old.status, old.answers, old.consent, old.completed_at, old.created_at) then
    raise exception 'FICHA_GUARDADA';
  end if;
  if old.signature is not null and (new.signer_name, new.is_guardian, new.signature, new.signed_at, new.document_hash)
      is distinct from (old.signer_name, old.is_guardian, old.signature, old.signed_at, old.document_hash) then
    raise exception 'ANAMNESE_ASSINADA';
  end if;
  -- só as funções de assinatura (que rodam como dono) gravam uma assinatura
  if old.signature is null and new.signature is not null and current_user in ('anon', 'authenticated') then
    raise exception 'ACESSO_NEGADO';
  end if;
  return new;
end $$;

-- Pede uma nova anamnese. As anteriores continuam no histórico; a nova começa em branco e exige outra assinatura.
create function public.request_intake(p_client uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  perform 1 from public.clients where id = p_client for update;
  if not found then raise exception 'DADOS_INVALIDOS'; end if;
  if exists(select 1 from public.client_intakes where client_id = p_client and status = 'draft') then return; end if;
  insert into public.client_intakes(client_id, requested_by) values (p_client, auth.uid());
  insert into public.app_notices(client_id, kind, title, body, url)
  values (p_client, 'anamnese', 'Atualize sua anamnese', 'A Sara pediu uma nova anamnese. Responda e assine para continuar agendando.', '/aluno/anamnese');
end $$;

-- Lembra o aluno, no máximo uma vez a cada 12 horas.
create function public.remind_intake(p_client uuid) returns void
language plpgsql security definer set search_path=public as $$
declare i public.client_intakes;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  perform 1 from public.clients where id = p_client for update;
  if public.intake_done(p_client) then raise exception 'ANAMNESE_EM_DIA'; end if;
  select * into i from public.client_intakes where client_id = p_client and status = 'draft';
  if i.id is null then
    insert into public.client_intakes(client_id, requested_by) values (p_client, auth.uid()) returning * into i;
  end if;
  if i.reminded_at > now() - interval '12 hours' then raise exception 'LEMBRETE_RECENTE'; end if;
  update public.client_intakes set reminded_at = now() where id = i.id;
  insert into public.app_notices(client_id, kind, title, body, url)
  values (p_client, 'anamnese', 'Sua anamnese está esperando', 'Leva poucos minutos. Responda e assine para continuar agendando.', '/aluno/anamnese');
end $$;

-- Desfaz um pedido feito por engano. Só vale para quem já tem uma anamnese concluída.
create function public.cancel_intake_request(p_client uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  perform 1 from public.clients where id = p_client for update;
  if not exists(select 1 from public.client_intakes where client_id = p_client and status = 'completed') then raise exception 'DADOS_INVALIDOS'; end if;
  delete from public.app_notices where client_id = p_client and kind = 'anamnese'
    and created_at >= (select created_at from public.client_intakes where client_id = p_client and status = 'draft');
  delete from public.client_intakes where client_id = p_client and status = 'draft';
end $$;

revoke execute on function public.health_keep(), public.health_no_truncate() from public, anon, authenticated;
revoke execute on function public.request_intake(uuid), public.remind_intake(uuid), public.cancel_intake_request(uuid) from public, anon;
grant execute on function public.request_intake(uuid), public.remind_intake(uuid), public.cancel_intake_request(uuid) to authenticated;
commit;
