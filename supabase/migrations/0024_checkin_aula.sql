-- "Como você está hoje?": antes da aula, o aluno conta dor, sono e disposição. A Sara vê antes de ele chegar.
-- Dado de saúde (LGPD): só o próprio aluno e a administração leem. A gravação passa sempre por save_checkin().
begin;

create table public.class_checkins (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  class_date date not null,  -- se a aula for remarcada, a resposta deixa de valer para a nova data
  pain smallint not null check (pain between 0 and 10),
  sleep text not null check (sleep in ('bem','mais_ou_menos','mal')),
  energy text not null check (energy in ('alta','normal','baixa')),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index class_checkins_date on public.class_checkins(class_date);
create index class_checkins_client on public.class_checkins(client_id, class_date desc);
alter table public.class_checkins enable row level security;
revoke all on public.class_checkins from public, anon, authenticated;
grant select on public.class_checkins to authenticated;
create policy checkins_read on public.class_checkins for select to authenticated
  using (public.is_studio_operator() or client_id = public.my_client_id());

-- Vale no dia da aula, até a hora de começar. O aluno pode corrigir a resposta nesse período.
create function public.save_checkin(p_booking uuid,p_pain int,p_sleep text,p_energy text,p_note text default null) returns void
language plpgsql security definer set search_path=public as $$
declare b public.bookings; before smallint;
begin
 select * into b from public.bookings where id=p_booking for share;
 if not found or b.client_id is distinct from public.my_client_id() then raise exception 'ACESSO_NEGADO'; end if;
 if b.status not in ('agendado','confirmado') or b.class_date<>public.sp_now()::date or b.class_date+b.start_time<=public.sp_now() then raise exception 'CHECKIN_FECHADO'; end if;
 if p_pain is null or p_pain not between 0 and 10 or p_sleep is null or p_sleep not in ('bem','mais_ou_menos','mal')
  or p_energy is null or p_energy not in ('alta','normal','baixa') or char_length(p_note)>200 then raise exception 'DADOS_INVALIDOS'; end if;
 select pain into before from public.class_checkins where booking_id=b.id and class_date=b.class_date;
 insert into public.class_checkins(booking_id,client_id,class_date,pain,sleep,energy,note)
 values(b.id,b.client_id,b.class_date,p_pain,p_sleep,p_energy,nullif(trim(p_note),''))
 on conflict (booking_id) do update set class_date=excluded.class_date,pain=excluded.pain,sleep=excluded.sleep,energy=excluded.energy,note=excluded.note,updated_at=now();
 -- Dor forte: aviso no celular da Sara, uma vez por aula e sem o dado de saúde no texto (aparece na tela bloqueada).
 if p_pain>=7 and coalesce(before,0)<7 then
  insert into public.app_notices(client_id,kind,title,body,url,dedupe)
  values(null,'staff',public.client_label(b.client_id)||' precisa de atenção hoje','Aula às '||to_char(b.start_time,'HH24:MI')||'. Toque para ver como chega.',
   '/master/ficha/'||b.client_id,'checkin:'||b.id||':'||b.class_date)
  on conflict (dedupe) do nothing;
 end if;
end $$;
revoke execute on function public.save_checkin(uuid,int,text,text,text) from public,anon;
grant execute on function public.save_checkin(uuid,int,text,text,text) to authenticated;

-- O lembrete de 2 horas, que já existe, passa a convidar para responder (se ainda não respondeu). O resto da função é igual ao da 0018.
create or replace function public.claim_push(p_secret text) returns jsonb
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
   to_char(b.class_date,'DD/MM')||' às '||to_char(b.start_time,'HH24:MI')||case when k.ask then '. Conte à Sara como você está hoje.' else '' end,
   case when k.ask then '/aluno#hoje' else '/aluno/agendar' end
  from j join public.bookings b on b.id=j.booking_id
  cross join lateral (select j.kind='reminder_2h' and not exists(select 1 from public.class_checkins q where q.booking_id=b.id and q.class_date=b.class_date) ask) k
  where (j.kind='canceled')=(b.status in ('cancelado','cancelado_tarde')) and (j.kind='canceled' or b.status in ('agendado','confirmado')))
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'body',m.body,'url',m.url,'subs',coalesce((
   select jsonb_agg(jsonb_build_object('endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)) from public.push_subscriptions s
   where s.user_id in (select c.user_id from public.clients c where c.id=m.client_id and c.access_enabled)
    or (m.client_id is null and s.user_id in (select user_id from public.user_roles where role in ('master','admin')))),'[]'::jsonb))),'[]'::jsonb)
 into items from msg m;
 return jsonb_build_object('public_key',cfg.public_key,'private_jwk',cfg.private_jwk,'subject',cfg.app_url,'items',items);
end $$;

commit;
