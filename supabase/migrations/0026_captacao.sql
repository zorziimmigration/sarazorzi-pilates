-- Página pública de aula experimental, indicação de amigos e convite para avaliar no Google.
-- Só acrescenta: a versão publicada do app continua funcionando. Aplicar antes de publicar o código novo.
begin;

alter table public.settings
  add column trial_enabled boolean not null default false,      -- a página só abre ao público quando a Sara ligar
  add column trial_note text check (char_length(trial_note) <= 300),
  add column crefito text check (char_length(crefito) <= 30),
  add column referral_note text check (char_length(referral_note) <= 300),
  add column google_review_url text check (google_review_url ~ '^https://' and char_length(google_review_url) <= 500),
  add column review_milestone int not null default 10 check (review_milestone between 1 and 500);

-- Código do convite: aleatório, não identifica o aluno.
create table public.referral_codes (
  client_id uuid primary key references public.clients(id) on delete cascade,
  code text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,10)
);
create table public.trial_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (phone ~ '^[1-9][0-9]{9,10}$'),
  period text not null default 'tanto_faz' check (period in ('manha','tarde','tanto_faz')),
  days int[] not null default '{}',
  experience text check (experience in ('nunca','ja_fez')),
  referred_by uuid references public.clients(id) on delete set null,
  status text not null default 'novo' check (status in ('novo','contato','marcada','aluno','encerrado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trial_requests_recent on public.trial_requests(created_at desc);
create index trial_requests_phone on public.trial_requests(phone);
create index trial_requests_referrer on public.trial_requests(referred_by) where referred_by is not null;
-- Endereços de internet dos últimos envios, só para barrar abuso. Apagados depois de um dia, no envio seguinte.
create table public.trial_hits (ip text not null, at timestamptz not null default now());
create index trial_hits_at on public.trial_hits(at);
-- O que o aluno fez com o convite para avaliar. Não guarda opinião nem nota.
create table public.review_prompts (
  client_id uuid primary key references public.clients(id) on delete cascade,
  choice text not null check (choice in ('abriu','dispensou')),
  at timestamptz not null default now()
);

alter table public.referral_codes enable row level security;
alter table public.trial_requests enable row level security;
alter table public.trial_hits enable row level security;
alter table public.review_prompts enable row level security;
revoke all on public.referral_codes,public.trial_requests,public.trial_hits,public.review_prompts from public,anon,authenticated;
grant select,delete on public.trial_requests to authenticated;
grant update(status,updated_at) on public.trial_requests to authenticated;
create policy trial_requests_operator on public.trial_requests for all to authenticated
  using (public.is_studio_operator()) with check (public.is_studio_operator());

-- O que a página pública mostra. Nada de alunos, agenda ou financeiro. Desligada, só a administração vê a prévia.
create function public.public_studio() returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('live',s.trial_enabled,'whatsapp',s.whatsapp,'address',s.address,'instagram',s.instagram,'maps_url',s.maps_url,
  'class_minutes',s.class_minutes,'note',s.trial_note,'crefito',s.crefito,
  'capacity',(select max(capacity) from public.time_slots where active and not closed),
  'hours',(select coalesce(jsonb_agg(jsonb_build_object('weekday',weekday,'start_time',start_time) order by weekday,start_time),'[]') from public.time_slots where active and not closed),
  'services',(select coalesce(jsonb_agg(jsonb_build_object('name',name,'description',description,'color',color) order by sort),'[]') from public.studio_services where active and kind='servico'))
 from public.settings s where s.id=1 and (s.trial_enabled or public.is_studio_operator());
$$;

-- Pedido de aula experimental, chamado direto do navegador do visitante.
-- Devolve um código em vez de erro para que a contagem de tentativas não seja desfeita.
create function public.request_trial(p_name text,p_phone text,p_period text,p_days int[],p_experience text,p_code text default null) returns text
language plpgsql security definer set search_path=public as $$
declare
 h json:=nullif(current_setting('request.headers',true),'')::json;
 visitor text:=left(coalesce(nullif(h->>'cf-connecting-ip',''),nullif(trim(split_part(h->>'x-forwarded-for',',',1)),''),'?'),64);
 n text:=regexp_replace(trim(coalesce(p_name,'')),'\s+',' ','g');
 tel text:=regexp_replace(regexp_replace(coalesce(p_phone,''),'\D','','g'),'^55(?=[0-9]{10,11}$)','');
 per text:=coalesce(p_period,'tanto_faz'); dd int[]; ref uuid;
begin
 if not (select trial_enabled from public.settings where id=1) then return 'fechado'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78164203,26);
 delete from public.trial_hits where at<now()-interval '1 day';
 -- por visitante: 5 por hora. No total: 30 por hora e 100 por dia, contra envio em massa.
 if (select count(*) filter (where ip=visitor and at>now()-interval '1 hour')>=5
      or count(*) filter (where at>now()-interval '1 hour')>=30 or count(*)>=100 from public.trial_hits) then return 'limite'; end if;
 insert into public.trial_hits(ip) values(visitor);
 if char_length(n) not between 2 and 80 or n ~ '[0-9<>@/:\\]' or tel !~ '^[1-9][0-9]([2-5][0-9]{7}|9[0-9]{8})$'
  or per not in ('manha','tarde','tanto_faz') or (p_experience is not null and p_experience not in ('nunca','ja_fez'))
  or coalesce(array_length(p_days,1),0)>5 then return 'invalido'; end if;
 select coalesce(array_agg(distinct d order by d),'{}') into dd from unnest(p_days) d where d between 1 and 5;
 -- mesmo telefone em aberto na última semana: não repete e não revela que já existia
 if exists(select 1 from public.trial_requests where phone=tel and status in ('novo','contato','marcada') and created_at>now()-interval '7 days') then return 'ok'; end if;
 select r.client_id into ref from public.referral_codes r join public.clients c on c.id=r.client_id and c.access_enabled where r.code=lower(trim(p_code));
 insert into public.trial_requests(name,phone,period,days,experience,referred_by) values(n,tel,per,dd,p_experience,ref);
 insert into public.staff_alerts(kind,title,body,link) values('request',n||' quer uma aula experimental',
  case per when 'manha' then 'Prefere de manhã.' when 'tarde' then 'Prefere à tarde.' else 'Sem preferência de período.' end
  ||coalesce(' Indicação de '||public.client_label(ref)||'.',''),'/master/novos-alunos');
 return 'ok';
end $$;

-- Aluno: código do convite e se é hora de convidar para avaliar.
-- O convite aparece para todos que chegam ao marco, sem perguntar antes se a pessoa gostou (regra do Google).
create function public.my_growth() returns jsonb
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id(); s public.settings; cod text; total int;
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 select * into s from public.settings where id=1;
 insert into public.referral_codes(client_id) values(c) on conflict (client_id) do nothing;
 select code into cod from public.referral_codes where client_id=c;
 select count(*) into total from public.bookings where client_id=c and status in ('presente','reposicao');
 return jsonb_build_object('code',case when s.trial_enabled then cod end,'note',s.referral_note,'review_url',s.google_review_url,'milestone',s.review_milestone,
  'ask_review',s.google_review_url is not null and total>=s.review_milestone and not exists(select 1 from public.review_prompts where client_id=c));
end $$;
create function public.answer_review(p_choice text) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid:=public.my_client_id();
begin
 if c is null then raise exception 'ACESSO_NEGADO'; end if;
 insert into public.review_prompts(client_id,choice) values(c,p_choice) on conflict (client_id) do update set choice=excluded.choice,at=now();
end $$;

create function public.update_growth(p jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare g text:=nullif(trim(p->>'google_review_url'),''); cr text:=left(nullif(trim(p->>'crefito'),''),30); lig boolean:=coalesce((p->>'trial_enabled')::boolean,false);
begin
 if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
 if g is not null and g !~* '^https://(g\.page|share\.google|maps\.app\.goo\.gl|([a-z]+\.)?google\.com(\.br)?)/' then raise exception 'LINK_GOOGLE'; end if;
 -- Código de Ética da Fisioterapia (COFFITO 424/2013, art. 48): divulgação leva nome, profissão e inscrição no conselho
 if lig and cr is null then raise exception 'CREFITO_PENDENTE'; end if;
 update public.settings set trial_enabled=lig,crefito=cr,trial_note=left(nullif(trim(p->>'trial_note'),''),300),referral_note=left(nullif(trim(p->>'referral_note'),''),300),
  google_review_url=g,review_milestone=coalesce(nullif(p->>'review_milestone','')::int,review_milestone),updated_at=now() where id=1;
 insert into public.audit_logs(actor,action,entity,details) values(auth.uid(),'update_growth','settings',p);
end $$;

revoke execute on function public.public_studio(),public.request_trial(text,text,text,int[],text,text),public.my_growth(),public.answer_review(text),public.update_growth(jsonb) from public,anon,authenticated;
grant execute on function public.public_studio(),public.request_trial(text,text,text,int[],text,text) to anon,authenticated;
grant execute on function public.my_growth(),public.answer_review(text),public.update_growth(jsonb) to authenticated;
commit;
