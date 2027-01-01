-- Primeiro acesso: o aluno escolhe o plano (aulas e mensalidade) antes de ler e assinar o contrato. Pedido em 25/12/2026.
-- Preços da tabela de planos. Valor que a Sara combinou à parte aparece como opção e não se perde se o aluno olhar outro plano.
begin;

alter table public.clients
 add column plan_chosen_at timestamptz,
 add column plan_agreed jsonb; -- {semanal, preco} combinado fora da tabela, guardado quando o aluno escolhe outro plano

-- Valor combinado: o que está na ficha e não bate com a tabela; senão, o que ficou guardado.
create function public.plan_agreed_of(c public.clients) returns jsonb
language sql stable security definer set search_path=public as $$
 select case when (c.weekly_sessions is not null or c.monthly_fee_cents is not null)
   and not exists(select 1 from public.studio_plans p where p.weekly_sessions=c.weekly_sessions and (c.monthly_fee_cents is null or p.price_cents=c.monthly_fee_cents))
  then jsonb_build_object('semanal',c.weekly_sessions,'preco',c.monthly_fee_cents) else c.plan_agreed end;
$$;

create function public.my_plan_options() returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object(
  'escolhido',c.plan_chosen_at is not null,
  'aberto',not exists(select 1 from public.term_acceptances a where a.client_id=c.id),
  'atual',case when c.weekly_sessions is null and c.monthly_fee_cents is null then null else jsonb_build_object('semanal',c.weekly_sessions) end,
  'opcoes',(select coalesce(jsonb_agg(o order by (o->>'semanal')::int nulls first),'[]') from (
    select jsonb_build_object('semanal',p.weekly_sessions,'preco',p.price_cents,'combinado',false) o from public.studio_plans p
     where g is null or p.weekly_sessions is distinct from (g->>'semanal')::int
    union all select g||jsonb_build_object('combinado',true) where g is not null) x))
 from public.clients c cross join lateral (select public.plan_agreed_of(c) g) k where c.id=public.my_client_id();
$$;

-- p_price: valor que estava na tela. Se a Sara mudou o preço nesse meio tempo, o aluno vê o novo antes de escolher.
create function public.choose_my_plan(p_weekly int,p_price bigint) returns void
language plpgsql security definer set search_path=public as $$
declare c public.clients; g jsonb; price bigint;
begin
 if public.my_client_id() is null then raise exception 'ACESSO_NEGADO'; end if;
 perform 1 from public.studio_plans for share;
 select * into c from public.clients where id=public.my_client_id() for update;
 if exists(select 1 from public.term_acceptances a where a.client_id=c.id) then raise exception 'PLANO_FECHADO'; end if;
 g:=public.plan_agreed_of(c);
 if g is not null and (g->>'semanal')::int is not distinct from p_weekly then price:=(g->>'preco')::bigint;
 else
  select price_cents into price from public.studio_plans where weekly_sessions=p_weekly;
  if not found then raise exception 'PLANO_ATUALIZADO'; end if;
 end if;
 if price is distinct from p_price then raise exception 'PLANO_ATUALIZADO'; end if;
 perform set_config('app.escolha_plano','sim',true);
 update public.clients set weekly_sessions=p_weekly,monthly_fee_cents=price,plan_agreed=g,plan_chosen_at=now() where id=c.id;
 perform set_config('app.escolha_plano','',true);
end $$;

-- A Sara mudou o plano ou o valor na ficha: vale o que ela definiu, e o combinado antigo sai.
create function public.plan_agreed_reset() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if pg_trigger_depth()=1 and coalesce(current_setting('app.escolha_plano',true),'')<>'sim' then new.plan_agreed:=null; end if;
 return new;
end $$;
create trigger clients_plan_agreed before update of weekly_sessions,monthly_fee_cents on public.clients for each row
 when (new.weekly_sessions is distinct from old.weekly_sessions or new.monthly_fee_cents is distinct from old.monthly_fee_cents) execute function public.plan_agreed_reset();

-- Primeira assinatura só depois da escolha. O aviso para a Sara diz qual plano o aluno assinou.
create or replace function public.sign_term(p_version int,p_name text,p_cpf text,p_guardian boolean,p_signature text,p_seen jsonb default null) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id(); snap jsonb; cpf text:=regexp_replace(coalesce(p_cpf,''),'\D','','g'); body text;
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 perform 1 from public.studio_plans for share;
 perform 1 from public.clients where id=c for update;
 if p_version is distinct from public.current_term_version() then raise exception 'TERMO_ATUALIZADO'; end if;
 if public.term_ok(c) then return; end if;
 if exists(select 1 from public.clients where id=c and plan_chosen_at is null) and not exists(select 1 from public.term_acceptances where client_id=c) then raise exception 'ESCOLHA_PLANO'; end if;
 if not public.cpf_valid(cpf) then raise exception 'CPF_INVALIDO'; end if;
 if length(trim(coalesce(p_name,'')))<5 or p_signature is null or length(p_signature)<20 then raise exception 'ASSINATURA_INCOMPLETA'; end if;
 snap:=public.my_contract_data();
 if p_seen is not null and p_seen<>snap then raise exception 'TERMO_ATUALIZADO'; end if;
 select t.body into body from public.studio_terms t where version=p_version;
 insert into public.term_acceptances(client_id,version,signer_name,signer_cpf,is_guardian,signature,snapshot,user_id,document_hash)
 values(c,p_version,trim(p_name),cpf,coalesce(p_guardian,false),p_signature,snap,auth.uid(),
  encode(sha256(convert_to(body||snap::text||trim(p_name)||cpf||p_signature,'UTF8')),'hex'));
 insert into public.staff_alerts(kind,client_id,title,body,link)
 values('term',c,public.client_label(c)||' assinou o contrato',coalesce('Plano de '||(snap->>'semanal')||'x por semana. ','')||'Versão '||p_version||'. A cópia está na página do aluno.','/master/alunos/'||c||'?aba=contrato');
end $$;

revoke execute on function public.plan_agreed_of(public.clients),public.my_plan_options(),public.choose_my_plan(int,bigint),public.plan_agreed_reset() from public,anon,authenticated;
grant execute on function public.my_plan_options(),public.choose_my_plan(int,bigint) to authenticated;
commit;
