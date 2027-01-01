-- Exercícios para casa: biblioteca da Sara, plano de cada aluno e registro do que ele fez.
-- Os vídeos ficam em pasta privada. O aluno só enxerga o que estiver no plano dele, pelas funções abaixo.
begin;

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  area text check (char_length(area) <= 40),
  instructions text check (char_length(instructions) <= 2000),
  video_path text unique check (video_path ~ '^[0-9a-f-]{36}\.(mp4|mov|webm)$'),
  poster_path text check (poster_path ~ '^[0-9a-f-]{36}\.jpg$'),
  video_s smallint check (video_s between 0 and 600),
  video_ratio numeric(5,3) check (video_ratio between 0.2 and 5),
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.client_exercises (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  sets smallint check (sets between 1 and 20),
  reps smallint check (reps between 1 and 200),
  hold_s smallint check (hold_s between 1 and 600),
  per_week smallint not null default 3 check (per_week between 1 and 7),
  note text check (char_length(note) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, exercise_id)
);

create table public.exercise_logs (
  item_id uuid not null references public.client_exercises(id) on delete cascade,
  done_on date not null,
  felt text check (felt in ('bem','dificil','dor')),
  created_at timestamptz not null default now(),
  primary key (item_id, done_on)
);

alter table public.exercises enable row level security;
alter table public.client_exercises enable row level security;
alter table public.exercise_logs enable row level security;
revoke all on public.exercises, public.client_exercises, public.exercise_logs from public, anon, authenticated;
grant select, insert, update, delete on public.exercises to authenticated;
grant select, update on public.client_exercises to authenticated;
grant select on public.exercise_logs to authenticated;
create policy exercises_operator on public.exercises for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());
create policy client_exercises_operator on public.client_exercises for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());
create policy exercise_logs_operator on public.exercise_logs for select to authenticated
  using (public.is_studio_operator());

-- O arquivo pertence a um exercício que está hoje no plano deste aluno?
create function public.my_exercise_file(p_name text) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.client_exercises i join public.exercises e on e.id = i.exercise_id
    where i.client_id = public.my_client_id() and i.active and p_name in (e.video_path, e.poster_path));
$$;

do $$ begin
 if to_regclass('storage.buckets') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('exercicios','exercicios',false,52428800,array['video/mp4','video/quicktime','video/webm','image/jpeg']) on conflict (id) do nothing;
  create policy exercicios_equipe on storage.objects for all to authenticated
   using (bucket_id='exercicios' and public.is_studio_operator()) with check (bucket_id='exercicios' and public.is_studio_operator());
  create policy exercicios_aluno on storage.objects for select to authenticated
   using (bucket_id='exercicios' and public.my_exercise_file(name));
 end if;
end $$;

-- Cada recurso pode ter seu tipo de aviso para a equipe, sem refazer a lista a cada migração.
alter table public.staff_alerts drop constraint staff_alerts_kind_check;
alter table public.staff_alerts add constraint staff_alerts_kind_check check (kind ~ '^[a-z_]{1,40}$');

-- Coloca um exercício no plano do aluno, ou ajusta o que já está lá.
create function public.assign_exercise(p_client uuid, p_exercise uuid, p_sets int, p_reps int, p_hold int, p_per_week int, p_note text) returns uuid
language plpgsql security definer set search_path=public as $$
declare item uuid; was boolean;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  perform 1 from public.clients where id = p_client for update;
  if not found then raise exception 'DADOS_INVALIDOS'; end if;
  select active into was from public.client_exercises where client_id = p_client and exercise_id = p_exercise;
  if was is not true and not exists(select 1 from public.exercises where id = p_exercise and active) then raise exception 'DADOS_INVALIDOS'; end if;
  insert into public.client_exercises(client_id, exercise_id, sets, reps, hold_s, per_week, note)
  values (p_client, p_exercise, p_sets, p_reps, p_hold, p_per_week, nullif(trim(p_note), ''))
  on conflict (client_id, exercise_id) do update set sets = excluded.sets, reps = excluded.reps, hold_s = excluded.hold_s,
    per_week = excluded.per_week, note = excluded.note, active = true, updated_at = now()
  returning id into item;
  -- vários exercícios incluídos em sequência viram um aviso só, cinco minutos depois do último
  if was is not true then
    delete from public.app_notices where client_id = p_client and kind = 'exercicios' and status = 'pending' and due_at > now();
    insert into public.app_notices(client_id, kind, title, body, url, due_at)
    values (p_client, 'exercicios', 'Exercícios novos para casa', 'A Sara preparou exercícios para você. Veja no app como fazer.', '/aluno/exercicios', now() + interval '5 minutes');
  end if;
  return item;
end $$;

-- Plano do próprio aluno, com o que ele já fez de segunda a domingo.
create function public.my_home_exercises() returns jsonb
language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', e.title, 'area', e.area, 'instructions', e.instructions, 'note', i.note,
    'sets', i.sets, 'reps', i.reps, 'hold_s', i.hold_s, 'per_week', i.per_week,
    'video', e.video_path, 'poster', e.poster_path, 'video_s', e.video_s, 'ratio', e.video_ratio,
    'week', (select count(*) from public.exercise_logs l where l.item_id = i.id and l.done_on >= date_trunc('week', public.sp_now())::date),
    'today', exists(select 1 from public.exercise_logs l where l.item_id = i.id and l.done_on = public.sp_now()::date),
    'felt', (select l.felt from public.exercise_logs l where l.item_id = i.id and l.done_on = public.sp_now()::date)
  ) order by i.created_at, i.id), '[]'::jsonb)
  from public.client_exercises i join public.exercises e on e.id = i.exercise_id
  where i.client_id = public.my_client_id() and i.active;
$$;

-- O aluno marca (ou desmarca) o exercício de hoje e, se quiser, conta como foi.
create function public.log_exercise(p_item uuid, p_done boolean, p_felt text default null) returns void
language plpgsql security definer set search_path=public as $$
declare me uuid := public.my_client_id(); t date := public.sp_now()::date; before text; name text;
begin
  select e.title into name from public.client_exercises i join public.exercises e on e.id = i.exercise_id
    where i.id = p_item and i.client_id = me and i.active for update of i;
  if not found then raise exception 'ACESSO_NEGADO'; end if;
  if not p_done then delete from public.exercise_logs where item_id = p_item and done_on = t; return; end if;
  if p_felt is not null and p_felt not in ('bem','dificil','dor') then raise exception 'DADOS_INVALIDOS'; end if;
  select felt into before from public.exercise_logs where item_id = p_item and done_on = t;
  insert into public.exercise_logs(item_id, done_on, felt) values (p_item, t, p_felt)
    on conflict (item_id, done_on) do update set felt = excluded.felt;
  if p_felt = 'dor' and before is distinct from 'dor' and not exists(select 1 from public.staff_alerts a
      where a.kind = 'exercise' and a.client_id = me and a.body = name and a.created_at > now() - interval '12 hours') then
    insert into public.staff_alerts(kind, client_id, title, body, link)
    values ('exercise', me, public.client_label(me) || ' sentiu dor no exercício de casa', name, '/master/alunos/' || me || '?aba=exercicios');
  end if;
end $$;

revoke execute on function public.my_exercise_file(text), public.assign_exercise(uuid,uuid,int,int,int,int,text), public.my_home_exercises(), public.log_exercise(uuid,boolean,text) from public, anon;
grant execute on function public.my_exercise_file(text), public.assign_exercise(uuid,uuid,int,int,int,int,text), public.my_home_exercises(), public.log_exercise(uuid,boolean,text) to authenticated;

commit;
