-- Foto de perfil do aluno: pasta privada. Só o próprio aluno e a administração veem ou trocam.
begin;

alter table public.clients add column photo_path text;
create or replace view public.student_profile with (security_barrier=true) as
 select id,user_id,full_name,phone,email,joined_on,birth_date,address,emergency_name,emergency_phone,weekly_sessions,due_day,photo_path
 from public.clients where id=public.my_client_id();

do $$ begin
 if to_regclass('storage.buckets') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('fotos','fotos',false,1048576,array['image/jpeg']) on conflict (id) do nothing;
  -- Cada aluno tem uma pasta com o id do cadastro.
  create policy fotos_acesso on storage.objects for all to authenticated
   using (bucket_id='fotos' and (public.is_studio_operator() or (storage.foldername(name))[1]=public.my_client_id()::text))
   with check (bucket_id='fotos' and (public.is_studio_operator() or (storage.foldername(name))[1]=public.my_client_id()::text));
 end if;
end $$;

-- Grava (ou remove, com null) a foto e devolve a anterior, para o app apagar o arquivo antigo.
create function public.set_client_photo(p_client uuid,p_path text) returns text
language plpgsql security definer set search_path=public as $$
declare old text;
begin
 if not (public.is_studio_operator() or p_client is not distinct from public.my_client_id()) or p_client is null then raise exception 'ACESSO_NEGADO'; end if;
 if p_path is not null and p_path !~ ('^'||p_client||'/[0-9a-f-]{36}\.jpg$') then raise exception 'DADOS_INVALIDOS'; end if;
 select photo_path into old from public.clients where id=p_client for update;
 if not found then raise exception 'NAO_ENCONTRADO'; end if;
 update public.clients set photo_path=p_path where id=p_client;
 return old;
end $$;
revoke execute on function public.set_client_photo(uuid,text) from public,anon;
grant execute on function public.set_client_photo(uuid,text) to authenticated;

commit;
