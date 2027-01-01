-- Mini Anamnese Fisioterapêutica preenchida pelo aluno no primeiro acesso.
-- LGPD: dado sensível de saúde. O aluno NÃO tem acesso direto à tabela:
-- lê/grava apenas o próprio rascunho por funções (security definer).
-- Master e Admin (Sara) leem tudo e registram observações profissionais.
-- Histórico: cada (re)avaliação é uma linha nova; nada é sobrescrito após concluída.
begin;

create table public.client_intakes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','completed')),
  answers jsonb not null default '{}'::jsonb,
  step smallint not null default 0,
  consent boolean not null default false,
  requested_by uuid references auth.users(id),   -- preenchido quando a Sara pede reavaliação
  physio_notes text,                              -- observações da fisioterapeuta (privado)
  notes_updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index client_intakes_client on public.client_intakes(client_id, created_at desc);
-- no máximo um rascunho aberto por aluno
create unique index client_intakes_one_draft on public.client_intakes(client_id) where status = 'draft';

alter table public.client_intakes enable row level security;
revoke all on public.client_intakes from anon, authenticated;
grant select, insert, update, delete on public.client_intakes to authenticated;
create policy intakes_operator on public.client_intakes for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());

-- Validação de conclusão (também usada no front). Retorna null se ok, senão a mensagem.
create function public.intake_error(a jsonb) returns text
language plpgsql immutable set search_path=public as $$
declare
  r jsonb; k text; h jsonb;
  sided text[] := array['ombros','bracos','cotovelos','punhos_maos','quadril','gluteos','coxas','joelhos','panturrilhas','tornozelos','pes'];
  valid text[] := array['cabeca','pescoco','ombros','bracos','cotovelos','punhos_maos','cervical','toracica','lombar','quadril','gluteos','coxas','joelhos','panturrilhas','tornozelos','pes','outra'];
begin
  if coalesce((a->>'no_pain')::boolean, false) then
    null;
  else
    if coalesce(jsonb_typeof(a->'regions'),'') <> 'array' or jsonb_array_length(a->'regions') = 0 then
      return 'Selecione onde sente dor ou marque "Não sinto dores".';
    end if;
    for r in select * from jsonb_array_elements(a->'regions') loop
      if not (r->>'id' = any(valid)) then return 'Região inválida.'; end if;
      if r->>'id' = any(sided) and coalesce(r->>'side','') not in ('D','E','A') then
        return 'Informe o lado (direito, esquerdo ou ambos) de cada região.';
      end if;
      if (r->>'intensity') is null or (r->>'intensity')::int not between 0 and 10 then
        return 'Informe a intensidade da dor de cada região.';
      end if;
      if r->>'id' = 'outra' and length(trim(coalesce(a->>'other_region',''))) < 3 then
        return 'Descreva onde você sente dor ou desconforto.';
      end if;
    end loop;
    if coalesce(jsonb_typeof(a->'when'),'') <> 'array' or jsonb_array_length(a->'when') = 0 then return 'Informe quando sente dor.'; end if;
    if (a->'when') ? 'outros' and length(trim(coalesce(a->>'when_other',''))) < 2 then return 'Descreva quando sente dor.'; end if;
    if coalesce(a->>'duration','') not in ('lt_week','to_month','1_3m','3_6m','6_12m','gt_year') then return 'Informe há quanto tempo sente os sintomas.'; end if;
    if coalesce(jsonb_typeof(a->'symptoms'),'') <> 'array' or jsonb_array_length(a->'symptoms') = 0 then return 'Informe os sintomas.'; end if;
    if (a->'symptoms') ? 'outros' and length(trim(coalesce(a->>'symptoms_other',''))) < 2 then return 'Descreva os outros sintomas.'; end if;
  end if;
  foreach k in array array['lesao','hernia','cirurgia','restricao','acidente','dificuldade','fisio'] loop
    h := a->'history'->k;
    if h is null or coalesce(h->>'answer','') not in ('sim','nao','prefiro') then return 'Responda todas as perguntas do histórico de saúde.'; end if;
  end loop;
  if coalesce(jsonb_typeof(a->'goals'),'') <> 'array' or jsonb_array_length(a->'goals') = 0 then return 'Escolha ao menos um objetivo.'; end if;
  if (a->'goals') ? 'outros' and length(trim(coalesce(a->>'goals_other',''))) < 2 then return 'Descreva o seu objetivo.'; end if;
  return null;
end $$;

-- A anamnese mais recente do aluno está concluída?
create function public.intake_done(p_client uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select coalesce((select status = 'completed' from public.client_intakes
    where client_id = p_client order by created_at desc limit 1), false);
$$;

-- Status / rascunho do próprio aluno
create function public.my_intake() returns jsonb
language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'done', public.intake_done(public.my_client_id()),
    'answers', d.answers, 'step', d.step)
  from (select 1) x
  left join lateral (select answers, step from public.client_intakes
    where client_id = public.my_client_id() and status = 'draft' limit 1) d on true
  where public.my_client_id() is not null;
$$;

-- Salvamento automático do rascunho
create function public.save_intake_draft(p_answers jsonb, p_step int) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid := public.my_client_id();
begin
  if c is null then raise exception 'sem acesso'; end if;
  if octet_length(p_answers::text) > 20000 then raise exception 'respostas muito longas'; end if;
  update public.client_intakes set answers = p_answers, step = greatest(0, least(p_step, 20)), updated_at = now()
    where client_id = c and status = 'draft';
  if not found then
    insert into public.client_intakes(client_id, answers, step) values (c, p_answers, greatest(0, least(p_step, 20)));
  end if;
end $$;

-- Conclusão: valida no backend antes de marcar como concluída
create function public.submit_intake(p_answers jsonb, p_consent boolean) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid := public.my_client_id(); err text;
begin
  if c is null then raise exception 'sem acesso'; end if;
  if not coalesce(p_consent, false) then raise exception 'INTAKE: É preciso autorizar o uso dos dados de saúde.'; end if;
  if octet_length(p_answers::text) > 20000 then raise exception 'INTAKE: respostas muito longas'; end if;
  err := public.intake_error(p_answers);
  if err is not null then raise exception 'INTAKE: %', err; end if;
  perform public.save_intake_draft(p_answers, 99);
  update public.client_intakes set status = 'completed', consent = true, completed_at = now(), updated_at = now()
    where client_id = c and status = 'draft';
end $$;

-- Sem anamnese concluída, o aluno não consegue agendar (proteção no banco).
create function public.bookings_require_intake() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if new.client_id = public.my_client_id() and not public.intake_done(new.client_id) then
    raise exception 'ANAMNESE_PENDENTE: conclua a mini anamnese antes de agendar.';
  end if;
  return new;
end $$;
create trigger bookings_require_intake before insert on public.bookings
  for each row execute function public.bookings_require_intake();

revoke execute on function public.intake_done(uuid), public.my_intake(), public.save_intake_draft(jsonb,int),
  public.submit_intake(jsonb,boolean), public.bookings_require_intake() from public, anon;
grant execute on function public.intake_done(uuid), public.my_intake(), public.save_intake_draft(jsonb,int),
  public.submit_intake(jsonb,boolean), public.intake_error(jsonb) to authenticated;

commit;
