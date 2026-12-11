-- Sara Zorzi Pilates — MVP schema (agenda, alunos, acesso)
-- Executar no SQL Editor do Supabase (ou `supabase db push`).

create extension if not exists citext;

-- ---------- Configurações do estúdio (linha única) ----------
create table public.settings (
  id int primary key default 1 check (id = 1),
  studio_name text not null default 'Sara Zorzi Pilates',
  master_email citext,                              -- e-mail da Sara (definido na instalação)
  whatsapp text,
  address text,
  class_minutes int not null default 60 check (class_minutes between 15 and 240),
  min_advance_minutes int not null default 60,      -- antecedência mínima para reservar
  max_days_ahead int not null default 30,           -- horizonte de reservas
  cancel_limit_hours int not null default 12,       -- cancelamento sem penalidade
  max_active_bookings int not null default 12,      -- limite de aulas futuras por aluno
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);

-- ---------- Papéis ----------
create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('master','student'))
);

create or replace function public.is_master() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'master');
$$;

-- ---------- Alunos (e-mail autorizado) ----------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  email citext not null unique,
  full_name text,
  phone text,
  birth_date date,
  joined_on date not null default current_date,
  monthly_fee_cents int check (monthly_fee_cents >= 0),
  due_day int check (due_day between 1 and 31),
  status text not null default 'convidado'
    check (status in ('convidado','experimental','ativo','pausado','inativo','cancelado')),
  access_enabled boolean not null default true,
  admin_notes text,
  created_at timestamptz not null default now()
);

create or replace function public.my_client_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from clients where user_id = auth.uid() and access_enabled;
$$;

-- Vincula o login ao cadastro feito pela Sara (pelo e-mail normalizado).
-- Também bloqueia o login de e-mails não autorizados.
create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from user_roles where user_id = new.id) then
    return new;
  end if;
  -- primeira conta Master: e-mail definido em settings.master_email, só enquanto não houver Master
  if lower(new.email) = (select master_email from settings where id = 1)
     and not exists (select 1 from user_roles where role = 'master') then
    insert into user_roles (user_id, role) values (new.id, 'master');
    return new;
  end if;
  update clients set user_id = new.id,
    status = case when status = 'convidado' then 'ativo' else status end
  where email = lower(new.email) and user_id is null;
  if found then
    insert into user_roles (user_id, role) values (new.id, 'student') on conflict do nothing;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.link_auth_user();

-- Antes de enviar o código: só e-mails cadastrados (ou a Master) podem entrar.
create or replace function public.email_is_authorized(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from clients where email = lower(trim(p_email)) and access_enabled)
      or exists (select 1 from user_roles r join auth.users u on u.id = r.user_id
                 where r.role = 'master' and lower(u.email) = lower(trim(p_email)))
      or exists (select 1 from settings where master_email = lower(trim(p_email)));
$$;
grant execute on function public.email_is_authorized(text) to anon, authenticated;

-- ---------- Horários semanais (modelo) ----------
create table public.time_slots (
  id uuid primary key default gen_random_uuid(),
  weekday int not null check (weekday between 1 and 6), -- 1=segunda ... 6=sábado
  start_time time not null,
  capacity int not null default 4 check (capacity between 1 and 20),
  active boolean not null default true,
  unique (weekday, start_time)
);

-- Exceções por data: bloqueio, feriado ou capacidade diferente
create table public.slot_overrides (
  id uuid primary key default gen_random_uuid(),
  class_date date not null,
  start_time time,                -- null = dia inteiro
  blocked boolean not null default false,
  capacity int check (capacity between 0 and 20),
  reason text,
  unique nulls not distinct (class_date, start_time)
);

-- ---------- Agendamentos ----------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  class_date date not null,
  start_time time not null,
  status text not null default 'agendado'
    check (status in ('agendado','confirmado','presente','falta','cancelado','cancelado_tarde','reposicao')),
  created_by uuid references auth.users(id),
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index bookings_one_active_per_client
  on public.bookings (client_id, class_date, start_time)
  where status not in ('cancelado','cancelado_tarde');
create index bookings_by_slot on public.bookings (class_date, start_time);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text,
  entity_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Disponibilidade (sem nomes de outros alunos) ----------
create or replace function public.slot_capacity(p_date date, p_time time) returns int
language plpgsql stable security definer set search_path = public as $$
declare v_cap int; v_ov record;
begin
  select * into v_ov from slot_overrides where class_date = p_date and start_time is null;
  if found and v_ov.blocked then return 0; end if;
  select * into v_ov from slot_overrides where class_date = p_date and start_time = p_time;
  if found then
    if v_ov.blocked then return 0; end if;
    if v_ov.capacity is not null then return v_ov.capacity; end if;
  end if;
  select capacity into v_cap from time_slots
   where weekday = extract(isodow from p_date)::int and start_time = p_time and active;
  return coalesce(v_cap, 0);
end $$;

create or replace function public.availability(p_from date, p_to date)
returns table (class_date date, start_time time, capacity int, booked int, mine boolean)
language sql stable security definer set search_path = public as $$
  with days as (select d::date as class_date from generate_series(p_from, least(p_to, p_from + 62), '1 day') d)
  select d.class_date, s.start_time,
         public.slot_capacity(d.class_date, s.start_time) as capacity,
         (select count(*)::int from bookings b where b.class_date = d.class_date and b.start_time = s.start_time
            and b.status not in ('cancelado','cancelado_tarde')) as booked,
         exists (select 1 from bookings b where b.class_date = d.class_date and b.start_time = s.start_time
            and b.client_id = public.my_client_id() and b.status not in ('cancelado','cancelado_tarde')) as mine
  from days d join time_slots s on s.weekday = extract(isodow from d.class_date)::int and s.active
  where auth.uid() is not null
  order by 1, 2;
$$;
grant execute on function public.availability(date, date) to authenticated;

-- ---------- Reserva atômica ----------
create or replace function public.book_class(p_date date, p_time time, p_client uuid default null, p_key text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_client uuid; v_cap int; v_count int; v_id uuid; v_set settings; v_start timestamptz; v_is_master boolean := public.is_master();
begin
  if p_key is not null then
    select id into v_id from bookings where idempotency_key = p_key;
    if found then return v_id; end if;
  end if;

  if v_is_master and p_client is not null then v_client := p_client;
  else v_client := public.my_client_id(); end if;
  if v_client is null then raise exception 'ACESSO_NEGADO'; end if;

  select * into v_set from settings where id = 1;
  v_start := (p_date + p_time) at time zone 'America/Sao_Paulo';
  if not v_is_master then
    if v_start < now() + make_interval(mins => v_set.min_advance_minutes) then raise exception 'ANTECEDENCIA'; end if;
    if p_date > (now() at time zone 'America/Sao_Paulo')::date + v_set.max_days_ahead then raise exception 'HORIZONTE'; end if;
    if (select count(*) from bookings where client_id = v_client and status in ('agendado','confirmado')
         and (class_date + start_time) >= (now() at time zone 'America/Sao_Paulo')) >= v_set.max_active_bookings then
      raise exception 'LIMITE_ALUNO';
    end if;
  end if;

  -- trava o horário: só uma transação por vez decide a última vaga
  perform pg_advisory_xact_lock(hashtext(p_date::text || p_time::text));

  v_cap := public.slot_capacity(p_date, p_time);
  if v_cap = 0 then raise exception 'INDISPONIVEL'; end if;
  select count(*) into v_count from bookings
   where class_date = p_date and start_time = p_time and status not in ('cancelado','cancelado_tarde');
  if v_count >= v_cap then raise exception 'LOTADO'; end if;
  if exists (select 1 from bookings where client_id = v_client and class_date = p_date and start_time = p_time
             and status not in ('cancelado','cancelado_tarde')) then raise exception 'DUPLICADO'; end if;

  insert into bookings (client_id, class_date, start_time, created_by, idempotency_key)
  values (v_client, p_date, p_time, auth.uid(), p_key) returning id into v_id;
  insert into audit_logs (actor, action, entity, entity_id) values (auth.uid(), 'book', 'bookings', v_id);
  return v_id;
end $$;
grant execute on function public.book_class(date, time, uuid, text) to authenticated;

create or replace function public.cancel_booking(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b bookings; v_set settings; v_late boolean;
begin
  select * into v_b from bookings where id = p_id for update;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  if not public.is_master() and v_b.client_id is distinct from public.my_client_id() then raise exception 'ACESSO_NEGADO'; end if;
  select * into v_set from settings where id = 1;
  v_late := ((v_b.class_date + v_b.start_time) at time zone 'America/Sao_Paulo') < now() + make_interval(hours => v_set.cancel_limit_hours);
  update bookings set status = case when v_late and not public.is_master() then 'cancelado_tarde' else 'cancelado' end,
         updated_at = now() where id = p_id;
  insert into audit_logs (actor, action, entity, entity_id) values (auth.uid(), 'cancel', 'bookings', p_id);
end $$;
grant execute on function public.cancel_booking(uuid) to authenticated;

-- Agenda do dia para a Master (com nomes)
create or replace function public.set_attendance(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
  if p_status not in ('agendado','confirmado','presente','falta','reposicao') then raise exception 'STATUS'; end if;
  update bookings set status = p_status, updated_at = now() where id = p_id;
  insert into audit_logs (actor, action, entity, entity_id, details) values (auth.uid(), 'attendance', 'bookings', p_id, jsonb_build_object('status', p_status));
end $$;
grant execute on function public.set_attendance(uuid, text) to authenticated;

-- ---------- RLS ----------
alter table public.settings enable row level security;
alter table public.user_roles enable row level security;
alter table public.clients enable row level security;
alter table public.time_slots enable row level security;
alter table public.slot_overrides enable row level security;
alter table public.bookings enable row level security;
alter table public.audit_logs enable row level security;

create policy settings_read on public.settings for select to authenticated using (true);
create policy settings_master on public.settings for update to authenticated using (public.is_master()) with check (public.is_master());

create policy roles_self on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_master());
-- nenhuma policy de insert/update: ninguém altera o próprio papel pelo app

create policy clients_master on public.clients for all to authenticated using (public.is_master()) with check (public.is_master());
create policy clients_self_read on public.clients for select to authenticated using (user_id = auth.uid());

create policy slots_read on public.time_slots for select to authenticated using (true);
create policy slots_master on public.time_slots for all to authenticated using (public.is_master()) with check (public.is_master());
create policy overrides_read on public.slot_overrides for select to authenticated using (true);
create policy overrides_master on public.slot_overrides for all to authenticated using (public.is_master()) with check (public.is_master());

-- bookings: leitura só das próprias (aluno) ou todas (master). Escrita apenas pelas funções acima.
create policy bookings_read on public.bookings for select to authenticated
  using (public.is_master() or client_id = public.my_client_id());

create policy audit_master on public.audit_logs for select to authenticated using (public.is_master());

-- Atualização do próprio nome/telefone pelo aluno
create or replace function public.update_my_profile(p_name text, p_phone text) returns void
language sql security definer set search_path = public as $$
  update clients set full_name = nullif(trim(p_name),''), phone = nullif(trim(p_phone),'') where user_id = auth.uid();
$$;
grant execute on function public.update_my_profile(text, text) to authenticated;

-- ---------- Horários iniciais (editáveis em Ajustes) ----------
insert into public.time_slots (weekday, start_time, capacity)
select w, t::time, 4 from generate_series(1,6) w,
  unnest(array['07:00','08:00','09:00','10:00','15:00','16:00','17:00','18:00','19:00']) t
where not (w = 6 and t::time >= '12:00');

-- ---------- Conta Master ----------
-- Rode uma vez, trocando o e-mail:  update public.settings set master_email = 'email.da.sara@exemplo.com';
-- No primeiro login com esse e-mail, a conta vira Master automaticamente.
