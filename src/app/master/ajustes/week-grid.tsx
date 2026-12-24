"use client";
import { useOptimistic, useState, useTransition } from "react";
import { WEEKDAYS } from "@/lib/studio";
import { toggleSlot } from "./actions";

type Slot = { id: string; weekday: number; time: string; closed: boolean; note: string };
/** Semana padrão: um toque abre ou fecha o horário. */
export function WeekGrid({ slots }: { slots: Slot[] }) {
  const [day, setDay] = useState(1);
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();
  const [list, flip] = useOptimistic(slots, (s: Slot[], id: string) => s.map((x) => (x.id === id ? { ...x, closed: !x.closed } : x)));
  const tap = (s: Slot) => start(async () => {
    setErr(null); flip(s.id);
    try { const r = await toggleSlot(s.id, !s.closed); if (r.error) setErr(r.error); } catch { setErr("Sem conexão. Tente novamente."); }
  });
  return (
    <div className="space-y-4">
      <div className="seg" role="tablist" aria-label="Dia da semana">{[1, 2, 3, 4, 5].map((w) => <button key={w} type="button" role="tab" aria-selected={day === w} className="seg-item px-1" onClick={() => setDay(w)}>{WEEKDAYS[w].slice(0, 3)}</button>)}</div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {list.filter((s) => s.weekday === day).map((s) => (
          <button key={s.id} type="button" aria-pressed={!s.closed} aria-label={`${WEEKDAYS[day]} às ${s.time}, ${s.closed ? "fechado" : "aberto"}`} onClick={() => tap(s)}
            className={`rounded-2xl border px-2 py-2.5 text-center transition ${s.closed ? "border-dashed border-line text-muted" : "border-brand bg-brand text-white"}`}>
            <span className="block font-serif text-xl leading-tight">{s.time}</span><span className={`text-xs ${s.closed ? "" : "text-white/80"}`}>{s.closed ? "Fechado" : s.note || "Aberto"}</span>
          </button>
        ))}
      </div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <p className="text-sm text-muted">Toque para abrir ou fechar em todas as semanas. Quem já está marcado continua. Para mudar só uma data, use a Agenda.</p>
    </div>
  );
}
