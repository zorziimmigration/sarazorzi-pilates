-- Frequência semanal e valor por aula de cada aluno (a mensalidade continua em monthly_fee_cents).
alter table public.clients
  add column if not exists weekly_sessions int check (weekly_sessions between 1 and 7),
  add column if not exists session_price_cents int check (session_price_cents >= 0);
