-- Avisos dentro do app.
-- 1) staff_alerts: tudo que a Sara precisa saber (primeiro acesso, anamnese preenchida, reservas e cancelamentos dos alunos).
-- 2) studio_announcements: comunicado da Sara que aparece em banner para todos os alunos.
begin;

create table public.staff_alerts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('first_login','intake_done','booking','cancel')),
  client_id uuid references public.clients(id) on delete cascade,
  title text not null,
  body text,
  link text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index staff_alerts_recent on public.staff_alerts(created_at desc);
create index staff_alerts_unread on public.staff_alerts(created_at desc) where read_at is null;
alter table public.staff_alerts enable row level security;
revoke all on public.staff_alerts from public, anon, authenticated;
grant select, update on public.staff_alerts to authenticated;
create policy staff_alerts_operator on public.staff_alerts for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());

create function public.client_label(p_client uuid) returns text
language sql stable security definer set search_path=public as $$
  select coalesce(nullif(trim(full_name), ''), split_part(email::text, '@', 1)) from public.clients where id = p_client;
$$;
revoke execute on function public.client_label(uuid) from public, anon, authenticated;

-- Primeiro acesso do aluno (login vincula o cadastro)
create function public.alert_first_login() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if old.user_id is null and new.user_id is not null then
    insert into public.staff_alerts(kind, client_id, title, body, link)
    values ('first_login', new.id, public.client_label(new.id) || ' entrou no app',
            'Primeiro acesso. A mini anamnese será pedida agora.', '/master/ficha/' || new.id);
  end if;
  return new;
end $$;
revoke execute on function public.alert_first_login() from public, anon, authenticated;
create trigger clients_alert_first_login after update of user_id on public.clients
for each row execute function public.alert_first_login();

-- Anamnese concluída
create function public.alert_intake_done() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    insert into public.staff_alerts(kind, client_id, title, body, link)
    values ('intake_done', new.client_id, public.client_label(new.client_id) || ' preencheu a anamnese',
            'Toque para ver as respostas e o mapa de dor.', '/master/ficha/' || new.client_id);
  end if;
  return new;
end $$;
revoke execute on function public.alert_intake_done() from public, anon, authenticated;
create trigger intakes_alert_done after insert or update of status on public.client_intakes
for each row execute function public.alert_intake_done();

-- Reservas e cancelamentos feitos pelo próprio aluno (os da Sara não geram aviso)
create function public.alert_student_booking() returns trigger
language plpgsql security definer set search_path=public as $$
declare quando text := to_char(new.class_date, 'DD/MM') || ' às ' || to_char(new.start_time, 'HH24:MI');
begin
  if public.is_studio_operator() then return new; end if;
  if tg_op = 'INSERT' and new.status in ('agendado','confirmado') then
    insert into public.staff_alerts(kind, client_id, title, body, link)
    values ('booking', new.client_id, public.client_label(new.client_id) || ' agendou aula', quando, '/master/agenda');
  elsif tg_op = 'UPDATE' and new.status in ('cancelado','cancelado_tarde') and old.status not in ('cancelado','cancelado_tarde') then
    insert into public.staff_alerts(kind, client_id, title, body, link)
    values ('cancel', new.client_id, public.client_label(new.client_id) || ' cancelou aula',
            quando || case when new.status = 'cancelado_tarde' then ' (fora do prazo)' else '' end, '/master/agenda');
  end if;
  return new;
end $$;
revoke execute on function public.alert_student_booking() from public, anon, authenticated;
create trigger bookings_alert_student after insert or update of status on public.bookings
for each row execute function public.alert_student_booking();

-- Comunicados da Sara para todos os alunos
create table public.studio_announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) between 1 and 400),
  ends_on date not null,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.studio_announcements enable row level security;
revoke all on public.studio_announcements from public, anon, authenticated;
grant select, insert, delete on public.studio_announcements to authenticated;
create policy announcements_operator on public.studio_announcements for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());
create policy announcements_students_read on public.studio_announcements for select to authenticated
  using (public.my_client_id() is not null and ends_on >= (now() at time zone 'America/Sao_Paulo')::date);

commit;
