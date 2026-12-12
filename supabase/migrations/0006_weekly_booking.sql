-- Finite weekly booking series, restricted to the studio administrator.
begin;
create function public.book_weekly_series(p_client uuid,p_date date,p_time time,p_weeks integer,p_series uuid)
returns uuid[] language plpgsql security definer set search_path=public as $$
declare i integer; booked uuid[] := array[]::uuid[]; item uuid;
begin
 if not public.is_master() then raise exception 'ACESSO_NEGADO'; end if;
 if p_client is null or p_date is null or p_time is null or p_series is null
    or p_weeks is null or p_weeks not between 2 and 12 then raise exception 'DADOS_INVALIDOS'; end if;
 if p_date+p_time <= (clock_timestamp() at time zone 'America/Sao_Paulo') then raise exception 'ANTECEDENCIA'; end if;
 perform pg_catalog.pg_advisory_xact_lock(78164203,1);
 for i in 0..p_weeks-1 loop
   item := public.book_class(p_date+7*i,p_time,p_client,'weekly-'||p_series::text||'-'||i::text);
   booked := array_append(booked,item);
 end loop;
 return booked;
end $$;
revoke execute on function public.book_weekly_series(uuid,date,time,integer,uuid) from public,anon;
grant execute on function public.book_weekly_series(uuid,date,time,integer,uuid) to authenticated;
commit;
