"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { addDays, dayNum, weekdayShort, mondayOf, todayISO, hhmm, endTime, longDate, friendlyError, nowHHMM } from "@/lib/format";

type Slot = { class_date: string; start_time: string; capacity: number; booked: number; mine: boolean };

export function Booker({ minutes, maxDays, studio, cancelHours, clientId, onDone }:
  { minutes: number; maxDays: number; studio: string; cancelHours: number; clientId?: string; onDone?: () => void }) {
  const today = todayISO();
  const [week, setWeek] = useState(mondayOf(today));
  const [day, setDay] = useState(today);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  const key = useRef<string | null>(null);
  const [reload, setReload] = useState(0);
  const days = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(week, i)), [week]);
  const lastDay = addDays(today, maxDays);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabaseBrowser().rpc("availability", { p_from: week, p_to: addDays(week, 5) });
        if (!active) return;
        if (error) { setErr("Sem conexão. Tente novamente."); setSlots([]); }
        else setSlots((data ?? []) as Slot[]);
      } catch {
        if (active) { setErr("Sem conexão. Tente novamente."); setSlots([]); }
      }
    }
    void load();
    return () => { active = false; };
  }, [week, reload]);
  const refresh = () => { setSlots(null); setReload(v => v + 1); };
  const changeWeek = (next: string) => {
    setWeek(next); setDay(next < today ? today : next); setTime(null); setErr(null); setSlots(null); key.current = null;
  };

  const daySlots = (slots ?? []).filter((s) => s.class_date === day && (day > today || hhmm(s.start_time) > nowHHMM()));

  const confirm = async () => {
    if (!time || state === "saving") return;
    setState("saving"); setErr(null);
    key.current ??= crypto.randomUUID();
    const { error } = await supabaseBrowser().rpc("book_class", { p_date: day, p_time: time, p_client: clientId ?? null, p_key: key.current });
    if (error) { setErr(friendlyError(error.message)); setState("idle"); refresh(); return; }
    setState("done");
  };

  if (state === "done") {
    const start = `${day.replace(/-/g, "")}T${time!.replace(":", "").slice(0, 4)}00`;
    const end = `${day.replace(/-/g, "")}T${endTime(time!, minutes).replace(":", "")}00`;
    const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Pilates · " + studio)}&dates=${start}/${end}&ctz=America/Sao_Paulo`;
    return (
      <div className="card text-center py-8 space-y-3" role="status">
        <CheckCircle2 className="mx-auto text-ok" size={48} aria-hidden />
        <h2 className="font-serif text-3xl">Agendamento confirmado!</h2>
        <p className="text-muted">{longDate(day)} · {hhmm(time!)} – {endTime(time!, minutes)}</p>
        <div className="grid gap-2 pt-2">
          {clientId ? (
            <button className="btn-primary" onClick={() => { setState("idle"); setTime(null); key.current = null; refresh(); onDone?.(); }}>Concluir</button>
          ) : (
            <>
              <Link href="/aluno" className="btn-primary">Voltar ao início</Link>
              <a href={gcal} target="_blank" rel="noreferrer" className="btn-soft">Adicionar ao meu calendário</a>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-muted">1. Escolha o dia</p>
          <div className="flex gap-1">
            <button aria-label="Semana anterior" className="btn h-9 px-2" disabled={state === "saving" || week <= mondayOf(today)} onClick={() => changeWeek(addDays(week, -7))}><ChevronLeft size={18} /></button>
            <button aria-label="Próxima semana" className="btn h-9 px-2" disabled={state === "saving" || addDays(week, 7) > lastDay} onClick={() => changeWeek(addDays(week, 7))}><ChevronRight size={18} /></button>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Dia">
          {days.map((d) => {
            const disabled = d < today || d > lastDay;
            const sel = d === day;
            return (
              <button key={d} role="radio" aria-checked={sel} disabled={disabled || state === "saving"} onClick={() => { setDay(d); setTime(null); key.current = null; }}
                className={`rounded-xl py-3 border text-center transition ${sel ? "bg-brand text-brand-ink border-brand" : "bg-card border-line"} disabled:opacity-35`}>
                <span className="block text-xs capitalize">{weekdayShort(d)}</span>
                <span className="block text-lg font-semibold">{dayNum(d)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-sm text-muted mb-2">2. Escolha o horário</p>
        {slots === null ? (
          <div className="grid grid-cols-2 gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-line/60 animate-pulse" />)}</div>
        ) : daySlots.length === 0 ? (
          <p className="text-muted card">Não há horários disponíveis neste dia.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Horário">
            {daySlots.map((s) => {
              const free = Math.max(0, s.capacity - s.booked);
              const t = hhmm(s.start_time);
              const disabled = free === 0 || s.mine;
              const sel = time === t;
              return (
                <button key={t} role="radio" aria-checked={sel} disabled={disabled || state === "saving"} onClick={() => { if (time !== t) key.current = null; setTime(t); }}
                  className={`rounded-xl p-3 text-left border transition ${sel ? "border-brand ring-2 ring-brand bg-brand-soft" : "border-line bg-card"} disabled:opacity-45`}>
                  <span className="block text-xl font-semibold">{t}</span>
                  <span className="block text-sm text-muted">
                    {s.mine ? "Você já está agendada(o)" : s.capacity === 0 ? "Indisponível" : free === 0 ? "Lotado" : `${free} ${free === 1 ? "vaga" : "vagas"}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {time && (
        <div className="card space-y-1">
          <p className="text-sm text-muted">3. Confirme</p>
          <p className="font-semibold">{longDate(day)}</p>
          <p>{time} – {endTime(time, minutes)} · {minutes} min · {studio}</p>
          {!clientId && <p className="text-xs text-muted">Cancelamentos com menos de {cancelHours}h de antecedência contam como cancelamento fora do prazo.</p>}
        </div>
      )}
      {err && <p role="alert" className="text-danger text-sm">{err}</p>}
      <button className="btn-primary w-full" disabled={!time || slots === null || state === "saving"} onClick={confirm}>
        {state === "saving" ? "Confirmando…" : "Confirmar agendamento"}
      </button>
    </div>
  );
}
