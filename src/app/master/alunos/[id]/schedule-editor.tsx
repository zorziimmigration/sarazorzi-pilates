"use client";
import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { WEEKDAYS } from "@/lib/studio";
import { useUnsaved } from "@/lib/nav-memory";
import { saveSchedule } from "../actions";
import type { ActionResult } from "@/components/action-form";

type Slot = { weekday: number; time: string; free: number };
/** Grade fixa: toque no dia e escolha o horário. As aulas das próximas semanas são criadas sozinhas. */
export function ScheduleEditor({ clientId, plan, slots, initial, today, joined }: { clientId: string; plan: number | null; slots: Slot[]; initial: string[]; today: string; joined: string }) {
  const [sel, setSel] = useState<string[]>(initial);
  const [day, setDay] = useState(() => Number(initial[0]?.[0] ?? 1));
  const [starts, setStarts] = useState(joined > today ? joined : today);
  const [res, setRes] = useState<ActionResult>(null);
  const [pending, start] = useTransition();
  const changed = [...sel].sort().join() !== [...initial].sort().join();
  useUnsaved(changed);
  const toggle = (k: string) => { setRes(null); setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k])); };
  const save = () => start(async () => setRes(await saveSchedule(clientId, sel.map((k) => ({ weekday: Number(k[0]), time: k.slice(2) })), starts)));
  return (
    <div className="card space-y-5">
      <div><h2 className="font-serif text-2xl">Horários fixos</h2><p className="mt-1 text-sm text-muted">As aulas entram na agenda sozinhas toda semana, pulando feriados.</p></div>
      {sel.length > 0 && <ul className="flex flex-wrap gap-2">{[...sel].sort().map((k) => <li key={k} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-brand-deep pl-4 pr-1 text-sm font-medium text-white">{WEEKDAYS[Number(k[0])]} às {k.slice(2)}<button aria-label={`Remover ${WEEKDAYS[Number(k[0])]} às ${k.slice(2)}`} className="grid size-9 place-items-center rounded-full text-white/80" onClick={() => toggle(k)}><X size={15} /></button></li>)}</ul>}
      {plan != null && sel.length !== plan && <p className="rounded-2xl bg-gold-soft px-4 py-3 text-sm text-accent">O plano é de {plan}x por semana e {sel.length === 0 ? "nenhum horário foi escolhido" : `há ${sel.length} ${sel.length === 1 ? "horário escolhido" : "horários escolhidos"}`}.</p>}
      <div className="seg" role="tablist" aria-label="Dia da semana">{[1, 2, 3, 4, 5].map((w) => <button key={w} type="button" role="tab" aria-selected={day === w} className="seg-item px-1" onClick={() => setDay(w)}>{WEEKDAYS[w].slice(0, 3)}</button>)}</div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {slots.filter((s) => s.weekday === day).map((s) => { const k = `${s.weekday} ${s.time}`, on = sel.includes(k), full = s.free <= 0 && !on; return (
          <button key={k} type="button" aria-pressed={on} disabled={full || pending} onClick={() => toggle(k)} className={`rounded-2xl border px-2 py-2.5 text-center transition ${on ? "border-brand bg-brand text-white" : "border-line bg-card"} disabled:opacity-40`}><span className="block font-serif text-xl leading-tight">{s.time}</span><span className={`text-xs ${on ? "text-white/80" : "text-muted"}`}>{full ? "Lotado" : on ? "Escolhido" : `${s.free} ${s.free === 1 ? "vaga" : "vagas"}`}</span></button>); })}
      </div>
      {changed && sel.some((k) => !initial.includes(k)) && <div><label className="label" htmlFor="starts">Novos horários a partir de</label><input id="starts" type="date" min={today} value={starts} onChange={(e) => setStarts(e.target.value)} className="input" /></div>}
      {initial.some((k) => !sel.includes(k)) && <p className="text-sm text-muted">Ao salvar, as próximas aulas dos horários removidos saem da agenda.</p>}
      <button type="button" className="btn-primary w-full" disabled={!changed || pending} onClick={save}>{pending ? "Salvando…" : "Salvar horários"}</button>
      {res && <p role={res.error ? "alert" : "status"} className={`text-sm ${res.error ? "text-danger" : "text-ok"}`}>{res.error || res.ok}</p>}
    </div>
  );
}
