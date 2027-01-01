-- Valores do contrato lidos da tabela de planos (Gestão → Serviços → Serviços e valores), pedido em 25/12/2026.
-- Quem ainda vai assinar vê o preço atual; quem assinou guarda, no retrato da assinatura, os valores da época.
-- Compatível com a versão anterior do app: aplicar antes de publicar o código novo.
begin;

create or replace function public.my_contract_data() returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('aluno',coalesce(full_name,email::text),'semanal',weekly_sessions,'mensalidade',monthly_fee_cents,'vencimento',coalesce(due_day,10),'inicio',joined_on,
  'planos',(select jsonb_object_agg(p.weekly_sessions,p.price_cents) from public.studio_plans p))
 from public.clients where id=public.my_client_id();
$$;

-- p_seen: dados que estavam na tela. Se algum mudou enquanto o aluno lia, ele precisa ler de novo antes de assinar.
drop function public.sign_term(int,text,text,boolean,text);
create function public.sign_term(p_version int,p_name text,p_cpf text,p_guardian boolean,p_signature text,p_seen jsonb default null) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id(); snap jsonb; cpf text:=regexp_replace(coalesce(p_cpf,''),'\D','','g'); body text;
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 perform 1 from public.studio_plans for share;
 perform 1 from public.clients where id=c for update;
 if p_version is distinct from public.current_term_version() then raise exception 'TERMO_ATUALIZADO'; end if;
 if public.term_ok(c) then return; end if;
 if not public.cpf_valid(cpf) then raise exception 'CPF_INVALIDO'; end if;
 if length(trim(coalesce(p_name,'')))<5 or p_signature is null or length(p_signature)<20 then raise exception 'ASSINATURA_INCOMPLETA'; end if;
 snap:=public.my_contract_data();
 if p_seen is not null and p_seen<>snap then raise exception 'TERMO_ATUALIZADO'; end if;
 select t.body into body from public.studio_terms t where version=p_version;
 insert into public.term_acceptances(client_id,version,signer_name,signer_cpf,is_guardian,signature,snapshot,user_id,document_hash)
 values(c,p_version,trim(p_name),cpf,coalesce(p_guardian,false),p_signature,snap,auth.uid(),
  encode(sha256(convert_to(body||snap::text||trim(p_name)||cpf||p_signature,'UTF8')),'hex'));
 insert into public.staff_alerts(kind,client_id,title,body,link)
 values('term',c,public.client_label(c)||' assinou o contrato','Versão '||p_version||'. A cópia está na página do aluno.','/master/alunos/'||c||'?aba=contrato');
end $$;
revoke execute on function public.sign_term(int,text,text,boolean,text,jsonb) from public,anon;
grant execute on function public.sign_term(int,text,text,boolean,text,jsonb) to authenticated;

-- Preço novo também vale para quem nunca assinou e está no valor da tabela. Valor combinado à parte não muda.
create function public.plan_price_changed() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 update public.clients c set monthly_fee_cents=new.price_cents
  where c.weekly_sessions=new.weekly_sessions and c.monthly_fee_cents=old.price_cents and c.status<>'cancelado'
   and not exists(select 1 from public.term_acceptances a where a.client_id=c.id);
 return null;
end $$;
revoke execute on function public.plan_price_changed() from public,anon,authenticated;
create trigger plans_price after update of price_cents on public.studio_plans for each row
 when (new.price_cents is distinct from old.price_cents) execute function public.plan_price_changed();

-- Minuta: troca os valores fixos pelos campos automáticos. Trechos já editados ficam como estão.
update public.studio_term_draft set updated_at=now(),body=replace(replace(replace(replace(body,
 'Plano 1x por semana, 4 aulas por mês: R$ 250,00.','Plano 1x por semana, 4 aulas por mês: {PLANO1X}.'),
 'Plano 2x por semana, 8 aulas por mês: R$ 380,00.','Plano 2x por semana, 8 aulas por mês: {PLANO2X}.'),
 'Plano 3x por semana, 12 aulas por mês: R$ 500,00.','Plano 3x por semana, 12 aulas por mês: {PLANO3X}.'),
 'Exemplo: no plano de R$ 250,00 com 4 aulas, quem fez 1 aula e cancela tem 3 aulas por concluir, no valor de R$ 187,50. A multa é de R$ 56,25.',
 'Exemplo: no plano de {PLANO1X} com 4 aulas, quem fez 1 aula e cancela tem 3 aulas por concluir, no valor de {EXEMPLOSALDO}. A multa é de {EXEMPLOMULTA}.');
commit;
