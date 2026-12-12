"use client";
import { useRef, useState, useTransition } from "react";
import { Check, X, Lock, UserPlus, MoreHorizontal } from "lucide-react";
import { waLink, absenceText } from "@/lib/wa";
import { todayISO } from "@/lib/format";
import { bookFor, bookWeeklyFor, setAttendance, cancelBooking, setSlotOverride } from "../actions";

type Bk = { id: string; status: string; name: string; phone?: string | null };
const LABEL: Record<string, string> = { agendado: "Agendado", confirmado: "Confirmado", presente: "Presente", falta: "Falta", cancelado: "Cancelado", cancelado_tarde: "Cancelado fora do prazo", reposicao: "Reposição" };

export function SlotCard({ date, time, capacity, booked, bookings, clients, blocked, overrideCap, past }:
  { date: string; time: string; capacity: number; booked: number; bookings: Bk[]; clients: { id: string; name: string }[]; blocked: boolean; overrideCap: number | null; past: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const series = useRef<{ payload: string; id: string } | null>(null);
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
        <form className="grid gap-2 mt-3" onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const id = String(form.get("c") ?? "");
          const weeks = Number(form.get("weeks") ?? 1);
          if (!id || pending) return;
          const payload = JSON.stringify([id, date, time, weeks]);
          if (series.current?.payload !== payload) series.current = { payload, id: crypto.randomUUID() };
          const token = series.current.id;
          run(async () => {
            const r = weeks === 1 ? await bookFor(id, date, time) : await bookWeeklyFor(id, date, time, weeks, token);
            if (!r.error) { setAdding(false); series.current = null; }
            return r;
          });
        }}>
          <select name="c" className="input h-10" aria-label="Aluno" defaultValue="" required disabled={pending}>
            <option value="" disabled>Escolha o aluno…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label className="text-sm text-muted">Repetição semanal
            <select name="weeks" className="input h-10 mt-1" defaultValue="1" disabled={pending}>
              <option value="1">Somente esta aula</option>
              {!past && Array.from({length:11},(_,i)=>i+2).map(n=><option key={n} value={n}>{n} semanas (mesmo dia e horário)</option>)}
            </select>
          </label>
          <p className="text-xs text-muted">Se uma semana da série estiver indisponível, nenhuma nova aula será reservada.</p>
          <button className="btn-primary h-10" disabled={pending}>{pending ? "Agendando…" : "Agendar"}</button>
        </form>
      )}

      {active.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {active.map((b) => (
            <li key={b.id} className="py-2 flex items-center justify-between gap-2">
              <div>
                <p>{b.name}</p>
                <p className={`text-xs ${b.status === "presente" ? "text-ok" : b.status === "falta" ? "text-danger" : "text-muted"}`}>{LABEL[b.status]}</p>
                {b.status === "falta" && <a href={waLink(b.phone, absenceText(b.name, date, todayISO()))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-1 rounded-full bg-[#25D366] text-white text-xs px-3 py-1">💬 Mandar mensagem no WhatsApp</a>}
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
