-- Requisitos da Sara, parte 2: cadastro completo, termo com aceite, planos, serviços com cores,
-- pagamentos do aluno, contato do estúdio e relatório mensal.
begin;

-- ---------- Contato do estúdio ----------
alter table public.settings add column instagram text, add column maps_url text, add column pix_key text;
update public.settings set
  whatsapp = '(11) 93277-6630',
  instagram = 'studiosarazorzi',
  address = 'Rua Professora Adelaide Pontes Laureano, 173, Jardim Samambaia, Jundiaí – SP'
where id = 1;
create or replace view public.student_settings with (security_barrier=true) as
 select studio_name,class_minutes,max_days_ahead,cancel_limit_hours,whatsapp,address,instagram,maps_url,pix_key,makeup_days,makeup_month_limit,min_advance_minutes
 from public.settings where public.my_client_id() is not null;

-- Contato e regras de reposição: Sara e Master. E-mails de acesso seguem só com o Master.
create function public.update_studio_info(p jsonb) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 update public.settings set
  whatsapp=left(nullif(trim(p->>'whatsapp'),''),40), address=left(nullif(trim(p->>'address'),''),300),
  instagram=left(nullif(regexp_replace(trim(p->>'instagram'),'^(https?://)?(www\.)?(instagram\.com/)?@?([A-Za-z0-9._]*).*$','\4'),''),60),
  maps_url=case when p->>'maps_url' ~ '^https://' then left(trim(p->>'maps_url'),500) end,
  pix_key=left(nullif(trim(p->>'pix_key'),''),140),
  makeup_days=nullif(p->>'makeup_days','')::int, makeup_month_limit=nullif(p->>'makeup_month_limit','')::int,
  cancel_limit_hours=coalesce(nullif(p->>'cancel_limit_hours','')::int,cancel_limit_hours),
  closure_gives_makeup=coalesce((p->>'closure_gives_makeup')::boolean,false), updated_at=now()
 where id=1;
 insert into public.audit_logs(actor,action,entity,details) values(auth.uid(),'update_studio_info','settings',p);
end $$;

-- ---------- Planos ----------
create table public.studio_plans (
  weekly_sessions int primary key check (weekly_sessions between 1 and 5),
  price_cents int not null check (price_cents >= 0),
  updated_at timestamptz not null default now()
);
insert into public.studio_plans(weekly_sessions,price_cents) values (1,25000),(2,38000),(3,50000);
alter table public.studio_plans enable row level security;
revoke all on public.studio_plans from public, anon, authenticated;
grant select, update on public.studio_plans to authenticated;
create policy plans_read on public.studio_plans for select to authenticated using (public.is_studio_operator() or public.my_client_id() is not null);
create policy plans_write on public.studio_plans for update to authenticated using (public.is_studio_operator()) with check (public.is_studio_operator());
alter table public.clients alter column due_day set default 10;

-- ---------- Cadastro completo ----------
alter table public.clients
  add column address text check (char_length(address) <= 300),
  add column emergency_name text check (char_length(emergency_name) <= 200),
  add column emergency_phone text check (char_length(emergency_phone) <= 40),
  add column health_restrictions text check (char_length(health_restrictions) <= 2000),  -- só a administração vê
  add column ended_on date,
  add column contract_path text;                                                          -- arquivo do contrato individual
create or replace view public.student_profile with (security_barrier=true) as
 select id,user_id,full_name,phone,email,joined_on,birth_date,address,emergency_name,emergency_phone,weekly_sessions,due_day
 from public.clients where id=public.my_client_id();
create function public.update_my_contact(p_birth date,p_address text,p_emergency_name text,p_emergency_phone text) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id();
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 update public.clients set birth_date=coalesce(p_birth,birth_date),address=nullif(trim(p_address),''),
  emergency_name=nullif(trim(p_emergency_name),''),emergency_phone=nullif(trim(p_emergency_phone),'') where id=c;
end $$;

-- Contrato encerrado ou pausado: libera a agenda; encerrado também perde o acesso.
create function public.client_status_before() returns trigger language plpgsql set search_path=public as $$
begin
 if new.status in ('inativo','cancelado') and old.status not in ('inativo','cancelado') then
  new.access_enabled:=false; new.ended_on:=(now() at time zone 'America/Sao_Paulo')::date;
 elsif new.status not in ('inativo','cancelado') and old.status in ('inativo','cancelado') then
  new.access_enabled:=true; new.ended_on:=null;
 end if;
 return new;
end $$;
create function public.client_status_after() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status is not distinct from old.status then return null; end if;
 if new.status in ('inativo','cancelado','pausado') then
  delete from public.bookings where client_id=new.id and schedule_id is not null and status in ('agendado','confirmado')
   and class_date+start_time>public.sp_now();
  perform public.cancel_core(b.id,'remocao',false) from public.bookings b where b.client_id=new.id and b.status in ('agendado','confirmado')
   and b.class_date+b.start_time>public.sp_now();
  delete from public.waitlist where client_id=new.id;
  if new.status in ('inativo','cancelado') then delete from public.client_schedules where client_id=new.id; end if;
 elsif old.status='pausado' then perform public.generate_fixed(new.id);
 end if;
 insert into public.audit_logs(actor,action,entity,entity_id,details)
 values(auth.uid(),'client_status','clients',new.id,jsonb_build_object('from',old.status,'to',new.status));
 return null;
end $$;
revoke execute on function public.client_status_before(),public.client_status_after() from public,anon,authenticated;
create trigger clients_status_before before update of status on public.clients for each row execute function public.client_status_before();
create trigger clients_status_after after update of status on public.clients for each row execute function public.client_status_after();

-- Registro de alterações do cadastro: guarda quais campos mudaram, sem copiar dados pessoais.
create function public.audit_client() returns trigger language plpgsql security definer set search_path=public as $$
declare f text[];
begin
 select array_agg(n.key order by n.key) into f from jsonb_each(to_jsonb(new)) n where n.value is distinct from to_jsonb(old)->n.key;
 if f is not null then insert into public.audit_logs(actor,action,entity,entity_id,details)
  values(auth.uid(),'client_update','clients',new.id,jsonb_build_object('fields',f)); end if;
 return null;
end $$;
revoke execute on function public.audit_client() from public,anon,authenticated;
create trigger clients_audit after update on public.clients for each row execute function public.audit_client();

-- Contratos individuais em PDF ou foto: pasta privada, só a administração acessa.
do $$ begin
 if to_regclass('storage.buckets') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('contratos','contratos',false,10485760,array['application/pdf','image/jpeg','image/png']) on conflict (id) do nothing;
  create policy contratos_operator on storage.objects for all to authenticated
   using (bucket_id='contratos' and public.is_studio_operator()) with check (bucket_id='contratos' and public.is_studio_operator());
 end if;
end $$;

-- ---------- Termo de ciência ----------
-- Só a versão publicada aparece para os alunos. O rascunho fica guardado até o contrato da Sara estar pronto.
create table public.studio_terms (
  version int primary key,
  title text not null default 'Termo de ciência e regras do estúdio',
  body text not null check (char_length(body) between 1 and 30000),
  change_note text check (char_length(change_note) <= 500),
  published_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid()
);
create table public.studio_term_draft (id int primary key default 1 check (id=1), body text not null check (char_length(body) <= 30000), updated_at timestamptz not null default now());
create table public.term_acceptances (
  client_id uuid not null references public.clients(id) on delete cascade,
  version int not null references public.studio_terms(version),
  accepted_at timestamptz not null default now(),
  accepted_name text,
  user_id uuid references auth.users(id) on delete set null,
  primary key (client_id, version)
);
alter table public.studio_terms enable row level security;
alter table public.studio_term_draft enable row level security;
alter table public.term_acceptances enable row level security;
revoke all on public.studio_terms, public.studio_term_draft, public.term_acceptances from public, anon, authenticated;
grant select on public.studio_terms, public.studio_term_draft, public.term_acceptances to authenticated;
create policy terms_read on public.studio_terms for select to authenticated using (public.is_studio_operator() or public.my_client_id() is not null);
create policy term_draft_operator on public.studio_term_draft for select to authenticated using (public.is_studio_operator());
create policy acceptances_read on public.term_acceptances for select to authenticated
  using (public.is_studio_operator() or client_id = public.my_client_id());

insert into public.studio_term_draft(body) values (
'# 1. Aulas
As aulas de Pilates têm duração de 50 minutos e acontecem de segunda a sexta-feira, das 6h às 20h, em turmas de até 4 alunos por horário.

# 2. Planos e mensalidade
Plano 1x por semana (4 aulas por mês): R$ 250,00.
Plano 2x por semana (8 aulas por mês): R$ 380,00.
Plano 3x por semana (12 aulas por mês): R$ 500,00.
O pagamento deve ser feito até o dia 10 de cada mês.

# 3. Faltas e avisos
Para desmarcar ou remarcar uma aula, avise pelo aplicativo com no mínimo 2 horas de antecedência.
Faltas sem aviso, ou avisadas com menos de 2 horas, não dão direito a reposição.

# 4. Reposições
Não há limite de reposições por mês nem prazo para realizá-las. As reposições são combinadas diretamente com a professora e dependem da disponibilidade da agenda, principalmente em viagens ou ausências prolongadas.

# 5. Feriados, emendas e férias
Não há aula em feriados e em emendas definidas pelo estúdio. As datas ficam no calendário do aplicativo, com antecedência.
[PREENCHER: regra das férias coletivas]

# 6. Encerramento
Para encerrar o plano, avise o estúdio com 30 dias de antecedência.

# 7. Dados pessoais e de saúde
Seus dados são usados apenas para organizar as aulas e cuidar da sua segurança. As informações de saúde são vistas somente pela administração do estúdio. Você pode pedir a correção ou a exclusão dos seus dados quando quiser.');

create function public.current_term_version() returns int
language sql stable security definer set search_path=public as $$ select max(version) from public.studio_terms $$;
-- true quando não há termo publicado ou o aluno já aceitou a versão atual
create function public.term_ok(p_client uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select public.current_term_version() is null or exists(select 1 from public.term_acceptances where client_id=p_client and version=public.current_term_version());
$$;
create function public.my_term_ok() returns boolean
language sql stable security definer set search_path=public as $$ select public.term_ok(public.my_client_id()) $$;

create function public.accept_term(p_version int) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id();
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 if p_version is distinct from public.current_term_version() then raise exception 'TERMO_ATUALIZADO'; end if;
 insert into public.term_acceptances(client_id,version,accepted_name,user_id)
 values(c,p_version,public.client_label(c),auth.uid()) on conflict do nothing;
 if found then insert into public.staff_alerts(kind,client_id,title,body,link)
  values('term',c,public.client_label(c)||' aceitou o termo','Versão '||p_version,'/master/termo'); end if;
end $$;
create function public.save_term_draft(p_body text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 update public.studio_term_draft set body=p_body,updated_at=now() where id=1;
end $$;
create function public.publish_term(p_body text,p_note text) returns int
language plpgsql security definer set search_path=public as $$
declare v int;
begin
 perform pg_catalog.pg_advisory_xact_lock(78164203,2);
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if length(trim(coalesce(p_body,'')))<50 then raise exception 'DADOS_INVALIDOS'; end if;
 if p_body ~* '\[PREENCHER' then raise exception 'TERMO_INCOMPLETO'; end if;
 v:=coalesce(public.current_term_version(),0)+1;
 insert into public.studio_terms(version,body,change_note) values(v,trim(p_body),nullif(trim(p_note),''));
 update public.studio_term_draft set body=trim(p_body),updated_at=now() where id=1;
 insert into public.app_notices(client_id,kind,title,body,url,dedupe)
 select id,'termo','Regras do estúdio atualizadas','Leia e confirme para continuar usando o app.','/aluno/termo','termo-'||v||'-'||id
 from public.clients where access_enabled and status in ('convidado','experimental','ativo','pausado');
 insert into public.audit_logs(actor,action,entity,details) values(auth.uid(),'publish_term','studio_terms',jsonb_build_object('version',v));
 return v;
end $$;
-- Sem aceite da versão atual, o aluno não agenda nem remarca (proteção no banco).
create function public.bookings_require_term() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if tg_op='UPDATE' and (new.class_date,new.start_time) is not distinct from (old.class_date,old.start_time) then return new; end if;
 if new.client_id=public.my_client_id() and not public.term_ok(new.client_id) then raise exception 'TERMO_PENDENTE'; end if;
 return new;
end $$;
create trigger bookings_require_term before insert or update of class_date,start_time on public.bookings
 for each row execute function public.bookings_require_term();

-- ---------- Serviços e produtos ----------
create table public.studio_services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text check (char_length(description) <= 600),
  cta text check (char_length(cta) <= 60),
  kind text not null default 'servico' check (kind in ('servico','produto')),
  color text not null default 'azul' check (color in ('azul','dourado','ameixa','verde','cobre','grafite')),
  duration_min int check (duration_min between 5 and 480),
  price_cents int check (price_cents >= 0),       -- null = sob consulta
  bookable boolean not null default true,         -- aceita pedido pelo app
  active boolean not null default true,
  sort int not null default 100,
  created_at timestamptz not null default now()
);
alter table public.studio_services enable row level security;
revoke all on public.studio_services from public, anon, authenticated;
grant select, insert, update, delete on public.studio_services to authenticated;
create policy services_operator on public.studio_services for all to authenticated using (public.is_studio_operator()) with check (public.is_studio_operator());
create policy services_read on public.studio_services for select to authenticated using (active and public.my_client_id() is not null);
insert into public.studio_services(name,description,cta,kind,color,bookable,active,sort) values
 ('Pilates','Aulas em turmas de até 4 alunos, com acompanhamento de perto em cada movimento.',null,'servico','azul',false,true,10),
 ('Fisioterapia','Avaliação e tratamento individual para dores e reabilitação.','Agende sua avaliação','servico','dourado',true,true,20),
 ('Liberação miofascial','Técnica manual para aliviar tensões e recuperar a mobilidade.','Agende seu horário','servico','ameixa',true,true,30),
 -- Do documento de requisitos; ficam ocultos até a Sara ativar.
 ('Massagem terapêutica','Sessão individual para relaxar a musculatura e aliviar dores.','Agende seu horário','servico','verde',true,false,40),
 ('Ventosaterapia','Aplicação de ventosas para alívio de tensões musculares.','Agende seu horário','servico','cobre',true,false,50),
 ('Tratamentos para analgesia','Recursos da fisioterapia voltados ao alívio da dor.','Agende seu horário','servico','grafite',true,false,60),
 ('Camiseta do Pilates','Camiseta do Studio Sara Zorzi.','Tenho interesse','produto','azul',true,false,70),
 ('Regata do Pilates','Regata do Studio Sara Zorzi.','Tenho interesse','produto','dourado',true,false,80);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  service_id uuid references public.studio_services(id) on delete set null,
  service_name text not null,
  color text not null default 'azul',
  message text check (char_length(message) <= 500),
  status text not null default 'pendente' check (status in ('pendente','confirmado','recusado','concluido','cancelado')),
  class_date date,
  start_time time,
  reply text check (char_length(reply) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'confirmado' or class_date is null = (start_time is null))
);
create index service_requests_open on public.service_requests(status, created_at desc);
create index service_requests_day on public.service_requests(class_date) where status = 'confirmado';
alter table public.service_requests enable row level security;
revoke all on public.service_requests from public, anon, authenticated;
grant select on public.service_requests to authenticated;
create policy requests_read on public.service_requests for select to authenticated using (public.is_studio_operator() or client_id = public.my_client_id());

create function public.request_service(p_service uuid,p_message text) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id(); s public.studio_services;
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 select * into s from public.studio_services where id=p_service and active and bookable;
 if not found then raise exception 'INDISPONIVEL'; end if;
 if exists(select 1 from public.service_requests where client_id=c and service_id=s.id and status='pendente') then raise exception 'PEDIDO_ABERTO'; end if;
 insert into public.service_requests(client_id,service_id,service_name,color,message) values(c,s.id,s.name,s.color,left(nullif(trim(p_message),''),500));
 insert into public.staff_alerts(kind,client_id,title,body,link)
 values('request',c,public.client_label(c)||case when s.kind='produto' then ' tem interesse em ' else ' pediu ' end||s.name,left(p_message,180),'/master/servicos');
end $$;
create function public.cancel_my_request(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 update public.service_requests set status='cancelado',updated_at=now() where id=p_id and client_id=public.my_client_id() and status='pendente';
 if not found then raise exception 'ACESSO_NEGADO'; end if;
end $$;
create function public.answer_request(p_id uuid,p_status text,p_date date,p_time time,p_reply text) returns void
language plpgsql security definer set search_path=public as $$
declare r public.service_requests;
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_status not in ('confirmado','recusado','concluido','cancelado') then raise exception 'DADOS_INVALIDOS'; end if;
 update public.service_requests set status=p_status,reply=nullif(trim(p_reply),''),updated_at=now(),
  class_date=case when p_status='confirmado' then p_date else class_date end,
  start_time=case when p_status='confirmado' then p_time else start_time end where id=p_id returning * into r;
 if not found then raise exception 'ACESSO_NEGADO'; end if;
 if p_status in ('confirmado','recusado') then
  insert into public.app_notices(client_id,kind,title,body,url) values(r.client_id,'servico',
   r.service_name||case when p_status='recusado' then ': resposta do estúdio' when r.class_date is null then ' confirmado' else ' marcada' end,
   trim(coalesce(to_char(r.class_date,'DD/MM')||' às '||to_char(r.start_time,'HH24:MI')||'. ','')||coalesce(r.reply,'')),'/aluno/estudio#pedidos');
 end if;
end $$;
create function public.add_session(p_client uuid,p_service uuid,p_date date,p_time time) returns void
language plpgsql security definer set search_path=public as $$
declare i uuid;
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if p_date is null or p_time is null then raise exception 'DADOS_INVALIDOS'; end if;
 insert into public.service_requests(client_id,service_id,service_name,color)
 select p_client,s.id,s.name,s.color from public.studio_services s where s.id=p_service returning id into i;
 perform public.answer_request(i,'confirmado',p_date,p_time,null);
end $$;

-- ---------- Pagamentos vistos pelo aluno ----------
create function public.my_payments()
returns table(competence date,due_on date,amount_cents bigint,paid_cents bigint,paid_on date,method text,status text)
language sql stable security definer set search_path=public as $$
 select e.competence,e.due_on,e.amount_cents,coalesce(s.paid,0)::bigint,s.last_on,s.method,
  case when coalesce(s.paid,0)>=e.amount_cents then 'pago' when e.due_on<public.sp_now()::date then 'atrasado' else 'pendente' end
 from public.finance_entries e
 left join lateral (select sum(x.amount_cents) paid,max(x.paid_on) last_on,(array_agg(x.method order by x.paid_on desc))[1] method
  from public.finance_settlements x where x.entry_id=e.id) s on true
 where e.client_id=public.my_client_id() and e.category_code='monthly_fee' order by e.competence desc limit 36;
$$;

-- ---------- Relatório mensal ----------
create function public.monthly_report(p_month date) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare m date:=date_trunc('month',p_month)::date; n date:=(date_trunc('month',p_month)+interval '1 month')::date; r jsonb;
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 with b as (
  select client_id,count(*) filter(where status not in ('cancelado','cancelado_tarde')) aulas,
   count(*) filter(where status in ('presente','reposicao')) presencas, count(*) filter(where status='falta') faltas,
   count(*) filter(where cancel_kind='aviso') avisadas, count(*) filter(where status='cancelado_tarde') fora_prazo,
   count(*) filter(where (is_makeup and status not in ('cancelado','cancelado_tarde')) or status='reposicao') reposicoes,
   count(*) filter(where status in ('agendado','confirmado')) a_realizar
  from public.bookings where class_date>=m and class_date<n group by client_id),
 f as (select e.client_id,sum(e.amount_cents) devido,sum(coalesce(s.p,0)) pago,min(e.due_on) venc from public.finance_entries e
  left join lateral (select sum(amount_cents) p from public.finance_settlements where entry_id=e.id) s on true
  where e.category_code='monthly_fee' and e.competence=m group by e.client_id),
 rows as (select c.id,public.client_label(c.id) nome,coalesce(b.aulas,0) aulas,coalesce(b.presencas,0) presencas,coalesce(b.faltas,0) faltas,
   coalesce(b.avisadas,0) avisadas,coalesce(b.fora_prazo,0) fora_prazo,coalesce(b.reposicoes,0) reposicoes,coalesce(b.a_realizar,0) a_realizar,
   coalesce(f.devido,0) devido,coalesce(f.pago,0) pago,
   case when f.devido is null then null when f.pago>=f.devido then 'pago' when f.venc<public.sp_now()::date then 'atrasado' else 'pendente' end pagamento
  from public.clients c left join b on b.client_id=c.id left join f on f.client_id=c.id where b.client_id is not null or f.client_id is not null)
 select jsonb_build_object('alunos',coalesce((select jsonb_agg(to_jsonb(rows) order by nome) from rows),'[]'::jsonb),
  'totais',(select jsonb_build_object('aulas',coalesce(sum(aulas),0),'presencas',coalesce(sum(presencas),0),'faltas',coalesce(sum(faltas),0),
   'avisadas',coalesce(sum(avisadas),0),'fora_prazo',coalesce(sum(fora_prazo),0),'reposicoes',coalesce(sum(reposicoes),0),'a_realizar',coalesce(sum(a_realizar),0),
   'devido',coalesce(sum(devido),0),'pago',coalesce(sum(pago),0)) from rows)) into r;
 return r;
end $$;

-- ---------- Rotina automática: horários fixos e avisos com data ----------
create function public.maintenance() returns void
language plpgsql security definer set search_path=public as $$
declare t date:=public.sp_now()::date; morning timestamptz:=(public.sp_now()::date+time '09:00') at time zone 'America/Sao_Paulo';
begin
 update public.settings set maintenance_at=now() where id=1 and (maintenance_at is null or maintenance_at<now()-interval '1 hour');
 if not found then return; end if;
 perform public.generate_fixed();
 delete from public.waitlist where class_date<t;
 -- reposição perto de vencer (só quando a regra tiver prazo)
 insert into public.app_notices(client_id,kind,title,body,url,due_at,dedupe)
 select client_id,'reposicao','Sua reposição vence em breve','Use até '||to_char(expires_on,'DD/MM')||'. Escolha um horário no app.','/aluno/agendar?modo=reposicao',morning,'rep-'||id
 from public.makeup_credits where used_booking_id is null and expires_on between t and t+5 on conflict (dedupe) do nothing;
 -- mensalidade: 3 dias antes, no dia e com atraso de 1 e 7 dias
 insert into public.app_notices(client_id,kind,title,body,url,due_at,dedupe)
 select e.client_id,'pagamento',case when e.due_on<t then 'Mensalidade em aberto' when e.due_on=t then 'Sua mensalidade vence hoje' else 'Sua mensalidade vence dia '||to_char(e.due_on,'DD/MM') end,
  case when e.due_on<t then 'Venceu dia '||to_char(e.due_on,'DD/MM')||'. Se já pagou, desconsidere.' else 'Se já pagou, desconsidere este aviso.' end,
  '/aluno/pagamentos',morning,'pag-'||e.id||'-'||(t-e.due_on)
 from public.finance_entries e join public.clients c on c.id=e.client_id and c.access_enabled
 where e.category_code='monthly_fee' and t-e.due_on in (-3,0,1,7)
  and coalesce((select sum(amount_cents) from public.finance_settlements where entry_id=e.id),0)<e.amount_cents on conflict (dedupe) do nothing;
 -- feriados e férias: 7 dias antes
 insert into public.app_notices(client_id,kind,title,body,url,due_at,dedupe)
 select c.id,'feriado','Não haverá aula: '||k.title,
  case when k.ends_on>k.starts_on then 'De '||to_char(k.starts_on,'DD/MM')||' a '||to_char(k.ends_on,'DD/MM') else to_char(k.starts_on,'DD/MM') end||'. Veja o calendário do estúdio.',
  '/aluno/estudio#calendario',morning,'fech-'||k.id||'-'||k.starts_on||'-'||c.id
 from public.studio_closures k cross join public.clients c
 where k.blocks and k.starts_on between t+1 and t+7 and extract(isodow from k.starts_on)<6 and c.access_enabled and c.status in ('convidado','experimental','ativo')
 on conflict (dedupe) do nothing;
 -- aniversariantes do dia, para a administração
 insert into public.staff_alerts(kind,client_id,title,body,link)
 select 'birthday',c.id,'Hoje é aniversário de '||public.client_label(c.id),'Que tal mandar uma mensagem?','/master/alunos/'||c.id
 from public.clients c where c.status='ativo' and to_char(c.birth_date,'MM-DD')=to_char(t,'MM-DD')
  and not exists(select 1 from public.staff_alerts a where a.kind='birthday' and a.client_id=c.id and a.created_at>now()-interval '2 days');
end $$;
create function public.run_maintenance() returns void
language plpgsql security definer set search_path=public as $$
begin if public.is_studio_operator() then perform public.maintenance(); end if; end $$;

-- ---------- Permissões ----------
revoke execute on function public.maintenance(),public.term_ok(uuid),public.bookings_require_term() from public,anon,authenticated;
revoke execute on function public.update_studio_info(jsonb),public.update_my_contact(date,text,text,text),public.current_term_version(),public.my_term_ok(),
 public.accept_term(int),public.save_term_draft(text),public.publish_term(text,text),public.request_service(uuid,text),public.cancel_my_request(uuid),
 public.answer_request(uuid,text,date,time,text),public.add_session(uuid,uuid,date,time),public.my_payments(),public.monthly_report(date),public.run_maintenance() from public,anon;
grant execute on function public.update_studio_info(jsonb),public.update_my_contact(date,text,text,text),public.current_term_version(),public.my_term_ok(),
 public.accept_term(int),public.save_term_draft(text),public.publish_term(text,text),public.request_service(uuid,text),public.cancel_my_request(uuid),
 public.answer_request(uuid,text,date,time,text),public.add_session(uuid,uuid,date,time),public.my_payments(),public.monthly_report(date),public.run_maintenance() to authenticated;
commit;
