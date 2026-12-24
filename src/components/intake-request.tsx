"use client";
import { useState, useTransition } from "react";
import { BellRing, MessageCircle, RefreshCw } from "lucide-react";
import { firstName, shortDate } from "@/lib/format";
import { waLink } from "@/lib/wa";
import type { IntakeState } from "@/lib/intake";
import { cancelIntakeRequest, remindIntake, requestNewIntake } from "@/app/master/ficha/actions";

/** Pedir nova anamnese, acompanhar e lembrar. Aparece na página do aluno, em Anamneses e na ficha. */
export function IntakeRequest({ clientId, name, phone, entered, state, quiet = false }: { quiet?: boolean; clientId: string; name: string; phone: string | null; entered: boolean; state: IntakeState }) {
  const [asking, setAsking] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, start] = useTransition();
  const run = (fn: (id: string) => Promise<{ ok?: string; error?: string }>) => start(async () => { setMsg(await fn(clientId).catch(() => ({ error: "Sem conexão. Tente novamente." }))); setAsking(false); });
  const note = msg && <p role={msg.error ? "alert" : "status"} className={`text-sm ${msg.error ? "text-danger" : "text-ok"}`}>{msg.error ?? msg.ok}</p>;
  const who = firstName(name.includes("@") ? "" : name);

  if (state.key === "ok") return (
    <div className="space-y-3 print:hidden">
      {asking ? (
        <div className="space-y-3 rounded-2xl bg-brand-soft p-4">
          <p className="text-sm leading-relaxed">{who || "O aluno"} vai responder e assinar de novo ao abrir o app, e só volta a agendar depois disso. A anamnese atual continua guardada.</p>
          <div className="flex gap-2"><button type="button" className="btn flex-1" disabled={busy} onClick={() => setAsking(false)}>Agora não</button><button type="button" className="btn-primary flex-1" disabled={busy} onClick={() => run(requestNewIntake)}>{busy ? "Pedindo…" : "Pedir"}</button></div>
        </div>
      ) : <button type="button" className={`${quiet ? "btn-soft" : "btn-primary"} w-full`} onClick={() => { setMsg(null); setAsking(true); }}><RefreshCw size={18} aria-hidden /> Pedir nova anamnese</button>}
      {note}
    </div>
  );
  const text = `${who ? `Oi, ${who}!` : "Oi!"} Sua anamnese está esperando por você no aplicativo. Leva poucos minutos: é só abrir, responder e assinar. 💙 Sara Zorzi Pilates`;
  return (
    <div className="space-y-3 rounded-2xl bg-gold-soft p-4 ring-1 ring-inset ring-gold/40 print:hidden">
      <p className="leading-snug"><span className="block font-medium">Aguardando {who || "o aluno"}</span>
        <span className="block text-sm text-muted">{state.since ? `Desde ${shortDate(state.since)}` : entered ? "Ainda não começou" : "Ainda não entrou no app"}{state.reminded ? `, lembrete em ${shortDate(state.reminded)}` : ""}</span></p>
      <div className="flex gap-2 *:flex-1">
        {entered && <button type="button" className="btn-primary px-2 text-sm" disabled={busy} onClick={() => run(remindIntake)}><BellRing size={17} aria-hidden /> Lembrar no app</button>}
        <a className={`${entered ? "btn-soft" : "btn-primary"} px-2 text-sm`} target="_blank" rel="noopener noreferrer" href={waLink(phone, text)}><MessageCircle size={17} aria-hidden /> WhatsApp</a>
      </div>
      {state.key === "again" && <button type="button" className="min-h-11 text-sm font-medium text-muted underline" disabled={busy} onClick={() => run(cancelIntakeRequest)}>Cancelar este pedido</button>}
      {note}
    </div>
  );
}
