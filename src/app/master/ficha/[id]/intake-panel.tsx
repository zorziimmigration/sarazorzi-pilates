"use client";
import { useState, useTransition } from "react";
import { History, Save, Stethoscope } from "lucide-react";
import { IntakeRequest } from "@/components/intake-request";
import { useUnsaved } from "@/lib/nav-memory";
import { SignatureView } from "@/components/signature-view";
import { IntakeAnswersView } from "@/components/intake-answers";
import { INTAKE_STATEMENT, isoDay, intakeState, type Intake } from "@/lib/intake";
import { saveIntakeNotes } from "../actions";
import { shortDate } from "@/lib/format";
import { dateTimeBR } from "@/lib/studio";

export function IntakePanel({ client, intakes, missing, open }: { client: { id: string; name: string; phone: string | null; entered: boolean }; open?: string; intakes: Intake[]; missing: boolean }) {
  const done = intakes.filter((x) => x.status === "completed");
  const [sel, setSel] = useState(done.find((x) => x.id === open)?.id ?? done[0]?.id);
  const it = done.find((x) => x.id === sel);

  if (missing) return <p className="card border-danger text-sm" role="alert">Rode a migração <b>0012_student_intake.sql</b> no Supabase para ativar a mini anamnese.</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="font-serif text-2xl flex items-center gap-2.5"><Stethoscope size={20} className="text-accent" aria-hidden /> Anamnese do aluno</h2>
      </div>
      <IntakeRequest clientId={client.id} name={client.name} phone={client.phone} entered={client.entered} state={intakeState(intakes)} />

      {done.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 print:hidden" aria-label="Histórico de avaliações">
          <History size={16} className="text-muted shrink-0 mt-2" aria-hidden />
          {done.map((x) => (
            <button key={x.id} onClick={() => setSel(x.id)} className={`shrink-0 rounded-full px-4 h-11 text-sm border ${x.id === sel ? "bg-brand text-brand-ink border-brand" : "bg-card border-line"}`}>
              {shortDate(isoDay(x.completed_at ?? x.created_at))}
            </button>
          ))}
        </div>
      )}

      {!it ? <p className="card text-sm text-muted">Nenhuma mini anamnese concluída ainda.</p> : <IntakeDetail key={it.id} it={it} clientId={client.id} />}
    </div>
  );
}

function IntakeDetail({ it, clientId }: { it: Intake; clientId: string }) {
  const [notes, setNotes] = useState(it.physio_notes ?? "");
  const [saved, setSaved] = useState(it.physio_notes ?? "");
  useUnsaved(notes !== saved);
  const [st, setSt] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">Respondida pelo aluno em {dateTimeBR(it.completed_at ?? it.created_at)} · consentimento LGPD {it.consent ? "registrado" : "não registrado"}</p>
      <IntakeAnswersView a={it.answers ?? {}} />
      <section className="card space-y-3 break-inside-avoid">
        <h3 className="font-serif text-xl">Assinatura do aluno</h3>
        {it.signature && it.signed_at ? <>
          <p className="text-sm text-muted">{INTAKE_STATEMENT}</p>
          <SignatureView path={it.signature} name={it.signer_name ?? ""} guardian={it.is_guardian} />
          <p className="text-center text-sm text-muted">Assinada em {dateTimeBR(it.signed_at)}</p>
        </> : <p className="text-sm text-muted">Ainda sem assinatura. O aluno assina em Perfil, Minha anamnese.</p>}
      </section>
      <section className="card space-y-2 break-inside-avoid">
        <label className="label" htmlFor={`n-${it.id}`}>Observações profissionais (privado, só a equipe vê)</label>
        <textarea id={`n-${it.id}`} className="input h-auto py-3" rows={4} maxLength={8000} value={notes} onChange={(e) => { setNotes(e.target.value); setSt(null); }} />
        <div className="flex items-center gap-3">
          <button className="btn-primary h-11 print:hidden" disabled={busy}
            onClick={() => start(async () => { const r = await saveIntakeNotes(it.id, clientId, notes); setSt(r.error ?? "Salvo."); if (!r.error) setSaved(notes); })}>
            <Save size={15} aria-hidden /> Salvar observações</button>
          {st && <span className="text-sm text-muted" role="status">{st}</span>}
        </div>
      </section>
      <p className="text-xs text-muted">Informações autodeclaradas pelo aluno. Não constituem diagnóstico.</p>
    </div>
  );
}
