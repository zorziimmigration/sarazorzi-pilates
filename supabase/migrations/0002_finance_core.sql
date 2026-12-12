-- Financeiro gerencial: aplicar depois de 0001_mvp.sql, inicialmente em homologação.
begin;
create table public.finance_categories (
  code text primary key,
  label text not null,
  kind text not null check (kind in ('revenue','deduction','direct_cost','operating_expense','depreciation','financial_income','financial_expense','profit_tax','investment','owner_draw','capital_in','loan_in','loan_principal')),
  cash_direction smallint not null check (cash_direction in (-1,0,1))
);
insert into public.finance_categories values
('monthly_fee','Mensalidades','revenue',1),
('single_class','Aulas avulsas e experimentais','revenue',1),
('other_revenue','Outras receitas operacionais','revenue',1),
('revenue_tax','Tributos sobre faturamento','deduction',-1),
('class_material','Materiais das aulas','direct_cost',-1),
('equipment_service','Manutenção de equipamentos','direct_cost',-1),
('rent','Aluguel','operating_expense',-1),
('condo','Condomínio e IPTU','operating_expense',-1),
('electricity','Energia elétrica','operating_expense',-1),
('water','Água','operating_expense',-1),
('internet','Internet e telefone','operating_expense',-1),
('coffee','Café e recepção','operating_expense',-1),
('candy','Bombons','operating_expense',-1),
('toilet_paper','Papel higiênico e higiene','operating_expense',-1),
('cleaning','Limpeza','operating_expense',-1),
('payroll','Pessoal e encargos','operating_expense',-1),
('owner_salary','Pró-labore','operating_expense',-1),
('accounting','Contabilidade','operating_expense',-1),
('marketing','Marketing','operating_expense',-1),
('software','Sistemas e licenças','operating_expense',-1),
('other_expense','Outras despesas operacionais','operating_expense',-1),
('depreciation','Depreciação e amortização','depreciation',0),
('interest_income','Receitas financeiras','financial_income',1),
('bank_fees','Taxas bancárias e juros','financial_expense',-1),
('profit_tax','Tributos sobre lucro','profit_tax',-1),
('asset_purchase','Compra de ativos e equipamentos','investment',-1),
('owner_draw','Distribuição de lucro / retirada','owner_draw',-1),
('capital_in','Aporte de capital','capital_in',1),
('loan_in','Empréstimo recebido','loan_in',1),
('loan_principal','Amortização de empréstimo (principal)','loan_principal',-1);

create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  category_code text not null references public.finance_categories(code),
  client_id uuid references public.clients(id) on delete restrict,
  description text not null check (length(trim(description)) between 1 and 200),
  competence date not null,
  due_on date not null,
  amount_cents bigint not null check (amount_cents between 1 and 100000000000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (category_code <> 'monthly_fee' or (client_id is not null and extract(day from competence)=1))
);
create unique index finance_monthly_fee_once on public.finance_entries(client_id, competence)
 where category_code='monthly_fee';
create index finance_entries_competence on public.finance_entries(competence);

create table public.finance_settlements (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.finance_entries(id) on delete restrict,
  amount_cents bigint not null check (amount_cents between 1 and 100000000000),
  paid_on date not null,
  method text not null check(method in ('pix','dinheiro','transferencia','cartao','outro')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index finance_settlements_entry on public.finance_settlements(entry_id);
create index finance_settlements_date on public.finance_settlements(paid_on);

alter table public.finance_categories enable row level security;
alter table public.finance_entries enable row level security;
alter table public.finance_settlements enable row level security;
create policy finance_categories_master on public.finance_categories for select to authenticated using (public.is_master());
create policy finance_entries_master on public.finance_entries for select to authenticated using (public.is_master());
create policy finance_settlements_master on public.finance_settlements for select to authenticated using (public.is_master());
revoke all on public.finance_categories, public.finance_entries, public.finance_settlements from anon, authenticated;
grant select on public.finance_categories, public.finance_entries, public.finance_settlements to authenticated;

-- Geração explícita para o mês corrente: não altera valores históricos.
create function public.finance_generate_month() returns integer
language plpgsql security definer set search_path = public as $$
declare m date := date_trunc('month',now() at time zone 'America/Sao_Paulo')::date;
n integer;
begin
  if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
  insert into finance_entries(category_code,client_id,description,competence,due_on,amount_cents,created_by)
  select 'monthly_fee', c.id, 'Mensalidade — ' || coalesce(nullif(trim(c.full_name),''),'Aluno'),
    m, m + (least(c.due_day,extract(day from (m + interval '1 month - 1 day'))::integer)-1),
    c.monthly_fee_cents, auth.uid()
  from clients c where c.status='ativo' and c.monthly_fee_cents>0 and c.due_day is not null
    and c.joined_on < (m + interval '1 month')::date
  on conflict (client_id,competence) where category_code='monthly_fee' do nothing;
  get diagnostics n = row_count;
  insert into audit_logs(actor,action,entity,details)
  values(auth.uid(),'finance_generate_month','finance_entries',jsonb_build_object('month',m,'count',n));
  return n;
end $$;

create function public.finance_add_entry(p_category text,p_description text,p_competence date,p_due date,p_amount bigint)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
  if p_category='monthly_fee' then raise exception 'USE_GERACAO_MENSAL'; end if;
  insert into finance_entries(category_code,description,competence,due_on,amount_cents,created_by)
  values(p_category,trim(p_description),p_competence,p_due,p_amount,auth.uid()) returning id into v_id;
  insert into audit_logs(actor,action,entity,entity_id) values(auth.uid(),'finance_add_entry','finance_entries',v_id);
  return v_id;
end $$;

-- A trava da linha impede recebimentos/pagamentos acima do valor devido em concorrência.
create function public.finance_settle(p_entry uuid,p_amount bigint,p_paid_on date,p_method text)
returns uuid language plpgsql security definer set search_path = public as $$
declare e finance_entries; d smallint; paid bigint; v_id uuid;
begin
  if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
  select * into e from finance_entries where id=p_entry for update;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  select cash_direction into d from finance_categories where code=e.category_code;
  if d=0 then raise exception 'SEM_MOVIMENTO_CAIXA'; end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'DATA_FUTURA';
  end if;
  select coalesce(sum(amount_cents),0) into paid from finance_settlements where entry_id=p_entry;
  if p_amount is null or p_amount<=0 or p_amount>e.amount_cents-paid then raise exception 'VALOR_INVALIDO'; end if;
  insert into finance_settlements(entry_id,amount_cents,paid_on,method,created_by)
  values(p_entry,p_amount,p_paid_on,p_method,auth.uid()) returning id into v_id;
  insert into audit_logs(actor,action,entity,entity_id) values(auth.uid(),'finance_settle','finance_settlements',v_id);
  return v_id;
end $$;

-- Competência para DRE; data efetiva do pagamento para caixa.
create function public.finance_summary(p_month date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m date := date_trunc('month',p_month)::date;
n date := (m+interval '1 month')::date;
result jsonb;
begin
  if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
  if p_month is null then raise exception 'DATA_INVALIDA'; end if;
  with period as (
    select e.*,c.kind,c.cash_direction,c.label,
      coalesce((select sum(s.amount_cents) from finance_settlements s where s.entry_id=e.id),0) as settled
    from finance_entries e join finance_categories c on c.code=e.category_code
    where e.competence>=m and e.competence<n
  ), totals as (
    select coalesce(sum(amount_cents) filter(where kind='revenue'),0) gross,
      coalesce(sum(amount_cents) filter(where kind='deduction'),0) deductions,
      coalesce(sum(amount_cents) filter(where kind='direct_cost'),0) direct_cost,
      coalesce(sum(amount_cents) filter(where kind='operating_expense'),0) operating_expense,
      coalesce(sum(amount_cents) filter(where kind='depreciation'),0) depreciation,
      coalesce(sum(amount_cents) filter(where kind='financial_income'),0) financial_income,
      coalesce(sum(amount_cents) filter(where kind='financial_expense'),0) financial_expense,
      coalesce(sum(amount_cents) filter(where kind='profit_tax'),0) profit_tax,
      coalesce(sum(amount_cents) filter(where category_code='owner_salary'),0) owner_salary,
      coalesce(sum(amount_cents) filter(where category_code='monthly_fee'),0) fee_expected,
      coalesce(sum(settled) filter(where category_code='monthly_fee'),0) fee_received,
      coalesce(sum(amount_cents-settled) filter(where category_code='monthly_fee' and due_on<(now() at time zone 'America/Sao_Paulo')::date),0) fee_overdue
    from period
  ), cash as (
    select coalesce(sum(s.amount_cents) filter(where c.cash_direction=1),0) cash_in,
      coalesce(sum(s.amount_cents) filter(where c.cash_direction=-1),0) cash_out
    from finance_settlements s join finance_entries e on e.id=s.entry_id
      join finance_categories c on c.code=e.category_code
    where s.paid_on>=m and s.paid_on<n
  ), categories as (
    select category_code,label,kind,sum(amount_cents) as total from period group by 1,2,3
  ), rows as (
    select id,description,category_code,label,kind,cash_direction,competence,due_on,amount_cents,settled
    from period order by due_on,id limit 100
  )
  select to_jsonb(totals)||to_jsonb(cash)||jsonb_build_object(
    'categories',coalesce((select jsonb_agg(to_jsonb(categories) order by total desc) from categories),'[]'::jsonb),
    'entries',coalesce((select jsonb_agg(to_jsonb(rows) order by due_on,id) from rows),'[]'::jsonb),
    'entry_count',(select count(*) from period))
  into result from totals cross join cash;
  return result;
end $$;

revoke execute on function public.finance_generate_month(), public.finance_add_entry(text,text,date,date,bigint),
  public.finance_settle(uuid,bigint,date,text),public.finance_summary(date) from public,anon;
grant execute on function public.finance_generate_month(), public.finance_add_entry(text,text,date,date,bigint),
  public.finance_settle(uuid,bigint,date,text),public.finance_summary(date) to authenticated;
commit;
