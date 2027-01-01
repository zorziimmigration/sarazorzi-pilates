-- Requisitos da Sara, parte 3: notificações no celular (Web Push).
-- As chaves são criadas pelo próprio app quando a administração toca em "Ativar notificações".
-- O pg_cron roda a cada minuto e chama o app só quando há aviso para enviar.
begin;
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions(user_id);
create table public.push_config (
  id int primary key default 1 check (id=1),
  public_key text not null, private_jwk jsonb not null, secret text not null check (char_length(secret) >= 32), app_url text not null check (app_url like 'https://%'),
  last_call_at timestamptz, created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
alter table public.push_config enable row level security;
revoke all on public.push_subscriptions, public.push_config from public, anon, authenticated;  -- só pelas funções abaixo

create function public.push_public_key() returns text
language sql stable security definer set search_path=public as $$ select public_key from public.push_config where id=1 $$;

create function public.save_push_subscription(p_endpoint text,p_p256dh text,p_auth text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if public.my_client_id() is null and not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 -- somente os serviços de push dos navegadores: impede usar o envio para acessar outros endereços
 if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' then raise exception 'DADOS_INVALIDOS'; end if;
 insert into public.push_subscriptions(user_id,endpoint,p256dh,auth) values(auth.uid(),p_endpoint,p_p256dh,p_auth)
 on conflict (endpoint) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth;
 delete from public.push_subscriptions where user_id=auth.uid() and id not in
  (select id from public.push_subscriptions where user_id=auth.uid() order by created_at desc limit 10);
end $$;
create function public.delete_push_subscription(p_endpoint text) returns void
language sql security definer set search_path=public as $$ delete from public.push_subscriptions where endpoint=p_endpoint and user_id=auth.uid() $$;

create function public.init_push(p_public text,p_private jsonb,p_secret text,p_url text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 -- as chaves nunca são trocadas depois de criadas: isso desligaria os celulares já inscritos
 insert into public.push_config(public_key,private_jwk,secret,app_url) values(p_public,p_private,p_secret,rtrim(p_url,'/'))
 on conflict (id) do update set app_url=excluded.app_url;
end $$;
create function public.push_status() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 return jsonb_build_object('configured',exists(select 1 from public.push_config),
  'cron',exists(select 1 from pg_extension where extname='pg_cron') and exists(select 1 from pg_extension where extname='pg_net'),
  'last_call_at',(select last_call_at from public.push_config),
  'students',(select count(distinct s.user_id) from public.push_subscriptions s join public.clients c on c.user_id=s.user_id));
end $$;

create function public.push_due() returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.app_notices where status<>'sent' and due_at<=now())
  or exists(select 1 from public.booking_notification_jobs where status in ('pending','processing') and due_at<=now());
$$;

-- Entrega ao app os avisos vencidos, já com os aparelhos de destino. Exige o segredo guardado no banco.
create function public.claim_push(p_secret text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare cfg public.push_config; items jsonb;
begin
 select * into cfg from public.push_config where id=1;
 if not found or p_secret is null or p_secret<>cfg.secret then raise exception 'ACESSO_NEGADO'; end if;
 update public.push_config set last_call_at=now() where id=1;
 -- atrasados demais para fazer sentido no celular (continuam visíveis no app)
 update public.app_notices set status='sent' where status<>'sent' and (due_at<now()-interval '12 hours' or attempts>=3);
 update public.booking_notification_jobs set status='sent' where status in ('pending','processing') and due_at<=now()
  and (due_at<now()-interval '30 minutes' or attempts>=3);
 with n as (
  update public.app_notices set status='processing',attempts=attempts+1,claimed_at=now() where id in (
   select id from public.app_notices where due_at<=now() and (status='pending' or (status='processing' and claimed_at<now()-interval '5 minutes'))
   order by due_at limit 60 for update skip locked) returning id,client_id,title,body,url),
 j as (
  update public.booking_notification_jobs set status='processing',attempts=attempts+1,claimed_at=now() where id in (
   select id from public.booking_notification_jobs where due_at<=now() and (status='pending' or (status='processing' and claimed_at<now()-interval '5 minutes'))
   order by due_at limit 60 for update skip locked) returning id,booking_id,kind),
 msg as (
  select 'n:'||id id,client_id,title,coalesce(body,'') body,url from n
  union all
  select 'j:'||j.id,b.client_id,
   case j.kind when 'confirmed' then case when b.is_makeup then 'Reposição confirmada' else 'Aula confirmada' end when 'rescheduled' then 'Aula remarcada'
    when 'canceled' then 'Aula desmarcada' when 'reminder_24h' then 'Sua aula é amanhã' when 'reminder_2h' then 'Sua aula é daqui a 2 horas' else 'Sua aula é daqui a 1 hora' end,
   to_char(b.class_date,'DD/MM')||' às '||to_char(b.start_time,'HH24:MI'),'/aluno/agendar'
  from j join public.bookings b on b.id=j.booking_id
  where (j.kind='canceled')=(b.status in ('cancelado','cancelado_tarde')) and (j.kind='canceled' or b.status in ('agendado','confirmado')))
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'body',m.body,'url',m.url,'subs',coalesce((
   select jsonb_agg(jsonb_build_object('endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)) from public.push_subscriptions s
   where s.user_id in (select c.user_id from public.clients c where c.id=m.client_id and c.access_enabled)
    or (m.client_id is null and s.user_id in (select user_id from public.user_roles where role in ('master','admin')))),'[]'::jsonb))),'[]'::jsonb)
 into items from msg m;
 return jsonb_build_object('public_key',cfg.public_key,'private_jwk',cfg.private_jwk,'subject',cfg.app_url,'items',items);
end $$;
create function public.finish_push(p_secret text,p_ids text[],p_gone text[]) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.push_config where secret=p_secret) then raise exception 'ACESSO_NEGADO'; end if;
 update public.app_notices set status='sent' where 'n:'||id=any(p_ids);
 update public.booking_notification_jobs set status='sent' where 'j:'||id=any(p_ids) and status='processing';
 delete from public.push_subscriptions where endpoint=any(p_gone);
end $$;

-- Todo aviso da Sara também vai para o celular dela.
create function public.push_staff_alert() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 insert into public.app_notices(client_id,kind,title,body,url) values(null,'staff',new.title,new.body,coalesce(new.link,'/master'));
 return null;
end $$;
create trigger staff_alerts_push after insert on public.staff_alerts for each row execute function public.push_staff_alert();

-- Chamada a cada minuto pelo pg_cron.
create function public.push_tick() returns void
language plpgsql security definer set search_path=public as $$
declare cfg public.push_config;
begin
 perform public.maintenance();
 select * into cfg from public.push_config where id=1;
 if found and public.push_due() then
  execute 'select net.http_post(url:=$1,body:=$2,headers:=$3,timeout_milliseconds:=20000)'
   using cfg.app_url||'/api/push','{}'::jsonb,jsonb_build_object('Content-Type','application/json','x-push-secret',cfg.secret);
 end if;
end $$;

revoke execute on function public.push_due(),public.push_staff_alert(),public.push_tick() from public,anon,authenticated;
revoke execute on function public.push_public_key(),public.save_push_subscription(text,text,text),public.delete_push_subscription(text),
 public.init_push(text,jsonb,text,text),public.push_status(),public.claim_push(text),public.finish_push(text,text[],text[]) from public,anon;
grant execute on function public.push_public_key(),public.save_push_subscription(text,text,text),public.delete_push_subscription(text),
 public.init_push(text,jsonb,text,text),public.push_status() to authenticated;
grant execute on function public.claim_push(text),public.finish_push(text,text[],text[]) to anon,authenticated;  -- protegidas pelo segredo

-- Nada do histórico antigo vira notificação quando o envio for ligado.
update public.booking_notification_jobs set status='sent' where status in ('pending','processing') and due_at<=now();
commit;

-- Agendador. Se as extensões não puderem ser ativadas aqui, ative pg_cron e pg_net em Database > Extensions
-- e rode de novo somente este bloco. O restante do app funciona sem ele.
do $$ begin
 create extension if not exists pg_cron;
 create extension if not exists pg_net;
 perform cron.schedule('sara-zorzi-avisos','* * * * *','select public.push_tick()');
exception when others then raise warning 'Agendador não ativado: %', sqlerrm;
end $$;
