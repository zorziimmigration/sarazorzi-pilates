-- Fotos de postura (com autorização assinada) e relatórios de evolução.
-- Dados de saúde (LGPD): pasta privada. O aluno vê só as próprias fotos e os relatórios que a Sara compartilhar.
begin;

-- ---------- Autorização ----------
-- Texto que o aluno assina. Cada assinatura guarda uma cópia do texto aceito.
create function public.posture_consent_text() returns text
language sql immutable set search_path=public as $$
  select 'Autorizo o Studio Sara Zorzi a tirar e guardar fotos da minha postura (de frente, de costas e de lado) para acompanhar a minha evolução.

As fotos são dados de saúde. Ficam em uma pasta privada, vistas só pela administração do estúdio e por mim, quando a Sara compartilhar. A imagem do corpo não é alterada.

Elas não serão publicadas nem usadas em redes sociais ou propaganda.

Esta autorização é opcional e não muda as minhas aulas. Posso retirá-la quando quiser, aqui no aplicativo. Ao retirar, as fotos deixam de aparecer para todos, e posso pedir ao estúdio que sejam apagadas.'::text;
$$;

create table public.posture_consents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  statement text not null,
  signer_name text not null check (char_length(signer_name) between 5 and 200),
  is_guardian boolean not null default false,
  signature text not null check (char_length(signature) between 20 and 30000 and signature ~ '^[ML0-9 .]+$'),
  signed_at timestamptz not null default now(),
  document_hash text not null,
  revoked_at timestamptz
);
create unique index posture_consents_active on public.posture_consents(client_id) where revoked_at is null;
alter table public.posture_consents enable row level security;
revoke all on public.posture_consents from public, anon, authenticated;
grant select on public.posture_consents to authenticated;
create policy posture_consents_read on public.posture_consents for select to authenticated
  using (public.is_studio_operator() or client_id = public.my_client_id());

create function public.posture_ok(p_client uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select (public.is_studio_operator() or p_client is not distinct from public.my_client_id())
    and exists(select 1 from public.posture_consents where client_id = p_client and revoked_at is null);
$$;

create function public.sign_posture_consent(p_name text, p_guardian boolean, p_signature text) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid := public.my_client_id(); n text := trim(coalesce(p_name, '')); t text := public.posture_consent_text(); g boolean := coalesce(p_guardian, false);
begin
  if c is null then raise exception 'ACESSO_NEGADO'; end if;
  perform 1 from public.clients where id = c for update;
  if exists(select 1 from public.posture_consents where client_id = c and revoked_at is null) then return; end if;
  if char_length(n) not between 5 and 200 or p_signature is null or char_length(p_signature) not between 20 and 30000
    or p_signature !~ '^[ML0-9 .]+$' then raise exception 'ASSINATURA_INCOMPLETA'; end if;
  insert into public.posture_consents(client_id, statement, signer_name, is_guardian, signature, document_hash)
  values (c, t, n, g, p_signature, encode(sha256(convert_to(t || n || g::text || p_signature || now()::text, 'UTF8')), 'hex'));
end $$;

create function public.revoke_posture_consent() returns void
language plpgsql security definer set search_path=public as $$
declare c uuid := public.my_client_id();
begin
  if c is null then raise exception 'ACESSO_NEGADO'; end if;
  update public.posture_consents set revoked_at = now() where client_id = c and revoked_at is null;
end $$;

-- Pede a autorização pelo app, no máximo uma vez a cada 12 horas.
create function public.request_posture_consent(p_client uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  perform 1 from public.clients where id = p_client for update;
  if not found then raise exception 'DADOS_INVALIDOS'; end if;
  if public.posture_ok(p_client) then return; end if;
  if exists(select 1 from public.app_notices where client_id = p_client and kind = 'postura' and created_at > now() - interval '12 hours') then raise exception 'LEMBRETE_RECENTE'; end if;
  insert into public.app_notices(client_id, kind, title, body, url)
  values (p_client, 'postura', 'A Sara pediu uma autorização', 'Leia com calma e, se concordar, assine pelo app.', '/aluno/evolucao');
end $$;

-- ---------- Fotos ----------
create table public.posture_photos (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict, -- as fotos saem antes do cadastro, para não sobrar arquivo
  taken_on date not null,
  view text not null check (view in ('frente','costas','direita','esquerda')),
  path text not null unique,
  -- linhas de referência, em % da imagem. A foto nunca é alterada.
  lines jsonb not null default '{"prumo":50,"ombros":22,"quadril":50,"joelhos":73}'::jsonb,
  shared_with_student boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (client_id, taken_on, view)
);
alter table public.posture_photos enable row level security;
revoke all on public.posture_photos from public, anon, authenticated;
grant select on public.posture_photos to authenticated;
create policy posture_photos_read on public.posture_photos for select to authenticated
  using (public.is_studio_operator() or (client_id = public.my_client_id() and shared_with_student and public.posture_ok(client_id)));

-- Grava ou troca a foto daquela data e posição. Devolve o arquivo anterior, para o app apagar.
create function public.save_posture_photo(p_client uuid, p_taken date, p_view text, p_path text) returns text
language plpgsql security definer set search_path=public as $$
declare old text;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  perform 1 from public.clients where id = p_client for update;
  if not public.posture_ok(p_client) then raise exception 'SEM_AUTORIZACAO'; end if;
  if p_taken is null or p_taken > public.sp_now()::date or p_taken < date '2000-01-01' or coalesce(p_view, '') not in ('frente','costas','direita','esquerda')
    or coalesce(p_path, '') !~ ('^' || p_client || '/[0-9a-f-]{36}\.jpg$') then raise exception 'DADOS_INVALIDOS'; end if;
  select path into old from public.posture_photos where client_id = p_client and taken_on = p_taken and view = p_view;
  insert into public.posture_photos(client_id, taken_on, view, path, created_by) values (p_client, p_taken, p_view, p_path, auth.uid())
  on conflict (client_id, taken_on, view) do update set path = excluded.path, lines = default, shared_with_student = false, created_by = excluded.created_by, created_at = now();
  return old;
end $$;

create function public.set_posture_lines(p_id uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare k text; clean jsonb := '{}';
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  foreach k in array array['prumo','ombros','quadril','joelhos'] loop
    if coalesce(jsonb_typeof(p_lines->k), '') <> 'number' then raise exception 'DADOS_INVALIDOS'; end if;
    if (p_lines->>k)::numeric not between 0 and 100 then raise exception 'DADOS_INVALIDOS'; end if;
    clean := clean || jsonb_build_object(k, round((p_lines->>k)::numeric, 1));
  end loop;
  update public.posture_photos set lines = clean where id = p_id;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
end $$;

-- Mostra ou esconde do aluno as fotos de uma data.
create function public.share_posture(p_client uuid, p_taken date, p_shared boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  if p_shared and not public.posture_ok(p_client) then raise exception 'SEM_AUTORIZACAO'; end if;
  update public.posture_photos set shared_with_student = coalesce(p_shared, false) where client_id = p_client and taken_on = p_taken;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
end $$;

create function public.delete_posture_photo(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  delete from public.posture_photos where id = p_id;
end $$;

do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
    values ('postura', 'postura', false, 3145728, array['image/jpeg']) on conflict (id) do nothing;
    -- Só a administração envia, e só com autorização em vigor. Apagar é sempre possível.
    create policy postura_envio on storage.objects for insert to authenticated
      with check (bucket_id = 'postura' and public.is_studio_operator()
        and exists(select 1 from public.posture_consents c where c.client_id::text = (storage.foldername(name))[1] and c.revoked_at is null));
    create policy postura_leitura on storage.objects for select to authenticated
      using (bucket_id = 'postura' and (public.is_studio_operator()
        or exists(select 1 from public.posture_photos p where p.path = name and p.client_id = public.my_client_id() and p.shared_with_student)));
    create policy postura_apagar on storage.objects for delete to authenticated
      using (bucket_id = 'postura' and public.is_studio_operator());
  end if;
end $$;

-- ---------- Relatórios ----------
-- `data` é uma cópia do que a Sara escolheu incluir. O relatório guardado não muda: para corrigir, cria-se outro.
create table public.evolution_reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 400000),
  shared_at timestamptz,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index evolution_reports_client on public.evolution_reports(client_id, created_at desc);
alter table public.evolution_reports enable row level security;
revoke all on public.evolution_reports from public, anon, authenticated;
grant select, insert, delete on public.evolution_reports to authenticated;
create policy evolution_reports_read on public.evolution_reports for select to authenticated
  using (public.is_studio_operator() or (client_id = public.my_client_id() and shared_at is not null));
create policy evolution_reports_insert on public.evolution_reports for insert to authenticated with check (public.is_studio_operator() and shared_at is null);
create policy evolution_reports_delete on public.evolution_reports for delete to authenticated using (public.is_studio_operator());

create function public.share_report(p_id uuid, p_shared boolean) returns void
language plpgsql security definer set search_path=public as $$
declare c uuid;
begin
  if not public.is_studio_operator() then raise exception 'ACESSO_NEGADO'; end if;
  update public.evolution_reports set shared_at = case when p_shared then coalesce(shared_at, now()) end where id = p_id returning client_id into c;
  if c is null then raise exception 'NAO_ENCONTRADO'; end if;
  -- o aviso não expõe dado de saúde e sai uma vez só por relatório
  if p_shared then
    insert into public.app_notices(client_id, kind, title, body, url, dedupe)
    values (c, 'relatorio', 'A Sara compartilhou um relatório', 'Abra o app para ver e baixar.', '/aluno/evolucao', 'relatorio-' || p_id) on conflict (dedupe) do nothing;
  end if;
end $$;

revoke execute on function public.posture_consent_text(), public.posture_ok(uuid), public.sign_posture_consent(text,boolean,text), public.revoke_posture_consent(),
  public.request_posture_consent(uuid), public.save_posture_photo(uuid,date,text,text), public.set_posture_lines(uuid,jsonb), public.share_posture(uuid,date,boolean),
  public.delete_posture_photo(uuid), public.share_report(uuid,boolean) from public, anon;
grant execute on function public.posture_consent_text(), public.posture_ok(uuid), public.sign_posture_consent(text,boolean,text), public.revoke_posture_consent(),
  public.request_posture_consent(uuid), public.save_posture_photo(uuid,date,text,text), public.set_posture_lines(uuid,jsonb), public.share_posture(uuid,date,boolean),
  public.delete_posture_photo(uuid), public.share_report(uuid,boolean) to authenticated;
commit;
