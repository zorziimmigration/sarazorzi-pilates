-- Ficha clínica (anamnese) e evolução por sessão.
-- Dados de saúde (LGPD): somente Master e Admin (Sara) leem/escrevem.
-- O aluno vê apenas o que a Sara marcar como compartilhado, via função my_evolution().
begin;

create table public.clinical_anamnesis (
  client_id uuid primary key references public.clients(id) on delete cascade,
  chief_complaint text,
  injuries text,            -- lesões e cirurgias
  conditions text,          -- doenças, condições, gestação etc.
  medications text,
  pain_level smallint check (pain_level between 0 and 10),
  pain_areas text[] not null default '{}',
  posture_notes text,       -- avaliação física / postural / testes
  goals text,
  medical_clearance boolean not null default false,
  clearance_notes text,
  health_consent boolean not null default false, -- termo LGPD aceito pelo aluno
  evaluated_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  reevaluation_days int not null default 60 check (reevaluation_days between 7 and 365),
  student_goal_note text,   -- texto curto que o aluno pode ver (objetivo)
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.session_evolutions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  booking_id uuid unique references public.bookings(id) on delete set null,
  session_date date not null,
  pain_before smallint check (pain_before between 0 and 10),
  pain_after smallint check (pain_after between 0 and 10),
  equipment text[] not null default '{}',
  worked_on text,
  notes text,               -- observações clínicas (privado)
  next_plan text,
  summary text,             -- resumo padronizado (template ou IA)
  student_note text,        -- recado para o aluno (visível só se shared)
  shared_with_student boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index session_evolutions_client on public.session_evolutions(client_id, session_date desc);

alter table public.clinical_anamnesis enable row level security;
alter table public.session_evolutions enable row level security;
revoke all on public.clinical_anamnesis, public.session_evolutions from anon;
create policy anamnesis_operator on public.clinical_anamnesis for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());
create policy evolutions_operator on public.session_evolutions for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());

-- Somente os campos compartilhados, do próprio aluno.
create function public.my_evolution()
returns table(session_date date, pain_before smallint, pain_after smallint, student_note text)
language sql stable security definer set search_path=public as $$
  select e.session_date, e.pain_before, e.pain_after, e.student_note
  from public.session_evolutions e
  where e.client_id = public.my_client_id() and e.shared_with_student
  order by e.session_date desc, e.created_at desc
  limit 60;
$$;
create function public.my_goal() returns text
language sql stable security definer set search_path=public as $$
  select student_goal_note from public.clinical_anamnesis where client_id = public.my_client_id();
$$;
revoke execute on function public.my_evolution(), public.my_goal() from public, anon;
grant execute on function public.my_evolution(), public.my_goal() to authenticated;

commit;
