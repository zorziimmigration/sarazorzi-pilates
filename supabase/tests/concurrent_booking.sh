#!/usr/bin/env bash
# Run only against the disposable local Supabase database after db reset.
set -euo pipefail
db='postgresql://postgres:postgres@127.0.0.1:54322/postgres'
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
class_date=$(psql "$db" -XAt -v ON_ERROR_STOP=1 -c "select (now() at time zone 'America/Sao_Paulo')::date + (15-extract(isodow from now() at time zone 'America/Sao_Paulo')::int)")
psql "$db" -X -v ON_ERROR_STOP=1 -v class_date="$class_date" <<'SQL'
-- Disposable database only. Run after migrations 0001–0004.
\set ON_ERROR_STOP on
begin;
update public.settings set master_email='qa-master@example.invalid', min_advance_minutes=0,max_days_ahead=30 where id=1;
insert into public.clients(id,email,full_name) values
('00000000-0000-4000-8000-000000000011','qa-a@example.invalid','QA A'),
('00000000-0000-4000-8000-000000000012','qa-b@example.invalid','QA B'),
('00000000-0000-4000-8000-000000000013','qa-c@example.invalid','QA C'),
('00000000-0000-4000-8000-000000000014','qa-d@example.invalid','QA D'),
('00000000-0000-4000-8000-000000000015','qa-e@example.invalid','QA E');
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8000-000000000001','qa-master@example.invalid',now()),
('00000000-0000-4000-8000-000000000021','qa-a@example.invalid',now()),
('00000000-0000-4000-8000-000000000022','qa-b@example.invalid',now()),
('00000000-0000-4000-8000-000000000023','qa-c@example.invalid',now()),
('00000000-0000-4000-8000-000000000024','qa-d@example.invalid',now()),
('00000000-0000-4000-8000-000000000025','qa-e@example.invalid',now());
-- Alunos de teste com a mini anamnese concluída (0012 bloqueia agendamento sem ela).
insert into public.client_intakes(client_id,status,consent,completed_at)
select id,'completed',true,now() from public.clients where email like 'qa-%@example.invalid';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select public.book_class(:'class_date'::date,'08:00','00000000-0000-4000-8000-000000000011','race-1');
select public.book_class(:'class_date'::date,'08:00','00000000-0000-4000-8000-000000000012','race-2');
select public.book_class(:'class_date'::date,'08:00','00000000-0000-4000-8000-000000000013','race-3');
commit;
SQL
attempt() {
  psql "$db" -X -v ON_ERROR_STOP=1 -v class_date="$class_date" -v who="$1" -v key="$2" <<'SQL'
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'who', true);
select public.book_class(:'class_date'::date,'08:00',null,:'key');
select pg_sleep(1);
commit;
SQL
}
attempt '00000000-0000-4000-8000-000000000024' 'race-4' >"$tmp/a" 2>&1 &
a=$!
attempt '00000000-0000-4000-8000-000000000025' 'race-5' >"$tmp/b" 2>&1 &
b=$!
ra=0; rb=0
wait "$a" || ra=$?
wait "$b" || rb=$?
if [[ $ra -eq 0 && $rb -ne 0 ]] && grep -q 'ERROR:.*LOTADO' "$tmp/b"; then
  echo "A booked; B rejected"
elif [[ $rb -eq 0 && $ra -ne 0 ]] && grep -q 'ERROR:.*LOTADO' "$tmp/a"; then
  echo "B booked; A rejected"
else
  cat "$tmp/a" "$tmp/b"
  echo "Expected exactly one successful reservation and one LOTADO error" >&2
  exit 1
fi
count=$(psql "$db" -XAt -v ON_ERROR_STOP=1 -c "select count(*) from public.bookings where class_date='$class_date'::date and start_time='08:00' and status not in ('cancelado','cancelado_tarde')")
[[ "$count" == 4 ]] || { echo "Expected four reservations, got $count" >&2; exit 1; }
echo "Concurrent booking capacity test passed"
