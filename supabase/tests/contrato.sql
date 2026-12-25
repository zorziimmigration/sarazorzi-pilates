-- Multa na minuta (0027). Rodar somente em banco descartável.
\set ON_ERROR_STOP on
do $$ begin
 if not exists(select 1 from public.studio_term_draft where body like '%! Multa por cancelamento:%30\%%' and body not like '%aviso prévio de 30 dias%' and body like '%Não há multa por atraso%') then raise exception 'Minuta sem a multa'; end if;
 if exists(select 1 from public.studio_terms) then raise exception 'Contrato publicado pela migração'; end if;
end $$;
\echo Minuta com multa: teste aprovado
