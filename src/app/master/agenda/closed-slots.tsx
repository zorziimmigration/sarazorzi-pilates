"use client";
import { useState, useTransition } from "react";
import { Lock, LockOpen } from "lucide-react";
import { setSlotOpen } from "../actions";

/** "Toda segunda", "todo sábado". */
const every = (weekday: string) => `${/^(s[áa]b|dom)/i.test(weekday) ? "todo" : "toda"} ${weekday.toLowerCase().replace("-feira", "")}`;

/** Abre ou fecha um horário para novos agendamentos, só na data ou toda semana. */
export function SlotToggle({ date, time, open, weekday, onDone }: { date: string; time: string; open: boolean; weekday: string; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const go = (weekly: boolean) => start(async () => {
    setErr(null);
    try { const r = await setSlotOpen(date, time, !open, weekly); if (r.error) setErr(r.error); else onDone(); } catch { setErr("Sem conexão. Tente novamente."); }
  });
  const Icon = open ? Lock : LockOpen;
  return (
    <div role="group" aria-label={`${open ? "Fechar" : "Abrir"} às ${time}`}>
      <p className="label flex items-center gap-1.5"><Icon size={15} aria-hidden />{open ? "Fechar para novos agendamentos" : `Abrir às ${time}`}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-soft px-2" disabled={pending} onClick={() => go(false)}>Só neste dia</button>
        <button type="button" className="btn-soft px-2" disabled={pending} onClick={() => go(true)}>{every(weekday).replace(/^t/, "T")}</button>
      </div>
      {open && <p className="mt-2 text-xs text-muted">Quem já está marcado continua. Você reabre quando quiser.</p>}
      {err && <p role="alert" className="mt-2 text-sm text-danger">{err}</p>}
    </div>
  );
}

/** Horários fechados e sem alunos, em uma linha só. */
export function ClosedSlots({ date, weekday, times }: { date: string; weekday: string; times: string[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const picked = sel && times.includes(sel) ? sel : null;
  return (
    <section className="card space-y-4" aria-label="Horários fechados">
      <div><p className="flex items-center gap-1.5 font-medium"><Lock size={15} aria-hidden /> Horários fechados</p><p className="text-sm text-muted">Toque em um horário para abrir.</p></div>
      <div className="flex flex-wrap gap-2">
        {times.map((t) => <button key={t} type="button" aria-pressed={picked === t} onClick={() => setSel(picked === t ? null : t)} className={`h-11 rounded-full border px-4 font-serif text-lg transition ${picked === t ? "border-brand bg-brand text-white" : "border-dashed border-line text-muted"}`}>{t}</button>)}
      </div>
      {picked && <SlotToggle key={picked} date={date} time={picked} open={false} weekday={weekday} onDone={() => setSel(null)} />}
    </section>
  );
}
