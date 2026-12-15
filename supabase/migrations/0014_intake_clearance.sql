-- Pergunta obrigatória: liberação médica para atividade física; sexo do aluno para o boneco.
begin;

create or replace function public.intake_error(a jsonb) returns text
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
  foreach k in array array['lesao','hernia','cirurgia','restricao','acidente','dificuldade','fisio','trauma','mudanca','medicamento','gestante'] loop
    h := a->'history'->k;
    if h is null or coalesce(h->>'answer','') not in ('sim','nao','prefiro') then return 'Responda todas as perguntas do histórico de saúde.'; end if;
  end loop;
  if coalesce(jsonb_typeof(a->'conditions'),'') <> 'array' or jsonb_array_length(a->'conditions') = 0 then return 'Marque suas condições de saúde (ou "Nenhuma").'; end if;
  if (a->'conditions') ? 'outros' and length(trim(coalesce(a->>'conditions_other',''))) < 2 then return 'Descreva as outras condições de saúde.'; end if;
  if coalesce(a->>'clearance','') not in ('sim','nao','nao_sei') then return 'Informe se está liberado(a) pelo médico para atividade física.'; end if;
  if coalesce(a->>'activity','') not in ('sedentario','1_2','3_mais')
    or coalesce(a->>'sleep','') not in ('bom','regular','ruim')
    or coalesce(a->>'smoker','') not in ('nao','sim','ex')
    or coalesce(a->>'work','') not in ('sentado','em_pe','esforco','misto','nao') then
    return 'Responda as perguntas sobre seus hábitos.';
  end if;
  if coalesce(jsonb_typeof(a->'goals'),'') <> 'array' or jsonb_array_length(a->'goals') = 0 then return 'Escolha ao menos um objetivo.'; end if;
  if (a->'goals') ? 'outros' and length(trim(coalesce(a->>'goals_other',''))) < 2 then return 'Descreva o seu objetivo.'; end if;
  return null;
end $$;

commit;

-- Sexo do aluno (define o boneco feminino/masculino do mapa de dor).
begin;
alter table public.clients add column if not exists sex text check (sex in ('F','M'));
-- O aluno não lê a tabela clients: só o próprio sexo, por função.
create or replace function public.my_sex() returns text
language sql stable security definer set search_path=public as $$
  select sex from public.clients where id = public.my_client_id();
$$;
revoke execute on function public.my_sex() from public, anon;
grant execute on function public.my_sex() to authenticated;
commit;
