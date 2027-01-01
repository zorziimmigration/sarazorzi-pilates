"use client";
import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { addSession } from "../actions";

/** Marca fisioterapia, liberação miofascial e outros atendimentos fora da turma. */
export function SessionForm({ date, clients, services, empty }: { date: string; clients: { id: string; name: string }[]; services: { id: string; name: string }[]; empty: boolean }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) return (
    <div className="flex items-center justify-between gap-3">
      {empty && <p className="text-sm text-muted">Nenhuma sessão marcada.</p>}
      <button className="btn-soft ml-auto shrink-0 whitespace-nowrap" onClick={() => setOpen(true)}><Plus size={18} aria-hidden /> Marcar sessão</button>
    </div>
  );
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setErr(null); start(async () => {
      const r = await addSession(String(f.get("client")), String(f.get("service")), date, String(f.get("time")));
      if (r.error) setErr(r.error); else setOpen(false);
    }); }}>
      <div><label className="label" htmlFor="s-client">Aluno</label><select id="s-client" name="client" required defaultValue="" className="input"><option value="" disabled>Escolha…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="s-service">Serviço</label><select id="s-service" name="service" required className="input">{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div><label className="label" htmlFor="s-time">Horário</label><input id="s-time" name="time" type="time" required className="input" /></div>
      </div>
      <p className="text-xs text-muted">A sessão não ocupa vaga da turma. O aluno recebe um aviso com o horário.</p>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={() => setOpen(false)}>Voltar</button><button className="btn-primary flex-1" disabled={pending}>{pending ? "Marcando…" : "Marcar sessão"}</button></div>
    </form>
  );
}
