-- Fase 3: reforço de autorização e serialização da agenda. Aplicar em homologação.
begin;

-- Somente identidades verificadas e vinculadas ao endereço autorizado.
create or replace function public.is_master() returns boolean
language sql stable security definer set search_path = public as $$
 select exists(select 1 from public.user_roles r join auth.users u on u.id=r.user_id
 join public.settings s on s.id=1
 where r.user_id=auth.uid() and r.role='master'
 and u.email_confirmed_at is not null and lower(u.email)=lower(s.master_email::text));
$$;
create or replace function public.my_client_id() returns uuid
language sql stable security definer set search_path = public as $$
 select c.id from public.clients c join auth.users u on u.id=c.user_id
 where c.user_id=auth.uid() and c.access_enabled and u.email_confirmed_at is not null
 and lower(u.email)=lower(c.email::text);
$$;

-- Vincular somente após confirmação do email, inclusive na atualização do Auth.
create or replace function public.link_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
 if new.email_confirmed_at is null or new.email is null then return new; end if;
 if exists(select 1 from public.user_roles where user_id=new.id) then return new; end if;
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 perform 1 from public.settings where id=1 for update;
 if exists(select 1 from public.settings where id=1 and lower(master_email::text)=lower(new.email))
 and not exists(select 1 from public.user_roles where role='master') then
   insert into public.user_roles(user_id,role) values(new.id,'master');
   return new;
 end if;
 update public.clients set user_id=new.id,status=case when status='convidado' then 'ativo' else status end
 where lower(email::text)=lower(new.email) and user_id is null and access_enabled;
 if found then insert into public.user_roles(user_id,role) values(new.id,'student') on conflict do nothing; end if;
 return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email_confirmed_at,email on auth.users
 for each row execute function public.link_auth_user();

-- RLS não protege colunas: remover leitura direta do cadastro e das configurações para alunos.
drop policy clients_self_read on public.clients;
drop policy settings_read on public.settings;
create policy settings_master_read on public.settings for select to authenticated using(public.is_master());
drop policy roles_self on public.user_roles;
create policy roles_self on public.user_roles for select to authenticated
 using(public.is_master() or (user_id=auth.uid() and role='student' and public.my_client_id() is not null));
drop policy slots_read on public.time_slots;
drop policy overrides_read on public.slot_overrides;
-- Views com lista explícita de campos e filtros próprios; sem privilégios de escrita.
create view public.student_profile with (security_barrier=true) as
 select id,user_id,full_name,phone,email,joined_on from public.clients where id=public.my_client_id();
create view public.student_settings with (security_barrier=true) as
 select studio_name,class_minutes,max_days_ahead,cancel_limit_hours from public.settings
 where public.my_client_id() is not null;
revoke all on public.student_profile,public.student_settings from public,anon,authenticated;
grant select on public.student_profile,public.student_settings to authenticated;

create or replace function public.update_my_profile(p_name text,p_phone text) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid;
begin
 c:=public.my_client_id();
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 if length(coalesce(p_name,''))>200 or length(coalesce(p_phone,''))>40 then raise exception 'DADOS_INVALIDOS'; end if;
 update public.clients set full_name=nullif(trim(p_name),''),phone=nullif(trim(p_phone),'') where id=c and access_enabled;
 if not found then raise exception 'ACESSO_NEGADO'; end if;
end $$;

-- Uma trava global de agenda é proposital neste estúdio pequeno: simplifica a ordem
-- das transações e serializa reservas, cancelamentos, presença e alterações de capacidade.
create function public.agenda_lock() returns trigger language plpgsql set search_path=public as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 return null;
end $$;
create trigger agenda_settings_lock before update on public.settings for each statement execute function public.agenda_lock();
create trigger agenda_slots_lock before insert or update or delete on public.time_slots for each statement execute function public.agenda_lock();
create trigger agenda_overrides_lock before insert or update or delete on public.slot_overrides for each statement execute function public.agenda_lock();
create trigger agenda_clients_lock before update or delete on public.clients for each statement execute function public.agenda_lock();
create trigger agenda_bookings_lock before insert or update or delete on public.bookings for each statement execute function public.agenda_lock();

-- Um override não pode inventar uma turma fora do horário semanal ativo.
create or replace function public.slot_capacity(p_date date,p_time time) returns int
language plpgsql stable security definer set search_path=public as $$
declare cap int; ov public.slot_overrides;
begin
 select capacity into cap from public.time_slots where weekday=extract(isodow from p_date)::int and start_time=p_time and active;
 if not found then return 0; end if;
 select * into ov from public.slot_overrides where class_date=p_date and start_time is null;
 if found then
 if ov.blocked then return 0; end if;
 cap:=coalesce(ov.capacity,cap);
 end if;
 select * into ov from public.slot_overrides where class_date=p_date and start_time=p_time;
 if found then
 if ov.blocked then return 0; end if;
 cap:=coalesce(ov.capacity,cap);
 end if;
 return cap;
end $$;

-- Rejeitar alterações de agenda que deixariam reservas futuras sem vaga.
create function public.agenda_validate_capacity() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from public.bookings b
 where b.status not in ('cancelado','cancelado_tarde')
 and (b.class_date+b.start_time)>=(now() at time zone 'America/Sao_Paulo')
 group by b.class_date,b.start_time
 having count(*)>public.slot_capacity(b.class_date,b.start_time)) then
 raise exception 'CAPACIDADE_OCUPADA: resolva as reservas existentes antes de alterar o horário';
 end if;
 return null;
end $$;
create trigger agenda_slots_validate after insert or update or delete on public.time_slots for each statement execute function public.agenda_validate_capacity();
create trigger agenda_overrides_validate after insert or update or delete on public.slot_overrides for each statement execute function public.agenda_validate_capacity();

-- Escopo de idempotência por aluno. A chave não pode revelar reservas de terceiros.
alter table public.bookings drop constraint if exists bookings_idempotency_key_key;
create unique index bookings_client_idempotency on public.bookings(client_id,idempotency_key) where idempotency_key is not null;
create or replace function public.book_class(p_date date,p_time time,p_client uuid default null,p_key text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare c uuid; cap int; n int; b public.bookings; id_new uuid; cfg public.settings;
 master boolean; start_at timestamp; end_at timestamp;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 master:=public.is_master();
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
 master:=public.is_master();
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
 if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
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
 where public.is_master() or public.my_client_id() is not null
 order by 1,2;
$$;

-- Remover execução pública implícita das funções privilegiadas.
revoke execute on function public.link_auth_user(),public.agenda_lock(),public.agenda_validate_capacity(),public.slot_capacity(date,time) from public,anon,authenticated;
revoke execute on function public.is_master(),public.my_client_id(),public.availability(date,date),public.book_class(date,time,uuid,text),public.cancel_booking(uuid),public.set_attendance(uuid,text),public.update_my_profile(text,text) from public,anon;
grant execute on function public.is_master(),public.my_client_id(),public.availability(date,date),public.book_class(date,time,uuid,text),public.cancel_booking(uuid),public.set_attendance(uuid,text),public.update_my_profile(text,text) to authenticated;
revoke insert,update,delete,truncate on public.bookings from anon,authenticated;
commit;
