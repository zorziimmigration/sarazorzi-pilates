-- Three distinct roles: owner, studio administrator, student.
begin;
alter table public.user_roles drop constraint user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check check (role in ('master','admin','student'));
alter table public.settings add column admin_email citext;
alter table public.settings add constraint distinct_staff_emails check (admin_email is null or master_email is null or admin_email<>master_email);

create function public.is_studio_admin() returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.user_roles r join auth.users u on u.id=r.user_id
 join public.settings s on s.id=1
 where r.user_id=auth.uid() and r.role='admin'
 and u.email_confirmed_at is not null and lower(u.email)=lower(s.admin_email::text));
$$;
create function public.is_studio_operator() returns boolean
language sql stable security definer set search_path=public as $$
 select public.is_master() or public.is_studio_admin();
$$;
revoke execute on function public.is_studio_admin(),public.is_studio_operator() from public,anon;
grant execute on function public.is_studio_admin(),public.is_studio_operator() to authenticated;

create or replace function public.my_client_id() returns uuid
language sql stable security definer set search_path=public as $$
 select c.id from public.clients c join auth.users u on u.id=c.user_id
 join public.user_roles r on r.user_id=u.id and r.role='student'
 where c.user_id=auth.uid() and c.access_enabled and u.email_confirmed_at is not null
 and lower(u.email)=lower(c.email::text);
$$;
create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.email_confirmed_at is null or new.email is null then return new; end if;
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if exists(select 1 from public.user_roles where user_id=new.id) then return new; end if;
 perform 1 from public.settings where id=1 for update;
 if exists(select 1 from public.settings where id=1 and lower(master_email::text)=lower(new.email))
 and not exists(select 1 from public.user_roles where role='master') then
  insert into public.user_roles(user_id,role) values(new.id,'master');
  return new;
 end if;
 if exists(select 1 from public.settings where id=1 and lower(admin_email::text)=lower(new.email)) then
  insert into public.user_roles(user_id,role) values(new.id,'admin');
  return new;
 end if;
 update public.clients set user_id=new.id,status=case when status='convidado' then 'ativo' else status end
 where lower(email::text)=lower(new.email) and user_id is null and access_enabled;
 if found then insert into public.user_roles(user_id,role) values(new.id,'student') on conflict do nothing; end if;
 return new;
end $$;
create or replace function public.email_is_authorized(p_email text) returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.clients where email=lower(trim(p_email)) and access_enabled)
 or exists(select 1 from public.settings where master_email=lower(trim(p_email)) or admin_email=lower(trim(p_email)));
$$;

-- Owner only: configure one administrator, or revoke access with NULL.
create function public.set_studio_admin(p_email text) returns void
language plpgsql security definer set search_path=public as $$
declare clean text := nullif(lower(trim(p_email)),''); target uuid; target_role text;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
 if clean is not null then
  if length(clean)>254 or clean !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or exists(select 1 from public.settings where master_email=clean)
     or exists(select 1 from public.clients where email=clean) then raise exception 'DADOS_INVALIDOS'; end if;
  select u.id,r.role into target,target_role from auth.users u left join public.user_roles r on r.user_id=u.id
   where lower(u.email)=clean and u.email_confirmed_at is not null;
  if target_role is not null and target_role<>'admin' then raise exception 'DADOS_INVALIDOS'; end if;
  if target is not null then insert into public.user_roles(user_id,role) values(target,'admin') on conflict do nothing; end if;
 end if;
 update public.settings set admin_email=clean,updated_at=now() where id=1;
 insert into public.audit_logs(actor,action,entity,details)
 values(auth.uid(),'set_studio_admin','settings',jsonb_build_object('enabled',clean is not null));
end $$;
revoke execute on function public.set_studio_admin(text) from public,anon;
grant execute on function public.set_studio_admin(text) to authenticated;
revoke insert,update,delete,truncate on public.user_roles from anon,authenticated;
-- General settings remain owner-only for writes; operator may read and manage schedules.
alter policy settings_master_read on public.settings using(public.is_studio_operator());
alter policy roles_self on public.user_roles using(public.is_master() or (user_id=auth.uid() and
 ((role='admin' and public.is_studio_admin()) or (role='student' and public.my_client_id() is not null))));
alter policy clients_master on public.clients using(public.is_studio_operator()) with check(public.is_studio_operator());
alter policy slots_master on public.time_slots using(public.is_studio_operator()) with check(public.is_studio_operator());
alter policy overrides_master on public.slot_overrides using(public.is_studio_operator()) with check(public.is_studio_operator());
alter policy bookings_read on public.bookings using(public.is_studio_operator() or client_id=public.my_client_id());
alter policy finance_categories_master on public.finance_categories using(public.is_studio_operator());
alter policy finance_entries_master on public.finance_entries using(public.is_studio_operator());
alter policy finance_settlements_master on public.finance_settlements using(public.is_studio_operator());
-- Audit logs and identity settings retain the original owner-only policies.

create or replace function public.finance_generate_month() returns integer
language plpgsql security definer set search_path = public as $$
declare m date := date_trunc('month',now() at time zone 'America/Sao_Paulo')::date;
n integer;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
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

create or replace function public.finance_add_entry(p_category text,p_description text,p_competence date,p_due date,p_amount bigint)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  if p_category='monthly_fee' then raise exception 'USE_GERACAO_MENSAL'; end if;
  insert into finance_entries(category_code,description,competence,due_on,amount_cents,created_by)
  values(p_category,trim(p_description),p_competence,p_due,p_amount,auth.uid()) returning id into v_id;
  insert into audit_logs(actor,action,entity,entity_id) values(auth.uid(),'finance_add_entry','finance_entries',v_id);
  return v_id;
end $$;

create or replace function public.finance_settle(p_entry uuid,p_amount bigint,p_paid_on date,p_method text)
returns uuid language plpgsql security definer set search_path = public as $$
declare e finance_entries; d smallint; paid bigint; v_id uuid;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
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

create or replace function public.finance_summary(p_month date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m date := date_trunc('month',p_month)::date;
n date := (m+interval '1 month')::date;
result jsonb;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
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

create or replace function public.book_class(p_date date,p_time time,p_client uuid default null,p_key text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare c uuid; cap int; n int; b public.bookings; id_new uuid; cfg public.settings;
 master boolean; start_at timestamp; end_at timestamp;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 master:=public.is_studio_operator();
 c:=case when master then p_client else public.my_client_id() end;
 if c is null or (not master and p_client is not null and p_client<>c)
 or not exists(select 1 from public.clients where id=c and status in ('convidado','experimental','ativo')
 and (master or access_enabled)) then raise exception 'ACESSO_NEGADO'; end if;
 if p_date is null or p_time is null or length(coalesce(p_key,''))>128 then raise exception 'DADOS_INVALIDOS'; end if;
 if p_key is not null then
 select * into b from public.bookings where client_id=c and idempotency_key=p_key;
 if found then
 if b.class_date<>p_date or b.start_time<>p_time or b.status in ('cancelado','cancelado_tarde')
 then raise exception 'CHAVE_INVALIDA'; end if;
 return b.id;
 end if;
 end if;
 select * into cfg from public.settings where id=1;
 start_at:=p_date+p_time; end_at:=start_at+make_interval(mins=>cfg.class_minutes);
 if not master then
 if start_at < (now() at time zone 'America/Sao_Paulo')+make_interval(mins=>cfg.min_advance_minutes) then raise exception 'ANTECEDENCIA'; end if;
 if p_date>(now() at time zone 'America/Sao_Paulo')::date+cfg.max_days_ahead then raise exception 'HORIZONTE'; end if;
 if (select count(*) from public.bookings where client_id=c and status in ('agendado','confirmado')
 and class_date+start_time >= (now() at time zone 'America/Sao_Paulo'))>=cfg.max_active_bookings then raise exception 'LIMITE_ALUNO'; end if;
 end if;
 if exists(select 1 from public.bookings x where x.client_id=c and x.status not in ('cancelado','cancelado_tarde')
 and x.class_date+x.start_time<end_at and x.class_date+x.start_time+make_interval(mins=>cfg.class_minutes)>start_at) then raise exception 'DUPLICADO'; end if;
 cap:=public.slot_capacity(p_date,p_time);
 if cap<=0 then raise exception 'INDISPONIVEL'; end if;
 select count(*) into n from public.bookings where class_date=p_date and start_time=p_time and status not in ('cancelado','cancelado_tarde');
 if n>=cap then raise exception 'LOTADO'; end if;
 insert into public.bookings(client_id,class_date,start_time,created_by,idempotency_key)
 values(c,p_date,p_time,auth.uid(),p_key) returning id into id_new;
 insert into public.audit_logs(actor,action,entity,entity_id) values(auth.uid(),'book','bookings',id_new);
 return id_new;
end $$;

create or replace function public.cancel_booking(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare b public.bookings; cfg public.settings; master boolean;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 master:=public.is_studio_operator();
 select * into b from public.bookings where id=p_id;
 if not found or (not master and b.client_id is distinct from public.my_client_id()) then raise exception 'ACESSO_NEGADO'; end if;
 if b.status in ('cancelado','cancelado_tarde') then return; end if;
 if not master and (b.status not in ('agendado','confirmado') or b.class_date+b.start_time <= (now() at time zone 'America/Sao_Paulo')) then raise exception 'ACESSO_NEGADO'; end if;
 select * into cfg from public.settings where id=1;
 update public.bookings set status=case when not master and b.class_date+b.start_time<(now() at time zone 'America/Sao_Paulo')+make_interval(hours=>cfg.cancel_limit_hours)
 then 'cancelado_tarde' else 'cancelado' end,updated_at=now() where id=p_id;
 insert into public.audit_logs(actor,action,entity,entity_id) values(auth.uid(),'cancel','bookings',p_id);
end $$;

create or replace function public.set_attendance(p_id uuid,p_status text) returns void
language plpgsql security definer set search_path=public as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_status is null or p_status not in ('agendado','confirmado','presente','falta','reposicao') then raise exception 'STATUS'; end if;
 update public.bookings set status=p_status,updated_at=now()
 where id=p_id and status not in ('cancelado','cancelado_tarde');
 if not found then raise exception 'RESERVA_CANCELADA_OU_INEXISTENTE'; end if;
 insert into public.audit_logs(actor,action,entity,entity_id,details)
 values(auth.uid(),'attendance','bookings',p_id,jsonb_build_object('status',p_status));
end $$;

create or replace function public.availability(p_from date,p_to date)
returns table(class_date date,start_time time,capacity int,booked int,mine boolean)
language sql stable security definer set search_path=public as $$
 with days as (select d::date as class_date from generate_series(p_from,least(p_to,p_from+62),'1 day') d)
 select d.class_date,s.start_time,public.slot_capacity(d.class_date,s.start_time),
 (select count(*)::int from public.bookings b where b.class_date=d.class_date and b.start_time=s.start_time and b.status not in ('cancelado','cancelado_tarde')),
 exists(select 1 from public.bookings b where b.class_date=d.class_date and b.start_time=s.start_time and b.client_id=public.my_client_id() and b.status not in ('cancelado','cancelado_tarde'))
 from days d join public.time_slots s on s.weekday=extract(isodow from d.class_date)::int and s.active
 where public.is_studio_operator() or public.my_client_id() is not null
 order by 1,2;
$$;

create or replace function public.book_weekly_series(p_client uuid,p_date date,p_time time,p_weeks integer,p_series uuid)
returns uuid[] language plpgsql security definer set search_path=public as $$
declare i integer; booked uuid[] := array[]::uuid[]; item uuid;
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_client is null or p_date is null or p_time is null or p_series is null
    or p_weeks is null or p_weeks not between 2 and 12 then raise exception 'DADOS_INVALIDOS'; end if;
 if p_date+p_time <= (clock_timestamp() at time zone 'America/Sao_Paulo') then raise exception 'ANTECEDENCIA'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 for i in 0..p_weeks-1 loop
   item := public.book_class(p_date+7*i,p_time,p_client,'weekly-'||p_series::text||'-'||i::text);
   booked := array_append(booked,item);
 end loop;
 return booked;
end $$;
commit;
