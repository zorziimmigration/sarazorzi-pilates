-- Pedidos da Sara de 24/12/2026: novo horário de funcionamento, abrir e fechar horários pelo app,
-- emendas fechadas e serviços e produtos só para apresentação.
-- Compatível com a versão anterior do app: aplicar antes de publicar o código novo.
begin;

-- ---------- Horário fechado para novos agendamentos ----------
-- Diferente de bloquear (que cancela as aulas): quem já está marcado, inclusive com horário fixo, continua.
alter table public.time_slots add column closed boolean not null default false;      -- toda semana
alter table public.slot_overrides add column open boolean;                           -- só na data; null segue a semana

create function public.slot_is_open(p_date date,p_time time) returns boolean
language sql stable security definer set search_path=public as $$
 select coalesce((select o.open from public.slot_overrides o where o.class_date=p_date and o.start_time=p_time),
  (select not t.closed from public.time_slots t where t.weekday=extract(isodow from p_date)::int and t.start_time=p_time and t.active),true);
$$;

-- Vale para qualquer caminho: agendar, repor, remarcar, série semanal e lista de espera.
create function public.guard_open_slot() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if tg_op='UPDATE' and (new.class_date,new.start_time)=(old.class_date,old.start_time) then return new; end if;
 if new.class_date+new.start_time>public.sp_now() and not public.slot_is_open(new.class_date,new.start_time) then raise exception 'HORARIO_FECHADO'; end if;
 return new;
end $$;
create trigger bookings_open_slot before update of class_date,start_time on public.bookings for each row execute function public.guard_open_slot();
create trigger bookings_open_slot_new before insert on public.bookings for each row when (new.schedule_id is null) execute function public.guard_open_slot();
create trigger waitlist_open_slot before insert on public.waitlist for each row execute function public.guard_open_slot();

create function public.guard_open_schedule() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from public.time_slots where weekday=new.weekday and start_time=new.start_time and closed)
  and not exists(select 1 from public.client_schedules where client_id=new.client_id and weekday=new.weekday and start_time=new.start_time)
 then raise exception 'HORARIO_FECHADO'; end if;
 return new;
end $$;
create trigger schedules_open_slot before insert on public.client_schedules for each row execute function public.guard_open_schedule();

create or replace function public.notify_waitlist(p_date date, p_time time, p_except uuid default null) returns void
language plpgsql security definer set search_path=public as $$
begin
  if p_date+p_time <= public.sp_now() or not public.slot_is_open(p_date,p_time) then return; end if;
  if (select count(*) from public.bookings where class_date=p_date and start_time=p_time and status not in ('cancelado','cancelado_tarde'))
     >= public.slot_capacity(p_date,p_time) then return; end if;
  with w as (update public.waitlist set notified_at=now() where class_date=p_date and start_time=p_time
     and client_id is distinct from p_except and (notified_at is null or notified_at < now()-interval '10 minutes') returning client_id)
  insert into public.app_notices(client_id,kind,title,body,url)
  select client_id,'vaga','Abriu uma vaga!',to_char(p_date,'DD/MM')||' às '||to_char(p_time,'HH24:MI')||'. Reserve antes que outra pessoa pegue.','/aluno/agendar?d='||p_date from w;
end $$;

-- O aluno não recebe horários fechados, exceto o da própria aula. A administração recebe todos, com a situação.
drop function public.availability(date,date);
create function public.availability(p_from date,p_to date)
returns table(class_date date,start_time time,capacity int,booked int,mine boolean,kind text,closed text,waiting boolean,open boolean)
language sql stable security definer set search_path=public as $$
 with me as (select public.my_client_id() as id, public.is_studio_operator() as op),
 days as (select d::date as class_date from generate_series(p_from,least(p_to,p_from+62),'1 day') d),
 taken as (select b.class_date,b.start_time,count(*)::int n,bool_or(b.client_id=(select id from me)) mine from public.bookings b
   where b.class_date between p_from and least(p_to,p_from+62) and b.status not in ('cancelado','cancelado_tarde') group by 1,2)
 select d.class_date,s.start_time,public.slot_capacity(d.class_date,s.start_time),coalesce(t.n,0),coalesce(t.mine,false),
  coalesce((select o.kind from public.slot_overrides o where o.class_date=d.class_date and o.start_time=s.start_time),s.kind),
  (select c.title from public.studio_closures c where c.blocks and d.class_date between c.starts_on and c.ends_on order by c.starts_on limit 1),
  exists(select 1 from public.waitlist w where w.class_date=d.class_date and w.start_time=s.start_time and w.client_id=(select id from me)),
  o.is_open
 from days d join public.time_slots s on s.weekday=extract(isodow from d.class_date)::int and s.active
 cross join lateral (select public.slot_is_open(d.class_date,s.start_time) as is_open) o
 left join taken t on t.class_date=d.class_date and t.start_time=s.start_time
 where (select op or id is not null from me) and (o.is_open or coalesce(t.mine,false) or (select op from me))
 order by 1,2;
$$;

-- Abre ou fecha um horário só na data ou em todas as semanas. Nunca cancela aulas.
create function public.set_slot_open(p_date date,p_time time,p_open boolean,p_weekly boolean) returns void
language plpgsql security definer set search_path=public as $$
declare w int:=extract(isodow from p_date)::int; padrao boolean;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_date is null or p_time is null or p_open is null or p_weekly is null then raise exception 'DADOS_INVALIDOS'; end if;
 if p_weekly then
  update public.time_slots set closed=not p_open where weekday=w and start_time=p_time and active;
  if not found then raise exception 'INDISPONIVEL'; end if;
  update public.slot_overrides set open=null where class_date=p_date and start_time=p_time;
 else
  select not closed into padrao from public.time_slots where weekday=w and start_time=p_time and active;
  if not found then raise exception 'INDISPONIVEL'; end if;
  insert into public.slot_overrides(class_date,start_time,open) values(p_date,p_time,nullif(p_open,padrao))
  on conflict (class_date,start_time) do update set open=excluded.open;
 end if;
 delete from public.slot_overrides where class_date=p_date and start_time=p_time and open is null and not blocked and capacity is null and kind is null;
 insert into public.audit_logs(actor,action,entity,details) values(auth.uid(),case when p_open then 'open_slot' else 'close_slot' end,'time_slots',
  jsonb_build_object('date',p_date,'time',p_time,'weekly',p_weekly));
end $$;

-- ---------- Funcionamento: segunda a sexta, das 7h às 11h e das 14h às 19h ----------
-- Os demais horários ficam fechados, prontos para a Sara abrir quando quiser.
insert into public.time_slots(weekday,start_time,capacity,active,closed)
select w,make_time(h,0,0),4,true,not (h between 7 and 10 or h between 14 and 18) from generate_series(1,5) w, generate_series(6,19) h
on conflict (weekday,start_time) do update set active=true,closed=excluded.closed;

-- ---------- Emendas fechadas, sem reposição ----------
-- Feriado na quinta fecha a sexta; feriado na terça fecha a segunda. A Sara pode reabrir em Calendário.
update public.studio_closures e set blocks=true,gives_makeup=false,updated_at=now()
 where e.kind='emenda' and not e.blocks and e.starts_on=e.ends_on and e.starts_on>=public.sp_now()::date
  and exists(select 1 from public.studio_closures h where h.blocks and h.kind in ('nacional','estadual','municipal')
   and ((extract(isodow from h.ends_on)=4 and e.starts_on=h.ends_on+1) or (extract(isodow from h.starts_on)=2 and e.starts_on=h.starts_on-1)));
select public.cancel_core(b.id,'fechamento',false) from public.bookings b
 where b.status in ('agendado','confirmado') and b.class_date+b.start_time>public.sp_now()
   and exists(select 1 from public.studio_closures c where c.blocks and c.kind='emenda' and b.class_date between c.starts_on and c.ends_on);

-- ---------- Serviços e produtos só para apresentação ----------
update public.studio_services set active=true,bookable=false,cta=null
 where name in ('Massagem terapêutica','Ventosaterapia','Tratamentos para analgesia','Camiseta do Pilates','Regata do Pilates');
update public.studio_services set name='Tratamentos de analgesia' where name='Tratamentos para analgesia';
update public.studio_services set name='Camiseta do Studio' where name='Camiseta do Pilates';
update public.studio_services set name='Regata do Studio' where name='Regata do Pilates';

-- ---------- Minuta do contrato (segue sem publicar) ----------
update public.studio_term_draft set body=replace(replace(body,'das 6h às 20h','das 7h às 11h e das 14h às 19h'),
 '[CONFIRMAR: aulas que caem em feriados e emendas não geram reposição nem desconto na mensalidade.]',
 E'Aulas que caem em feriados e emendas não geram reposição.\n[CONFIRMAR: essas datas também não geram desconto na mensalidade.]');

revoke execute on function public.slot_is_open(date,time),public.guard_open_slot(),public.guard_open_schedule() from public,anon,authenticated;
revoke execute on function public.availability(date,date),public.set_slot_open(date,time,boolean,boolean) from public,anon;
grant execute on function public.availability(date,date),public.set_slot_open(date,time,boolean,boolean) to authenticated;
commit;
