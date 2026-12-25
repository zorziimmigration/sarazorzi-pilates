"use client";
import { useState, useTransition } from "react";
import { BellRing, Copy, RefreshCw } from "lucide-react";
import { firstName, shortDate } from "@/lib/format";
import { ChargeIntake, useIntakeLink } from "@/components/charge-intake";
import type { IntakeState } from "@/lib/intake";
import { cancelIntakeRequest, remindIntake, requestNewIntake } from "@/app/master/ficha/actions";

/** Pedir nova anamnese, cobrar e acompanhar. Aparece na página do aluno, em Anamneses e na ficha. */
export function IntakeRequest({ clientId, name, phone, entered, state, quiet = false }: { quiet?: boolean; clientId: string; name: string; phone: string | null; entered: boolean; state: IntakeState }) {
  const [asking, setAsking] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [busy, start] = useTransition();
  const link = useIntakeLink();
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
  return (
    <div className="space-y-3 rounded-2xl bg-gold-soft p-4 ring-1 ring-inset ring-gold/40 print:hidden">
      <p className="leading-snug"><span className="block font-medium">Aguardando {who || "o aluno"}</span>
        <span className="block text-sm text-muted">{state.since ? `Desde ${shortDate(state.since)}` : entered ? "Ainda não começou" : "Ainda não entrou no app"}{state.reminded ? `, lembrete em ${shortDate(state.reminded)}` : ""}</span></p>
      <ChargeIntake name={name} phone={phone} again={state.key === "again"} />
      {!phone && <p className="text-sm text-muted">Sem telefone no cadastro. O WhatsApp vai pedir para escolher o contato.</p>}
      <div className="flex gap-2 *:flex-1">
        <button type="button" className="btn-soft px-2 text-sm" onClick={() => navigator.clipboard.writeText(link).then(() => setMsg({ ok: "Link copiado." }), () => setMsg({ error: `Copie o link: ${link}` }))}><Copy size={17} aria-hidden /> Copiar link</button>
        {entered && <button type="button" className="btn-soft px-2 text-sm" disabled={busy} onClick={() => run(remindIntake)}><BellRing size={17} aria-hidden /> Lembrar no app</button>}
      </div>
      {state.key === "again" && <button type="button" className="min-h-11 text-sm font-medium text-muted underline" disabled={busy} onClick={() => run(cancelIntakeRequest)}>Cancelar este pedido</button>}
      {note}
    </div>
  );
}
