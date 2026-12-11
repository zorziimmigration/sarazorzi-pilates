"use client";
import { useState, useTransition } from "react";
import { Check, X, Lock, UserPlus, MoreHorizontal } from "lucide-react";
import { bookFor, setAttendance, cancelBooking, setSlotOverride } from "../actions";

type Bk = { id: string; status: string; name: string };
const LABEL: Record<string, string> = { agendado: "Agendado", confirmado: "Confirmado", presente: "Presente", falta: "Falta", cancelado: "Cancelado", cancelado_tarde: "Cancelado fora do prazo", reposicao: "Reposição" };

export function SlotCard({ date, time, capacity, booked, bookings, clients, blocked, overrideCap, past }:
  { date: string; time: string; capacity: number; booked: number; bookings: Bk[]; clients: { id: string; name: string }[]; blocked: boolean; overrideCap: number | null; past: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => { setErr(null); const r = await fn(); if (r.error) setErr(r.error); });
  const active = bookings.filter((b) => !b.status.startsWith("cancelado"));
  const canceled = bookings.filter((b) => b.status.startsWith("cancelado"));
  const status = blocked ? "Bloqueado" : booked >= capacity ? "Lotado" : booked === 0 ? "Livre" : "Parcial";

  return (
    <article className={`card ${blocked ? "opacity-70" : ""}`} aria-label={`${time}, ${status}`}>
      <header className="flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <h3 className="text-xl font-semibold">{time}</h3>
          <span className="text-sm text-muted flex items-center gap-1">{blocked && <Lock size={14} aria-hidden />}{blocked ? "Bloqueado" : `${booked}/${capacity} vagas · ${status}`}</span>
        </div>
        <div className="flex gap-1">
          {!blocked && booked < capacity && <button aria-label="Agendar aluno" className="btn h-9 px-2 text-brand" onClick={() => setAdding(!adding)}><UserPlus size={18} /></button>}
          <button aria-label="Mais ações" className="btn h-9 px-2" onClick={() => setMenu(!menu)}><MoreHorizontal size={18} /></button>
        </div>
      </header>

      {menu && (
        <div className="flex flex-wrap gap-2 mt-3">
          <button className="btn-soft h-9 text-sm" disabled={pending} onClick={() => run(() => setSlotOverride(date, time, !blocked, null))}>{blocked ? "Desbloquear" : "Bloquear horário"}</button>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button key={n} className={`btn h-9 w-9 text-sm border ${(overrideCap ?? capacity) === n ? "border-brand" : "border-line"}`} disabled={pending} aria-label={`Capacidade ${n}`}
              onClick={() => run(() => setSlotOverride(date, time, false, n))}>{n}</button>
          ))}
          {overrideCap !== null && <button className="btn h-9 text-sm text-muted" onClick={() => run(() => setSlotOverride(date, time, false, null))}>Capacidade padrão</button>}
        </div>
      )}

      {adding && (
        <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); const id = new FormData(e.currentTarget).get("c") as string; if (id) run(async () => { const r = await bookFor(id, date, time); if (!r.error) setAdding(false); return r; }); }}>
          <select name="c" className="input h-10" aria-label="Aluno" defaultValue="">
            <option value="" disabled>Escolha o aluno…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button className="btn-primary h-10" disabled={pending}>Agendar</button>
        </form>
      )}

      {active.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {active.map((b) => (
            <li key={b.id} className="py-2 flex items-center justify-between gap-2">
              <div>
                <p>{b.name}</p>
                <p className={`text-xs ${b.status === "presente" ? "text-ok" : b.status === "falta" ? "text-danger" : "text-muted"}`}>{LABEL[b.status]}</p>
              </div>
              {confirmCancel === b.id ? (
                <div className="flex gap-1">
                  <button className="btn h-9 text-sm" onClick={() => setConfirmCancel(null)}>Manter</button>
                  <button className="btn h-9 text-sm bg-danger text-white" disabled={pending} onClick={() => run(() => cancelBooking(b.id))}>Cancelar aula</button>
                </div>
              ) : (
                <div className="flex gap-1">
                  <button aria-label={`Presente: ${b.name}`} aria-pressed={b.status === "presente"} className={`btn h-9 px-2 ${b.status === "presente" ? "bg-ok text-white" : "border border-line"}`} disabled={pending} onClick={() => run(() => setAttendance(b.id, b.status === "presente" ? "agendado" : "presente"))}><Check size={16} /></button>
                  <button aria-label={`Falta: ${b.name}`} aria-pressed={b.status === "falta"} className={`btn h-9 px-2 ${b.status === "falta" ? "bg-danger text-white" : "border border-line"}`} disabled={pending} onClick={() => run(() => setAttendance(b.id, b.status === "falta" ? "agendado" : "falta"))}><X size={16} /></button>
                  {!past && <button className="btn h-9 text-xs text-muted" onClick={() => setConfirmCancel(b.id)}>Cancelar</button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {active.length > 1 && (
        <button className="btn h-9 text-sm text-brand mt-1" disabled={pending} onClick={() => run(async () => { for (const b of active) { const r = await setAttendance(b.id, "presente"); if (r.error) return r; } return {}; })}>
          Marcar todos presentes
        </button>
      )}
      {canceled.length > 0 && <p className="text-xs text-muted mt-2">Cancelados: {canceled.map((c) => c.name).join(", ")}</p>}
      {err && <p role="alert" className="text-danger text-sm mt-2">{err}</p>}
    </article>
  );
}
