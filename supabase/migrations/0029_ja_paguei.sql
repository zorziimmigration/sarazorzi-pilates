-- "Já paguei": o aluno avisa, a Sara recebe a notificação, confere no banco e confirma.
-- O aviso não altera o financeiro. A baixa continua sendo só da administração, por finance_settle.
begin;
create table public.payment_reports (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.finance_entries(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  status text not null default 'aguardando' check (status in ('aguardando','confirmado','recusado')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id)
);
create unique index payment_reports_open on public.payment_reports(entry_id) where status='aguardando';
create index payment_reports_client on public.payment_reports(client_id);
alter table public.payment_reports enable row level security;
revoke all on public.payment_reports from public, anon, authenticated;
grant select on public.payment_reports to authenticated;
create policy payment_reports_read on public.payment_reports for select to authenticated
  using (public.is_studio_operator() or client_id=public.my_client_id());

create function public.month_label(p date) returns text
language sql immutable set search_path=public as $$
 select (array['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'])[extract(month from p)::int]||' de '||extract(year from p)::int
$$;
revoke execute on function public.month_label(date) from public, anon, authenticated;

-- Aluno: avisa que pagou a mensalidade do mês. Tocar duas vezes não gera dois avisos.
create function public.report_payment(p_competence date) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id(); e public.finance_entries; due bigint; r uuid;
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 select * into e from public.finance_entries where client_id=c and category_code='monthly_fee' and competence=p_competence for update;
 if not found then raise exception 'DADOS_INVALIDOS'; end if;
 due:=e.amount_cents-coalesce((select sum(amount_cents) from public.finance_settlements where entry_id=e.id),0);
 if due<=0 then raise exception 'JA_PAGO'; end if;
 if (select count(*) from public.payment_reports where entry_id=e.id and created_at>now()-interval '24 hours')>=5 then raise exception 'MUITOS_AVISOS'; end if;
 insert into public.payment_reports(entry_id,client_id) values(e.id,c) on conflict do nothing returning id into r;
 if r is null then return; end if;
 insert into public.staff_alerts(kind,client_id,title,body,link)
 values('payment',c,public.client_label(c)||' avisou que pagou',
  'Mensalidade de '||public.month_label(e.competence)||', R$ '||translate(to_char(due/100.0,'FM999,999,990.00'),',.','.,')||'. Confira no banco e confirme.',
  '/master/financeiro#conferir');
end $$;

-- Toda baixa na mensalidade encerra o aviso aberto, tanto pela conferência quanto pelo lançamento comum.
create function public.close_payment_report() returns trigger
language plpgsql security definer set search_path=public as $$
declare r public.payment_reports;
begin
 update public.payment_reports set status='confirmado',resolved_at=now(),resolved_by=auth.uid()
  where entry_id=new.entry_id and status='aguardando' returning * into r;
 if found then
  insert into public.app_notices(client_id,kind,title,body,url)
  select r.client_id,'pagamento','Pagamento confirmado','A Sara confirmou o seu pagamento de '||public.month_label(e.competence)||'. Obrigada!','/aluno/pagamentos'
  from public.finance_entries e where e.id=r.entry_id;
 end if;
 return null;
end $$;
create trigger settlements_close_report after insert on public.finance_settlements for each row execute function public.close_payment_report();

-- Sara: confirma o valor que entrou, ou avisa que não encontrou.
create function public.answer_payment_report(p_id uuid,p_found boolean,p_amount bigint default null) returns void
language plpgsql security definer set search_path=public as $$
declare r public.payment_reports;
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 select * into r from public.payment_reports where id=p_id;
 if not found then raise exception 'DADOS_INVALIDOS'; end if;
 -- mesma ordem de bloqueio de report_payment e finance_settle: primeiro a mensalidade
 perform 1 from public.finance_entries where id=r.entry_id for update;
 if not exists(select 1 from public.payment_reports where id=p_id and status='aguardando') then raise exception 'JA_CONFERIDO'; end if;
 if p_found then
  -- a data é a do aviso, que é quando o aluno pagou
  perform public.finance_settle(r.entry_id,p_amount,(r.created_at at time zone 'America/Sao_Paulo')::date,'pix');
 else
  update public.payment_reports set status='recusado',resolved_at=now(),resolved_by=auth.uid() where id=p_id;
  insert into public.app_notices(client_id,kind,title,body,url)
  select r.client_id,'pagamento','Pagamento não localizado','A Sara ainda não encontrou o pagamento de '||public.month_label(e.competence)||'. Envie o comprovante para ela.','/aluno/pagamentos'
  from public.finance_entries e where e.id=r.entry_id;
 end if;
end $$;

-- Aluno: situação do último aviso de cada mensalidade.
create function public.my_payment_reports() returns table(competence date,status text)
language sql stable security definer set search_path=public as $$
 select distinct on (e.competence) e.competence,r.status from public.payment_reports r join public.finance_entries e on e.id=r.entry_id
 where r.client_id=public.my_client_id() order by e.competence,r.created_at desc
$$;

revoke execute on function public.close_payment_report() from public,anon,authenticated;
revoke execute on function public.report_payment(date),public.answer_payment_report(uuid,boolean,bigint),public.my_payment_reports() from public,anon;
grant execute on function public.report_payment(date),public.answer_payment_report(uuid,boolean,bigint),public.my_payment_reports() to authenticated;
commit;
