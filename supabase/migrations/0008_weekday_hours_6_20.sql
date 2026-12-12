-- Segunda a sexta: aulas de hora em hora das 06:00 às 19:00 (última termina às 20:00).
-- Mantém a capacidade dos horários já existentes; sábado não é alterado.
insert into public.time_slots (weekday, start_time, capacity, active)
select w, make_time(h, 0, 0), 4, true
from generate_series(1,5) w, generate_series(6,19) h
on conflict (weekday, start_time) do update set active = true;
