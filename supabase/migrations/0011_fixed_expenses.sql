-- Despesas fixas mensais (aluguel, energia, contador...) que viram lançamentos do mês com um toque.
begin;
create table if not exists public.finance_fixed_expenses (
  id uuid primary key default gen_random_uuid(),
  category_code text not null references public.finance_categories(code),
  description text not null check (length(trim(description)) between 1 and 200),
  amount_cents bigint not null check (amount_cents between 1 and 100000000000),
  due_day int not null default 10 check (due_day between 1 and 31),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.finance_fixed_expenses enable row level security;
drop policy if exists finance_fixed_operator on public.finance_fixed_expenses;
create policy finance_fixed_operator on public.finance_fixed_expenses for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());
revoke all on public.finance_fixed_expenses from anon, authenticated;
grant select, insert, update, delete on public.finance_fixed_expenses to authenticated;

alter table public.finance_entries add column if not exists fixed_id uuid references public.finance_fixed_expenses(id) on delete set null;
create unique index if not exists finance_fixed_once on public.finance_entries(fixed_id, competence) where fixed_id is not null;

create or replace function public.finance_generate_fixed(p_month date) returns integer
language plpgsql security definer set search_path = public as $$
declare m date := date_trunc('month',p_month)::date; n integer;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  insert into finance_entries(category_code,description,competence,due_on,amount_cents,created_by,fixed_id)
  select f.category_code, f.description, m,
    m + (least(f.due_day, extract(day from (m + interval '1 month - 1 day'))::integer)-1),
    f.amount_cents, auth.uid(), f.id
  from finance_fixed_expenses f where f.active and f.category_code <> 'monthly_fee'
  on conflict (fixed_id, competence) where fixed_id is not null do nothing;
  get diagnostics n = row_count;
  insert into audit_logs(actor,action,entity,details)
  values(auth.uid(),'finance_generate_fixed','finance_entries',jsonb_build_object('month',m,'count',n));
  return n;
end $$;
revoke execute on function public.finance_generate_fixed(date) from public, anon;
grant execute on function public.finance_generate_fixed(date) to authenticated;
commit;
