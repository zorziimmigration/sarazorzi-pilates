-- Requisitos da Sara, parte 1: agenda completa.
-- Reposições com prazo, remarcação, horários fixos, aulas individuais, feriados e férias,
-- lista de espera, histórico de alterações, comunicados e fila de avisos.
-- Compatível com a versão anterior do app: pode ser aplicada antes de publicar o código novo.
begin;

-- ---------- Regras do estúdio ----------
alter table public.settings
  add column makeup_days int check (makeup_days between 1 and 365),                          -- null = sem prazo (regra atual da Sara)
  add column makeup_month_limit int check (makeup_month_limit between 0 and 31),            -- null = sem limite
  add column makeup_from text not null default 'aula' check (makeup_from in ('aula','aviso')), -- início da contagem do prazo
  add column closure_gives_makeup boolean not null default false,                             -- sugestão para novos fechamentos
  add column fixed_weeks_ahead int not null default 8 check (fixed_weeks_ahead between 2 and 26),
  add column maintenance_at timestamptz;
-- Definidos no documento da Sara: aula de 50 minutos e aviso mínimo de 2 horas.
update public.settings set class_minutes = 50, cancel_limit_hours = 2, updated_at = now() where id = 1;

create function public.sp_now() returns timestamp language sql stable set search_path=public as
$$ select now() at time zone 'America/Sao_Paulo' $$;

-- ---------- Sábado fechado (segunda a sexta) ----------
-- Só desativa horários de sábado sem reservas futuras; os demais continuam até serem resolvidos.
update public.time_slots s set active = false
 where s.weekday = 6 and s.active and not exists (
   select 1 from public.bookings b where b.start_time = s.start_time and extract(isodow from b.class_date) = 6
     and b.status not in ('cancelado','cancelado_tarde') and b.class_date >= public.sp_now()::date);

-- ---------- Aula em grupo ou individual ----------
alter table public.time_slots add column kind text not null default 'grupo' check (kind in ('grupo','individual'));
alter table public.slot_overrides
  add column kind text check (kind in ('grupo','individual')),
  add column gives_makeup boolean not null default true;

-- ---------- Calendário: feriados, emendas, férias ----------
create table public.studio_closures (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  kind text not null check (kind in ('nacional','estadual','municipal','emenda','ferias','evento')),
  starts_on date not null,
  ends_on date not null,
  blocks boolean not null default true,        -- true = estúdio fechado
  gives_makeup boolean not null default false, -- aulas do período geram reposição?
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on <= 60)
);
create index studio_closures_range on public.studio_closures(starts_on, ends_on);
alter table public.studio_closures enable row level security;
revoke all on public.studio_closures from public, anon, authenticated;
grant select on public.studio_closures to authenticated;
create policy closures_read on public.studio_closures for select to authenticated
  using (public.is_studio_operator() or public.my_client_id() is not null);

-- Datas oficiais (Decretos 35.682/2025 e 36.753/2026 de Jundiaí). Feriado não tem aula (regra da Sara).
-- As emendas entram como "a confirmar": aparecem para os alunos, mas só bloqueiam quando a Sara fechar.
insert into public.studio_closures(title, kind, starts_on, ends_on, blocks) values
 ('Véspera de Natal','emenda','2026-12-24','2026-12-24',false),
 ('Natal','nacional','2026-12-25','2026-12-25',true),
 ('Véspera de Ano-Novo','emenda','2026-12-31','2026-12-31',false),
 ('Confraternização Universal','nacional','2027-01-01','2027-01-01',true),
 ('Carnaval','emenda','2027-02-08','2027-02-09',false),
 ('Sexta-feira Santa','municipal','2027-03-26','2027-03-26',true),
 ('Tiradentes','nacional','2027-04-21','2027-04-21',true),
 ('Dia do Trabalho','nacional','2027-05-01','2027-05-01',true),
 ('Corpus Christi','municipal','2027-05-27','2027-05-27',true),
 ('Emenda de Corpus Christi','emenda','2027-05-28','2027-05-28',false),
 ('Revolução Constitucionalista','estadual','2027-07-09','2027-07-09',true),
 ('Nossa Senhora do Desterro, padroeira de Jundiaí','municipal','2027-08-15','2027-08-15',true),
 ('Emenda da Independência','emenda','2027-09-06','2027-09-06',false),
 ('Independência do Brasil','nacional','2027-09-07','2027-09-07',true),
 ('Emenda de Nossa Senhora Aparecida','emenda','2027-10-11','2027-10-11',false),
 ('Nossa Senhora Aparecida','nacional','2027-10-12','2027-10-12',true),
 ('Emenda de Finados','emenda','2027-11-01','2027-11-01',false),
 ('Finados','nacional','2027-11-02','2027-11-02',true),
 ('Proclamação da República','nacional','2027-11-15','2027-11-15',true),
 ('Consciência Negra','nacional','2027-11-20','2027-11-20',true),
 ('Véspera de Natal','emenda','2027-12-24','2027-12-24',false),
 ('Natal','nacional','2027-12-25','2027-12-25',true),
 ('Véspera de Ano-Novo','emenda','2027-12-31','2027-12-31',false);

-- ---------- Horários fixos ----------
create table public.client_schedules (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  weekday int not null check (weekday between 1 and 5),
  start_time time not null,
  starts_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_at timestamptz not null default now(),
  unique (client_id, weekday, start_time)
);
alter table public.client_schedules enable row level security;
revoke all on public.client_schedules from public, anon, authenticated;
grant select on public.client_schedules to authenticated;
create policy schedules_read on public.client_schedules for select to authenticated
  using (public.is_studio_operator() or client_id = public.my_client_id());

-- ---------- Aulas: reposição, remarcação e motivo do cancelamento ----------
create table public.makeup_credits (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  source_booking_id uuid unique references public.bookings(id) on delete set null,
  source_date date,
  reason text not null check (reason in ('aviso','fechamento','manual')),
  expires_on date,                                        -- null = sem prazo
  used_booking_id uuid unique references public.bookings(id) on delete set null,
  note text check (char_length(note) <= 200),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index makeup_credits_client on public.makeup_credits(client_id, expires_on);
alter table public.makeup_credits enable row level security;
revoke all on public.makeup_credits from public, anon, authenticated;
grant select on public.makeup_credits to authenticated;
create policy makeups_read on public.makeup_credits for select to authenticated
  using (public.is_studio_operator() or client_id = public.my_client_id());

alter table public.bookings
  add column is_makeup boolean not null default false,
  add column makeup_credit_id uuid references public.makeup_credits(id) on delete set null,
  add column schedule_id uuid references public.client_schedules(id) on delete set null,
  add column original_date date,
  add column original_time time,
  add column cancel_kind text check (cancel_kind in ('aviso','tarde','remocao','fechamento')),
  add column canceled_at timestamptz,
  add column canceled_by uuid references auth.users(id);
create index bookings_by_client on public.bookings(client_id, class_date);

-- ---------- Histórico: quem alterou, o quê e quando ----------
create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null,
  client_id uuid not null references public.clients(id) on delete cascade,
  action text not null,
  actor uuid,
  actor_role text not null,
  class_date date not null,
  start_time time not null,
  from_date date,
  from_time time,
  from_status text,
  to_status text,
  created_at timestamptz not null default now()
);
create index booking_events_client on public.booking_events(client_id, created_at desc);
create index booking_events_booking on public.booking_events(booking_id);
alter table public.booking_events enable row level security;
revoke all on public.booking_events from public, anon, authenticated;
grant select on public.booking_events to authenticated;
create policy booking_events_operator on public.booking_events for select to authenticated using (public.is_studio_operator());

create function public.log_booking_event() returns trigger
language plpgsql security definer set search_path=public as $$
declare r text; a text;
begin
  r := coalesce((select role from public.user_roles where user_id = auth.uid()), 'sistema');
  if tg_op = 'DELETE' then
    -- a exclusão do cadastro inteiro (cascade) não deixa histórico
    if not exists (select 1 from public.clients where id = old.client_id) then return null; end if;
    insert into public.booking_events(booking_id,client_id,action,actor,actor_role,class_date,start_time,from_status)
    values (old.id,old.client_id,'removida',auth.uid(),r,old.class_date,old.start_time,old.status);
    return null;
  end if;
  if tg_op = 'INSERT' then
    a := case when new.status = 'cancelado' then 'fechamento' when new.is_makeup then 'reposicao' when new.schedule_id is not null then 'fixa' else 'agendada' end;
    insert into public.booking_events(booking_id,client_id,action,actor,actor_role,class_date,start_time,to_status)
    values (new.id,new.client_id,a,auth.uid(),r,new.class_date,new.start_time,new.status);
    return null;
  end if;
  if (new.class_date,new.start_time) is distinct from (old.class_date,old.start_time) then a := 'remarcada';
  elsif new.status is distinct from old.status then
    a := case when new.status in ('cancelado','cancelado_tarde') then 'cancelada'
              when old.status in ('cancelado','cancelado_tarde') then 'reativada' else 'presenca' end;
  else return null; end if;
  insert into public.booking_events(booking_id,client_id,action,actor,actor_role,class_date,start_time,from_date,from_time,from_status,to_status)
  values (new.id,new.client_id,a,auth.uid(),r,new.class_date,new.start_time,old.class_date,old.start_time,old.status,new.status);
  return null;
end $$;
revoke execute on function public.log_booking_event() from public, anon, authenticated;
create trigger bookings_log after insert or update or delete on public.bookings
  for each row execute function public.log_booking_event();

-- ---------- Avisos (no app e, quando ativado, no celular) ----------
-- client_id nulo = aviso para a administração.
create table public.app_notices (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  url text not null default '/',
  due_at timestamptz not null default now(),
  dedupe text unique,
  status text not null default 'pending' check (status in ('pending','processing','sent')),
  attempts int not null default 0,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
create index app_notices_client on public.app_notices(client_id, due_at desc);
create index app_notices_pending on public.app_notices(due_at) where status <> 'sent';
alter table public.app_notices enable row level security;
revoke all on public.app_notices from public, anon, authenticated;
grant select on public.app_notices to authenticated;
create policy app_notices_own on public.app_notices for select to authenticated
  using (client_id = public.my_client_id() and due_at <= now());

alter table public.staff_alerts drop constraint staff_alerts_kind_check;
alter table public.staff_alerts add constraint staff_alerts_kind_check
  check (kind in ('first_login','intake_done','booking','cancel','reschedule','request','term','birthday'));

-- Comunicados completos: título, assunto e texto maior.
alter table public.studio_announcements drop constraint studio_announcements_message_check;
alter table public.studio_announcements
  add constraint studio_announcements_message_check check (char_length(message) between 1 and 2000),
  add column title text check (char_length(title) <= 120),
  add column kind text not null default 'aviso' check (kind in ('aviso','horario','feriado','ferias','reajuste','evento','novidade'));
drop policy announcements_students_read on public.studio_announcements;
create policy announcements_students_read on public.studio_announcements for select to authenticated
  using (public.my_client_id() is not null and created_at > now() - interval '1 year');

create function public.notify_announcement() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  insert into public.app_notices(client_id,kind,title,body,url,dedupe)
  select c.id,'comunicado',coalesce(nullif(trim(new.title),''),'Comunicado do estúdio'),left(new.message,180),'/aluno/comunicados','com-'||new.id||'-'||c.id
  from public.clients c where c.access_enabled and c.status in ('convidado','experimental','ativo','pausado');
  return null;
end $$;
revoke execute on function public.notify_announcement() from public, anon, authenticated;
create trigger announcements_notify after insert on public.studio_announcements
  for each row execute function public.notify_announcement();

-- ---------- Lista de espera ----------
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  class_date date not null,
  start_time time not null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (client_id, class_date, start_time)
);
create index waitlist_slot on public.waitlist(class_date, start_time);
alter table public.waitlist enable row level security;
revoke all on public.waitlist from public, anon, authenticated;
grant select on public.waitlist to authenticated;
create policy waitlist_read on public.waitlist for select to authenticated
  using (public.is_studio_operator() or client_id = public.my_client_id());

-- ---------- Capacidade e disponibilidade ----------
-- Dia ou horário fechado? E as aulas dele geram reposição?
create function public.slot_block(p_date date, p_time time, out blocked boolean, out credit boolean)
language plpgsql stable security definer set search_path=public as $$
begin
  select true, bool_or(gives_makeup) into blocked, credit from public.studio_closures
   where blocks and p_date between starts_on and ends_on having count(*) > 0;
  if blocked then return; end if;
  select true, bool_or(o.gives_makeup) into blocked, credit from public.slot_overrides o
   where o.blocked and o.class_date = p_date and (o.start_time is null or o.start_time = p_time) having count(*) > 0;
  blocked := coalesce(blocked, false); credit := coalesce(credit, false);
end $$;

create or replace function public.slot_capacity(p_date date,p_time time) returns int
language plpgsql stable security definer set search_path=public as $$
declare cap int; k text; ov public.slot_overrides;
begin
 select capacity,kind into cap,k from public.time_slots where weekday=extract(isodow from p_date)::int and start_time=p_time and active;
 if not found then return 0; end if;
 if exists(select 1 from public.studio_closures where blocks and p_date between starts_on and ends_on) then return 0; end if;
 select * into ov from public.slot_overrides where class_date=p_date and start_time is null;
 if found then
  if ov.blocked then return 0; end if;
  cap:=coalesce(ov.capacity,cap); k:=coalesce(ov.kind,k);
 end if;
 select * into ov from public.slot_overrides where class_date=p_date and start_time=p_time;
 if found then
  if ov.blocked then return 0; end if;
  cap:=coalesce(ov.capacity,cap); k:=coalesce(ov.kind,k);
 end if;
 return case when k='individual' then least(cap,1) else cap end;
end $$;

drop function public.availability(date,date);
create function public.availability(p_from date,p_to date)
returns table(class_date date,start_time time,capacity int,booked int,mine boolean,kind text,closed text,waiting boolean)
language sql stable security definer set search_path=public as $$
 with me as (select public.my_client_id() as id, public.is_studio_operator() as op),
 days as (select d::date as class_date from generate_series(p_from,least(p_to,p_from+62),'1 day') d),
 taken as (select b.class_date,b.start_time,count(*)::int n,bool_or(b.client_id=(select id from me)) mine from public.bookings b
   where b.class_date between p_from and least(p_to,p_from+62) and b.status not in ('cancelado','cancelado_tarde') group by 1,2)
 select d.class_date,s.start_time,public.slot_capacity(d.class_date,s.start_time),coalesce(t.n,0),coalesce(t.mine,false),
  coalesce((select o.kind from public.slot_overrides o where o.class_date=d.class_date and o.start_time=s.start_time),s.kind),
  (select c.title from public.studio_closures c where c.blocks and d.class_date between c.starts_on and c.ends_on order by c.starts_on limit 1),
  exists(select 1 from public.waitlist w where w.class_date=d.class_date and w.start_time=s.start_time and w.client_id=(select id from me))
 from days d join public.time_slots s on s.weekday=extract(isodow from d.class_date)::int and s.active
 left join taken t on t.class_date=d.class_date and t.start_time=s.start_time
 where (select op or id is not null from me)
 order by 1,2;
$$;

-- ---------- Atualização das vagas em tempo real (sem dados pessoais) ----------
create table public.agenda_pulse (id int primary key default 1 check (id=1), rev bigint not null default 0, changed_at timestamptz not null default now());
insert into public.agenda_pulse default values;
alter table public.agenda_pulse enable row level security;
revoke all on public.agenda_pulse from public, anon, authenticated;
grant select on public.agenda_pulse to authenticated;
create policy pulse_read on public.agenda_pulse for select to authenticated
  using (public.is_studio_operator() or public.my_client_id() is not null);
create function public.bump_agenda() returns trigger language plpgsql security definer set search_path=public as $$
begin update public.agenda_pulse set rev=rev+1, changed_at=now() where id=1; return null; end $$;
revoke execute on function public.bump_agenda() from public, anon, authenticated;
create trigger bookings_pulse after insert or update or delete on public.bookings for each statement execute function public.bump_agenda();
create trigger overrides_pulse after insert or update or delete on public.slot_overrides for each statement execute function public.bump_agenda();
create trigger slots_pulse after insert or update or delete on public.time_slots for each statement execute function public.bump_agenda();
create trigger closures_pulse after insert or update or delete on public.studio_closures for each statement execute function public.bump_agenda();
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.agenda_pulse;
  end if;
end $$;

-- ---------- Vaga liberada: avisa a lista de espera ----------
create function public.notify_waitlist(p_date date, p_time time, p_except uuid default null) returns void
language plpgsql security definer set search_path=public as $$
begin
  if p_date+p_time <= public.sp_now() then return; end if;
  if (select count(*) from public.bookings where class_date=p_date and start_time=p_time and status not in ('cancelado','cancelado_tarde'))
     >= public.slot_capacity(p_date,p_time) then return; end if;
  with w as (update public.waitlist set notified_at=now() where class_date=p_date and start_time=p_time
     and client_id is distinct from p_except and (notified_at is null or notified_at < now()-interval '10 minutes') returning client_id)
  insert into public.app_notices(client_id,kind,title,body,url)
  select client_id,'vaga','Abriu uma vaga!',to_char(p_date,'DD/MM')||' às '||to_char(p_time,'HH24:MI')||'. Reserve antes que outra pessoa pegue.','/aluno/agendar?d='||p_date from w;
end $$;
create function public.bookings_freed() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.status in ('cancelado','cancelado_tarde') then return null; end if;
  if tg_op='DELETE' or new.status in ('cancelado','cancelado_tarde') or (new.class_date,new.start_time) is distinct from (old.class_date,old.start_time) then
    perform public.notify_waitlist(old.class_date,old.start_time,old.client_id);
  end if;
  return null;
end $$;
create trigger bookings_waitlist after update or delete on public.bookings for each row execute function public.bookings_freed();
create function public.override_freed() returns trigger language plpgsql security definer set search_path=public as $$
declare o public.slot_overrides := case when tg_op='DELETE' then old else new end;
begin
  if o.start_time is not null then perform public.notify_waitlist(o.class_date,o.start_time); end if;
  return null;
end $$;
create trigger overrides_waitlist after insert or update or delete on public.slot_overrides for each row execute function public.override_freed();

-- ---------- Reposições: concessão ----------
create function public.grant_booking_credit(b public.bookings, p_reason text) returns void
language plpgsql security definer set search_path=public as $$
declare cfg public.settings; base date;
begin
  if (select status from public.clients where id=b.client_id)='experimental' then return; end if;
  select * into cfg from public.settings where id=1;
  if p_reason='aviso' and cfg.makeup_month_limit is not null and
    (select count(*) from public.makeup_credits where client_id=b.client_id and reason='aviso'
      and date_trunc('month',source_date)=date_trunc('month',b.class_date)) >= cfg.makeup_month_limit then return; end if;
  base := case when cfg.makeup_from='aviso' and p_reason='aviso' then least(public.sp_now()::date,b.class_date) else b.class_date end;
  insert into public.makeup_credits(client_id,source_booking_id,source_date,reason,expires_on)
  values(b.client_id,b.id,b.class_date,p_reason,base+cfg.makeup_days) on conflict (source_booking_id) do nothing;
end $$;

-- Cancela uma aula. aviso = falta avisada no prazo; tarde = aviso fora do prazo;
-- remocao = retirada da agenda, sem falta; fechamento = estúdio fechado.
create function public.cancel_core(p_id uuid, p_kind text, p_credit boolean) returns void
language plpgsql security definer set search_path=public as $$
declare b public.bookings; days int;
begin
  update public.bookings set status=case when p_kind='tarde' then 'cancelado_tarde' else 'cancelado' end,
    cancel_kind=p_kind,canceled_at=now(),canceled_by=auth.uid(),updated_at=now()
   where id=p_id and status not in ('cancelado','cancelado_tarde') returning * into b;
  if not found then return; end if;
  if b.is_makeup then
    -- devolve a reposição usada, sem criar outra; o prazo só aumenta quando foi o estúdio que fechou
    if p_kind<>'tarde' then
      select makeup_days into days from public.settings where id=1;
      update public.makeup_credits set used_booking_id=null,
        expires_on=case when days is null or expires_on is null then null
          when p_kind='fechamento' and p_credit then greatest(expires_on,b.class_date+days) else expires_on end
      where id=b.makeup_credit_id;
    end if;
  elsif p_credit and p_kind in ('aviso','fechamento') then
    perform public.grant_booking_credit(b,p_kind);
  end if;
end $$;

-- Desfaz um cancelamento, se ainda houver vaga e a reposição não tiver sido usada.
create function public.restore_core(p_id uuid) returns boolean
language plpgsql security definer set search_path=public as $$
declare b public.bookings; mins int;
begin
  select * into b from public.bookings where id=p_id and status in ('cancelado','cancelado_tarde');
  if not found then return false; end if;
  select class_minutes into mins from public.settings where id=1;
  if (select count(*) from public.bookings where class_date=b.class_date and start_time=b.start_time and status not in ('cancelado','cancelado_tarde'))
     >= public.slot_capacity(b.class_date,b.start_time) then return false; end if;
  if exists(select 1 from public.bookings x where x.client_id=b.client_id and x.id<>b.id and x.status not in ('cancelado','cancelado_tarde')
    and x.class_date=b.class_date and abs(extract(epoch from (x.start_time-b.start_time)))<mins*60) then return false; end if;
  if b.is_makeup then
    update public.makeup_credits set used_booking_id=b.id where id=b.makeup_credit_id and (used_booking_id is null or used_booking_id=b.id);
    if not found then return false; end if;
  else
    if exists(select 1 from public.makeup_credits where source_booking_id=b.id and used_booking_id is not null) then return false; end if;
    delete from public.makeup_credits where source_booking_id=b.id;
  end if;
  update public.bookings set status='agendado',cancel_kind=null,canceled_at=null,canceled_by=null,updated_at=now() where id=b.id;
  return true;
end $$;

-- ---------- Reserva ----------
-- p_mode: 'livre' (administração), 'auto' (aluno: usa o plano da semana e, depois dele, uma reposição) ou 'reposicao'.
create function public.book_core(c uuid,p_date date,p_time time,p_key text,p_mode text,p_operator boolean)
returns uuid language plpgsql security definer set search_path=public as $$
declare cap int; n int; b public.bookings; id_new uuid; cfg public.settings; start_at timestamp; end_at timestamp;
 plan int; used int; credit uuid; monday date;
begin
 if c is null or not exists(select 1 from public.clients where id=c and status in ('convidado','experimental','ativo')
   and (p_operator or access_enabled)) then raise exception 'ACESSO_NEGADO'; end if;
 if p_date is null or p_time is null or length(coalesce(p_key,''))>128 then raise exception 'DADOS_INVALIDOS'; end if;
 if p_key is not null then
  select * into b from public.bookings where client_id=c and idempotency_key=p_key;
  if found then
   if b.class_date<>p_date or b.start_time<>p_time or b.status in ('cancelado','cancelado_tarde') then raise exception 'CHAVE_INVALIDA'; end if;
   return b.id;
  end if;
 end if;
 select * into cfg from public.settings where id=1;
 start_at:=p_date+p_time; end_at:=start_at+make_interval(mins=>cfg.class_minutes);
 if not p_operator then
  if start_at < public.sp_now()+make_interval(mins=>cfg.min_advance_minutes) then raise exception 'ANTECEDENCIA'; end if;
  if p_date>public.sp_now()::date+cfg.max_days_ahead then raise exception 'HORIZONTE'; end if;
 end if;
 if exists(select 1 from public.bookings x where x.client_id=c and x.status not in ('cancelado','cancelado_tarde')
  and x.class_date+x.start_time<end_at and x.class_date+x.start_time+make_interval(mins=>cfg.class_minutes)>start_at) then raise exception 'DUPLICADO'; end if;
 cap:=public.slot_capacity(p_date,p_time);
 if cap<=0 then raise exception 'INDISPONIVEL'; end if;
 select count(*) into n from public.bookings where class_date=p_date and start_time=p_time and status not in ('cancelado','cancelado_tarde');
 if n>=cap then raise exception 'LOTADO'; end if;
 if p_mode='auto' then
  select coalesce(weekly_sessions,(select nullif(count(*),0) from public.client_schedules where client_id=c)::int) into plan from public.clients where id=c;
  if plan is not null then
   monday:=p_date-(extract(isodow from p_date)::int-1);
   -- aula remarcada conta na semana de origem; falta avisada também, porque já gerou reposição
   select count(*) into used from public.bookings where client_id=c and not is_makeup
    and coalesce(original_date,class_date) between monday and monday+6
    and (status not in ('cancelado','cancelado_tarde') or cancel_kind in ('aviso','tarde','fechamento'));
   if used>=plan then p_mode:='reposicao'; end if;
  end if;
  if p_mode='auto' and (select count(*) from public.bookings where client_id=c and status in ('agendado','confirmado')
   and schedule_id is null and not is_makeup and class_date+start_time>=public.sp_now())>=cfg.max_active_bookings then raise exception 'LIMITE_ALUNO'; end if;
 end if;
 if p_mode='reposicao' then
  select id into credit from public.makeup_credits where client_id=c and used_booking_id is null and (expires_on is null or expires_on>=p_date)
   order by expires_on,created_at limit 1;
  if credit is null then
   if exists(select 1 from public.makeup_credits where client_id=c and used_booking_id is null and (expires_on is null or expires_on>=public.sp_now()::date))
   then raise exception 'REPOSICAO_PRAZO'; end if;
   raise exception 'SEM_REPOSICAO';
  end if;
 end if;
 insert into public.bookings(client_id,class_date,start_time,created_by,idempotency_key,is_makeup,makeup_credit_id)
 values(c,p_date,p_time,auth.uid(),p_key,credit is not null,credit) returning id into id_new;
 if credit is not null then update public.makeup_credits set used_booking_id=id_new where id=credit; end if;
 delete from public.waitlist where client_id=c and class_date=p_date and start_time=p_time;
 insert into public.audit_logs(actor,action,entity,entity_id) values(auth.uid(),'book','bookings',id_new);
 return id_new;
end $$;

create or replace function public.book_class(p_date date,p_time time,p_client uuid default null,p_key text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare op boolean; c uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 op:=public.is_studio_operator();
 c:=case when op then p_client else public.my_client_id() end;
 if c is null or (not op and p_client is not null and p_client<>c) then raise exception 'ACESSO_NEGADO'; end if;
 return public.book_core(c,p_date,p_time,p_key,case when op then 'livre' else 'auto' end,op);
end $$;

create function public.book_makeup(p_date date,p_time time,p_client uuid default null,p_key text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare op boolean; c uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 op:=public.is_studio_operator();
 c:=case when op then p_client else public.my_client_id() end;
 if c is null or (not op and p_client is not null and p_client<>c) then raise exception 'ACESSO_NEGADO'; end if;
 return public.book_core(c,p_date,p_time,p_key,'reposicao',op);
end $$;

-- ---------- Desmarcar ----------
create or replace function public.cancel_booking(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare b public.bookings; hours int; op boolean;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 op:=public.is_studio_operator();
 select * into b from public.bookings where id=p_id;
 if not found or (not op and b.client_id is distinct from public.my_client_id()) then raise exception 'ACESSO_NEGADO'; end if;
 if b.status in ('cancelado','cancelado_tarde') then return; end if;
 if not op and (b.status not in ('agendado','confirmado') or b.class_date+b.start_time<=public.sp_now()) then raise exception 'ACESSO_NEGADO'; end if;
 select cancel_limit_hours into hours from public.settings where id=1;
 perform public.cancel_core(p_id,case when op then 'remocao'
   when b.class_date+b.start_time<public.sp_now()+make_interval(hours=>hours) then 'tarde' else 'aviso' end, not op);
 insert into public.audit_logs(actor,action,entity,entity_id) values(auth.uid(),'cancel','bookings',p_id);
end $$;

-- A administração escolhe o motivo; vale também para aulas que já passaram.
create function public.operator_cancel(p_id uuid,p_kind text) returns void
language plpgsql security definer set search_path=public as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_kind is null or p_kind not in ('aviso','tarde','remocao') then raise exception 'DADOS_INVALIDOS'; end if;
 perform public.cancel_core(p_id,p_kind,true);
 insert into public.audit_logs(actor,action,entity,entity_id,details) values(auth.uid(),'cancel','bookings',p_id,jsonb_build_object('kind',p_kind));
end $$;

create function public.restore_booking(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if not public.restore_core(p_id) then raise exception 'NAO_RESTAURAVEL'; end if;
end $$;

-- ---------- Remarcar (a mesma aula muda de horário, em uma única operação) ----------
create function public.reschedule_booking(p_id uuid,p_date date,p_time time) returns void
language plpgsql security definer set search_path=public as $$
declare b public.bookings; cfg public.settings; op boolean; lim date; start_at timestamp:=p_date+p_time;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 op:=public.is_studio_operator();
 select * into b from public.bookings where id=p_id;
 if not found or (not op and b.client_id is distinct from public.my_client_id()) then raise exception 'ACESSO_NEGADO'; end if;
 if p_date is null or p_time is null then raise exception 'DADOS_INVALIDOS'; end if;
 if b.status not in ('agendado','confirmado') then raise exception 'ACESSO_NEGADO'; end if;
 if (b.class_date,b.start_time)=(p_date,p_time) then return; end if;
 select * into cfg from public.settings where id=1;
 if not op then
  if b.class_date+b.start_time<public.sp_now()+make_interval(hours=>cfg.cancel_limit_hours) then raise exception 'REMARCAR_PRAZO'; end if;
  if start_at<public.sp_now()+make_interval(mins=>cfg.min_advance_minutes) then raise exception 'ANTECEDENCIA'; end if;
  if p_date>public.sp_now()::date+cfg.max_days_ahead then raise exception 'HORIZONTE'; end if;
  lim:=case when b.is_makeup then (select expires_on from public.makeup_credits where id=b.makeup_credit_id)
   else coalesce(b.original_date,b.class_date)+cfg.makeup_days end;
  if p_date>lim then raise exception 'REPOSICAO_PRAZO'; end if;
 elsif start_at<=public.sp_now() then raise exception 'ANTECEDENCIA'; end if;
 if exists(select 1 from public.bookings x where x.client_id=b.client_id and x.id<>b.id and x.status not in ('cancelado','cancelado_tarde')
  and x.class_date+x.start_time<start_at+make_interval(mins=>cfg.class_minutes)
  and x.class_date+x.start_time+make_interval(mins=>cfg.class_minutes)>start_at) then raise exception 'DUPLICADO'; end if;
 if public.slot_capacity(p_date,p_time)<=0 then raise exception 'INDISPONIVEL'; end if;
 if (select count(*) from public.bookings where class_date=p_date and start_time=p_time and id<>b.id and status not in ('cancelado','cancelado_tarde'))
  >=public.slot_capacity(p_date,p_time) then raise exception 'LOTADO'; end if;
 update public.bookings set class_date=p_date,start_time=p_time,original_date=coalesce(original_date,class_date),
  original_time=coalesce(original_time,start_time),status='agendado',updated_at=now() where id=b.id;
 delete from public.waitlist where client_id=b.client_id and class_date=p_date and start_time=p_time;
 insert into public.audit_logs(actor,action,entity,entity_id,details)
 values(auth.uid(),'reschedule','bookings',p_id,jsonb_build_object('from',b.class_date+b.start_time,'to',start_at));
end $$;

-- ---------- Lista de espera: entrar e sair ----------
create function public.toggle_waitlist(p_date date,p_time time) returns boolean
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id();
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 delete from public.waitlist where client_id=c and class_date=p_date and start_time=p_time;
 if found then return false; end if;
 if p_date+p_time<=public.sp_now() or public.slot_capacity(p_date,p_time)<=0 then raise exception 'INDISPONIVEL'; end if;
 if exists(select 1 from public.bookings where client_id=c and class_date=p_date and start_time=p_time and status not in ('cancelado','cancelado_tarde')) then raise exception 'DUPLICADO'; end if;
 if (select count(*) from public.waitlist where client_id=c and class_date>=public.sp_now()::date)>=20 then raise exception 'LIMITE_ALUNO'; end if;
 insert into public.waitlist(client_id,class_date,start_time) values(c,p_date,p_time);
 return true;
end $$;

-- ---------- Reposição manual ----------
create function public.grant_makeup(p_client uuid,p_note text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 insert into public.makeup_credits(client_id,reason,expires_on,note)
 select p_client,'manual',public.sp_now()::date+makeup_days,nullif(trim(p_note),'') from public.settings where id=1;
end $$;
create function public.revoke_makeup(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 delete from public.makeup_credits where id=p_id and used_booking_id is null;
 if not found then raise exception 'NAO_RESTAURAVEL'; end if;
 insert into public.audit_logs(actor,action,entity,entity_id) values(auth.uid(),'revoke_makeup','makeup_credits',p_id);
end $$;

-- ---------- Horários fixos: gera as próximas semanas ----------
-- Devolve quantas datas não couberam (horário lotado).
create function public.generate_fixed(p_client uuid default null) returns int
language plpgsql security definer set search_path=public as $$
declare r record; full_count int:=0; mins int; blk record; b public.bookings;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 select class_minutes into mins from public.settings where id=1;
 for r in
  select s.id,s.client_id,s.start_time,d::date as day,'fixo-'||s.id||'-'||d::date as key
  from public.client_schedules s join public.clients c on c.id=s.client_id and c.status in ('convidado','experimental','ativo')
  cross join public.settings cfg
  cross join lateral generate_series(greatest(public.sp_now()::date,s.starts_on),public.sp_now()::date+7*cfg.fixed_weeks_ahead,'1 day') d
  where cfg.id=1 and (p_client is null or s.client_id=p_client) and extract(isodow from d)=s.weekday
   and d::date+s.start_time>public.sp_now()
   and exists(select 1 from public.time_slots t where t.weekday=s.weekday and t.start_time=s.start_time and t.active)
   and not exists(select 1 from public.bookings x where x.client_id=s.client_id and x.idempotency_key='fixo-'||s.id||'-'||d::date)
  order by d,s.created_at
 loop
  if exists(select 1 from public.bookings x where x.client_id=r.client_id and x.class_date=r.day and x.status not in ('cancelado','cancelado_tarde')
    and abs(extract(epoch from (x.start_time-r.start_time)))<mins*60) then continue; end if;
  select * into blk from public.slot_block(r.day,r.start_time);
  if blk.blocked then
   insert into public.bookings(client_id,class_date,start_time,idempotency_key,schedule_id,status,cancel_kind,canceled_at)
   values(r.client_id,r.day,r.start_time,r.key,r.id,'cancelado','fechamento',now()) returning * into b;
   if blk.credit then perform public.grant_booking_credit(b,'fechamento'); end if;
   continue;
  end if;
  if (select count(*) from public.bookings where class_date=r.day and start_time=r.start_time and status not in ('cancelado','cancelado_tarde'))
   >=public.slot_capacity(r.day,r.start_time) then full_count:=full_count+1; continue; end if;
  insert into public.bookings(client_id,class_date,start_time,idempotency_key,schedule_id,created_by)
  values(r.client_id,r.day,r.start_time,r.key,r.id,auth.uid());
 end loop;
 return full_count;
end $$;

-- p_slots: [{"weekday":1,"time":"08:00"}]. Troca a grade do aluno; aulas já dadas, remarcadas ou desmarcadas ficam.
create function public.set_client_schedule(p_client uuid,p_slots jsonb,p_starts date) returns int
language plpgsql security definer set search_path=public as $$
declare s record;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_client is null or jsonb_typeof(p_slots) is distinct from 'array' or jsonb_array_length(p_slots)>10 then raise exception 'DADOS_INVALIDOS'; end if;
 for s in select id from public.client_schedules cs where cs.client_id=p_client and not exists(
   select 1 from jsonb_array_elements(p_slots) e where (e->>'weekday')::int=cs.weekday and (e->>'time')::time=cs.start_time) loop
  delete from public.bookings where schedule_id=s.id and original_date is null and status in ('agendado','confirmado')
   and class_date+start_time>public.sp_now();
  delete from public.client_schedules where id=s.id;
 end loop;
 for s in select distinct (e->>'weekday')::int w,(e->>'time')::time t from jsonb_array_elements(p_slots) e loop
  if not exists(select 1 from public.time_slots where weekday=s.w and start_time=s.t and active) then raise exception 'INDISPONIVEL'; end if;
  insert into public.client_schedules(client_id,weekday,start_time,starts_on)
  values(p_client,s.w,s.t,greatest(coalesce(p_starts,public.sp_now()::date),public.sp_now()::date)) on conflict do nothing;
 end loop;
 insert into public.audit_logs(actor,action,entity,entity_id,details) values(auth.uid(),'set_schedule','clients',p_client,p_slots);
 return public.generate_fixed(p_client);
end $$;

-- ---------- Bloqueio de um horário (compromisso), cancelando as aulas dele ----------
create function public.block_slot(p_date date,p_time time,p_reason text,p_credit boolean) returns int
language plpgsql security definer set search_path=public as $$
declare i uuid; n int:=0;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_date is null or p_time is null then raise exception 'DADOS_INVALIDOS'; end if;
 for i in select id from public.bookings where class_date=p_date and start_time=p_time and status in ('agendado','confirmado') loop
  perform public.cancel_core(i,'fechamento',coalesce(p_credit,true)); n:=n+1;
 end loop;
 insert into public.slot_overrides(class_date,start_time,blocked,reason,gives_makeup)
 values(p_date,p_time,true,left(nullif(trim(p_reason),''),200),coalesce(p_credit,true))
 on conflict (class_date,start_time) do update set blocked=true,reason=excluded.reason,gives_makeup=excluded.gives_makeup;
 return n;
end $$;
create function public.unblock_slot(p_date date,p_time time) returns int
language plpgsql security definer set search_path=public as $$
declare i uuid; n int:=0;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 delete from public.slot_overrides where class_date=p_date and start_time=p_time;
 if p_date+p_time>public.sp_now() then
  for i in select id from public.bookings where class_date=p_date and start_time=p_time and cancel_kind='fechamento' order by created_at loop
   if public.restore_core(i) then n:=n+1; end if;
  end loop;
 end if;
 return n;
end $$;

-- ---------- Feriados, emendas e férias ----------
-- Fechar cancela as aulas do período; reabrir devolve as aulas. p_announce publica um comunicado.
create function public.save_closure(p_id uuid,p_title text,p_kind text,p_starts date,p_ends date,p_blocks boolean,p_gives boolean,p_note text,p_announce text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.studio_closures; c public.studio_closures; b public.bookings; canceled int:=0; restored int:=0; lo date; hi date;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_id is not null then
  select * into o from public.studio_closures where id=p_id;
  if not found then raise exception 'ACESSO_NEGADO'; end if;
  update public.studio_closures set title=trim(p_title),kind=p_kind,starts_on=p_starts,ends_on=p_ends,blocks=p_blocks,gives_makeup=p_gives,
   note=nullif(trim(p_note),''),updated_at=now() where id=p_id returning * into c;
 else
  insert into public.studio_closures(title,kind,starts_on,ends_on,blocks,gives_makeup,note)
  values(trim(p_title),p_kind,p_starts,p_ends,p_blocks,p_gives,nullif(trim(p_note),'')) returning * into c;
 end if;
 lo:=greatest(least(c.starts_on,coalesce(o.starts_on,c.starts_on)),public.sp_now()::date);
 hi:=greatest(c.ends_on,coalesce(o.ends_on,c.ends_on));
 for b in select * from public.bookings where class_date between lo and hi and class_date+start_time>public.sp_now()
   and (status in ('agendado','confirmado') or cancel_kind='fechamento') order by created_at loop
  if (select blocked from public.slot_block(b.class_date,b.start_time)) then
   if b.status in ('agendado','confirmado') then
    perform public.cancel_core(b.id,'fechamento',(select credit from public.slot_block(b.class_date,b.start_time)));
    canceled:=canceled+1;
   elsif not b.is_makeup then
    if (select credit from public.slot_block(b.class_date,b.start_time)) then perform public.grant_booking_credit(b,'fechamento');
    else delete from public.makeup_credits where source_booking_id=b.id and used_booking_id is null; end if;
   end if;
  elsif b.cancel_kind='fechamento' and public.restore_core(b.id) then restored:=restored+1; end if;
 end loop;
 if nullif(trim(p_announce),'') is not null then
  insert into public.studio_announcements(title,message,kind,ends_on,created_by)
  values(c.title,left(trim(p_announce),2000),case when c.kind='ferias' then 'ferias' when c.kind='evento' then 'evento' else 'feriado' end,greatest(c.ends_on,public.sp_now()::date),auth.uid());
 end if;
 insert into public.audit_logs(actor,action,entity,entity_id,details) values(auth.uid(),'save_closure','studio_closures',c.id,to_jsonb(c));
 return jsonb_build_object('id',c.id,'canceled',canceled,'restored',restored);
end $$;
create function public.delete_closure(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare c public.studio_closures;
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 select * into c from public.studio_closures where id=p_id;
 if not found then return; end if;
 perform public.save_closure(c.id,c.title,c.kind,c.starts_on,c.ends_on,false,false,c.note,null);
 delete from public.studio_closures where id=p_id;
end $$;
-- Quantas aulas o fechamento cancelaria (mostrado antes de confirmar).
create function public.closure_impact(p_starts date,p_ends date) returns int
language sql stable security definer set search_path=public as $$
 select case when public.is_studio_operator() then (select count(*)::int from public.bookings
  where class_date between p_starts and p_ends and status in ('agendado','confirmado') and class_date+start_time>public.sp_now()) end;
$$;

-- ---------- Avisos de aula: inclui o lembrete de 2 horas ----------
alter table public.booking_notification_jobs drop constraint booking_notification_jobs_kind_check;
alter table public.booking_notification_jobs add constraint booking_notification_jobs_kind_check
 check(kind in ('confirmed','reminder_24h','reminder_2h','reminder_1h','rescheduled','canceled'));
alter table public.booking_notification_jobs add column claimed_at timestamptz;
create or replace function public.queue_booking_notification() returns trigger
language plpgsql security definer set search_path=public as $$
declare starts timestamptz; event_time timestamptz := clock_timestamp(); moved boolean:=false; h int;
begin
 starts := (new.class_date+new.start_time) at time zone 'America/Sao_Paulo';
 if tg_op='UPDATE' then
  moved := (new.class_date,new.start_time) is distinct from (old.class_date,old.start_time);
  if new.status in ('agendado','confirmado') and old.status in ('agendado','confirmado') and not moved then return new; end if;
  update public.booking_notification_jobs set status='canceled' where booking_id=new.id and status in ('pending','processing');
  if new.status in ('cancelado','cancelado_tarde') and old.status not in ('cancelado','cancelado_tarde') and starts>event_time then
   insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values(new.id,'canceled',event_time,event_time);
  end if;
 end if;
 if new.status not in ('agendado','confirmado') or starts<=event_time then return new; end if;
 -- horários fixos não geram uma confirmação por semana, só os lembretes
 if moved then
  insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values(new.id,'rescheduled',event_time,event_time);
 elsif tg_op='INSERT' and new.schedule_id is null then
  insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values(new.id,'confirmed',event_time,event_time);
 end if;
 foreach h in array array[24,2,1] loop
  if starts-make_interval(hours=>h)>event_time then
   insert into public.booking_notification_jobs(booking_id,kind,due_at,event_at) values(new.id,'reminder_'||h||'h',starts-make_interval(hours=>h),event_time);
  end if;
 end loop;
 return new;
end $$;
create or replace function public.my_booking_notices()
returns table(id uuid,kind text,class_date date,start_time time,due_at timestamptz)
language sql volatile security definer set search_path=public as $$
  with cutoff as materialized (select clock_timestamp() as current_time_at)
  select j.id,j.kind,b.class_date,b.start_time,j.due_at
  from public.booking_notification_jobs j join public.bookings b on b.id=j.booking_id cross join cutoff
  where b.client_id=public.my_client_id()
    and j.status in ('pending','processing','sent','failed')
    and j.due_at<=cutoff.current_time_at and j.due_at>=cutoff.current_time_at-interval '30 days'
    and ((j.kind='canceled' and b.status in ('cancelado','cancelado_tarde'))
      or (j.kind in ('confirmed','rescheduled') and b.status in ('agendado','confirmado'))
      or (j.kind like 'reminder%' and b.status in ('agendado','confirmado')
          and (b.class_date+b.start_time) at time zone 'America/Sao_Paulo'>cutoff.current_time_at))
  order by j.due_at desc,j.id desc limit 20;
$$;

-- Avisos da Sara: inclui remarcação e reposição feitas pelo aluno.
create or replace function public.alert_student_booking() returns trigger
language plpgsql security definer set search_path=public as $$
declare quando text := to_char(new.class_date,'DD/MM')||' às '||to_char(new.start_time,'HH24:MI');
 quem text; link text := '/master/agenda?d='||new.class_date;
begin
  if auth.uid() is null or public.is_studio_operator() then return new; end if;
  quem := public.client_label(new.client_id);
  if tg_op='INSERT' then
    if new.status in ('agendado','confirmado') then
      insert into public.staff_alerts(kind,client_id,title,body,link)
      values('booking',new.client_id,quem||case when new.is_makeup then ' agendou reposição' else ' agendou aula' end,quando,link);
    end if;
  elsif new.status in ('cancelado','cancelado_tarde') and old.status not in ('cancelado','cancelado_tarde') then
    insert into public.staff_alerts(kind,client_id,title,body,link)
    values('cancel',new.client_id,quem||' desmarcou aula',quando||case when new.status='cancelado_tarde' then ' (fora do prazo)' else '' end,link);
  elsif (new.class_date,new.start_time) is distinct from (old.class_date,old.start_time) then
    insert into public.staff_alerts(kind,client_id,title,body,link)
    values('reschedule',new.client_id,quem||' remarcou aula','De '||to_char(old.class_date,'DD/MM')||' às '||to_char(old.start_time,'HH24:MI')||' para '||quando,link);
  end if;
  return new;
end $$;
drop trigger bookings_alert_student on public.bookings;
create trigger bookings_alert_student after insert or update of status,class_date,start_time on public.bookings
 for each row execute function public.alert_student_booking();

-- Aulas já marcadas nos feriados saem da agenda (reabrir a data em Calendário devolve todas).
select public.cancel_core(b.id,'fechamento',false) from public.bookings b
 where b.status in ('agendado','confirmado') and b.class_date+b.start_time>public.sp_now()
   and exists(select 1 from public.studio_closures c where c.blocks and b.class_date between c.starts_on and c.ends_on);

-- ---------- Permissões ----------
revoke execute on function public.slot_block(date,time),public.slot_capacity(date,time),public.notify_waitlist(date,time,uuid),public.bookings_freed(),
 public.override_freed(),public.grant_booking_credit(public.bookings,text),public.cancel_core(uuid,text,boolean),public.restore_core(uuid),
 public.book_core(uuid,date,time,text,text,boolean),public.generate_fixed(uuid) from public,anon,authenticated;
revoke execute on function public.sp_now(),public.availability(date,date),public.book_makeup(date,time,uuid,text),public.operator_cancel(uuid,text),public.restore_booking(uuid),
 public.reschedule_booking(uuid,date,time),public.toggle_waitlist(date,time),public.grant_makeup(uuid,text),public.revoke_makeup(uuid),
 public.set_client_schedule(uuid,jsonb,date),public.block_slot(date,time,text,boolean),public.unblock_slot(date,time),
 public.save_closure(uuid,text,text,date,date,boolean,boolean,text,text),public.delete_closure(uuid),public.closure_impact(date,date) from public,anon;
grant execute on function public.sp_now(),public.availability(date,date),public.book_makeup(date,time,uuid,text),public.operator_cancel(uuid,text),public.restore_booking(uuid),
 public.reschedule_booking(uuid,date,time),public.toggle_waitlist(date,time),public.grant_makeup(uuid,text),public.revoke_makeup(uuid),
 public.set_client_schedule(uuid,jsonb,date),public.block_slot(date,time,text,boolean),public.unblock_slot(date,time),
 public.save_closure(uuid,text,text,date,date,boolean,boolean,text,text),public.delete_closure(uuid),public.closure_impact(date,date) to authenticated;
commit;
